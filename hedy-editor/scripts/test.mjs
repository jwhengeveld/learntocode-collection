// Proef van de Hedy-editor via de brug, zoals de app hem gebruikt: een gastpagina op een ándere oorsprong
// (localhost:8621) zet de editor (localhost:8620) in een iframe en praat er via postMessage mee.
// Gebruik: npm run bouw, dan npm test. Start zelf scripts/serve.mjs als die nog niet draait.
// Schermafdrukken: SCHOTEN=<map> (standaard geen).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const hier = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing');
/* HEDY_URL: test een andere plek, bv. http://localhost:8610/hedy (onder Blokkenlab, zoals op programmeren.oefenen.app). */
const EDITOR = (process.env.HEDY_URL || 'http://localhost:8620').replace(/\/$/, '');
const EDITOR_ORIGIN = new URL(EDITOR).origin;
const SCHOTEN = process.env.SCHOTEN || '';

async function bereikbaar(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}

let server = null;
if (!(await bereikbaar(EDITOR + '/index.html'))) {
  server = spawn(process.execPath, [path.join(hier, 'serve.mjs')], { stdio: 'ignore', env: { ...process.env, PORT: '8620' } });
  for (let i = 0; i < 50 && !(await bereikbaar(EDITOR + '/index.html')); i++) await new Promise((r) => setTimeout(r, 100));
}

const GAST = `<!DOCTYPE html><html><body style="margin:0">
<iframe id="ed" src="${EDITOR}/" style="width:1200px;height:700px;border:0"></iframe>
<script>
  var ed = document.getElementById('ed');
  var n = 0, wacht = {}, gebeurtenissen = [];
  window.addEventListener('message', function (e) {
    if (e.origin !== '${EDITOR_ORIGIN}' || !e.data || e.data.hedy !== 1) return;
    if (e.data.id && wacht[e.data.id]) { wacht[e.data.id](e.data); delete wacht[e.data.id]; }
    else gebeurtenissen.push(e.data);
  });
  window.brug = function (soort, extra) {
    var id = 'v' + (++n);
    return new Promise(function (ok) {
      wacht[id] = ok;
      ed.contentWindow.postMessage(Object.assign({ hedy: 1, soort: soort, id: id }, extra || {}), '${EDITOR_ORIGIN}');
    });
  };
  window.gebeurtenissen = gebeurtenissen;
</script></body></html>`;
const gast = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(GAST);
});
await new Promise((r) => gast.listen(8621, r));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run', '--autoplay-policy=no-user-gesture-required'] });
let mislukt = 0;
const regels = [];
function meld(goed, naam, detail) {
  if (!goed) mislukt++;
  const r = (goed ? 'GOED  ' : 'FOUT  ') + naam + (detail ? '  ' + detail : '');
  regels.push(r);
  console.log(r);
}

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 700 });
  const fouten = [];
  page.on('console', (m) => {
    if (m.type() === 'error') fouten.push(m.text());
  });
  page.on('pageerror', (e) => fouten.push(String(e)));
  const t0 = Date.now();
  await page.goto('http://localhost:8621/', { waitUntil: 'load' });
  const brug = (soort, extra) => page.evaluate((s, x) => window.brug(s, x), soort, extra);

  const hallo = await brug('hallo');
  meld(hallo.soort === 'klaar', 'hallo -> klaar');

  // Wachten tot Pyodide geladen is (de 'gereed'-gebeurtenis).
  await page.evaluate(
    () =>
      new Promise((ok) => {
        const t = Date.now();
        const kijk = () => (window.gebeurtenissen.some((g) => g.soort === 'gereed') ? ok(Date.now() - t) : setTimeout(kijk, 100));
        kijk();
      }),
  );
  meld(true, 'Pyodide geladen', `${Date.now() - t0} ms na openen`);

  async function proef(naam, level, code, opties, verwacht) {
    await brug('laad', { code, level });
    const t = Date.now();
    const r = await brug('controleer', opties || {});
    const fout = verwacht(r);
    meld(!fout, naam, (fout ? fout + ' | ' : '') + `${Date.now() - t} ms | ` + JSON.stringify({ ok: r.ok, uitvoer: r.uitvoer, vragen: r.vragen, getekend: r.getekend, fout: r.fout, pad: r.turtlePad && r.turtlePad.length }));
    return r;
  }

  await proef('level 1 print', 1, 'print hallo', {}, (r) => (r.ok && r.uitvoer.join('|') === 'hallo' && r.commands.includes('print') ? null : 'verwacht hallo'));

  await proef('level 2 vraag + print', 2, 'naam is vraag Hoe heet je?\nprint hallo naam', { antwoorden: ['Sam'] }, (r) =>
    r.ok && r.uitvoer.join('|') === 'hallo Sam' && r.vragen[0] === 'Hoe heet je?' ? null : 'verwacht hallo Sam en de vraag',
  );

  await proef('level 3 kies willekeurig', 3, 'dieren is hond, kat, kangoeroe\nprint dieren kies willekeurig', {}, (r) =>
    r.ok && ['hond', 'kat', 'kangoeroe'].includes(r.uitvoer[0]) ? null : 'verwacht een dier',
  );

  await proef('level 5 als/anders (goed)', 5, "antwoord is vraag 'Hoeveel is 5 keer 5?'\nals antwoord is 25 print 'Goed!' anders print 'Jammer'", { antwoorden: ['25'] }, (r) =>
    r.ok && r.uitvoer.join('|') === 'Goed!' ? null : 'verwacht Goed!',
  );
  await proef('level 5 als/anders (fout)', 5, "antwoord is vraag 'Hoeveel is 5 keer 5?'\nals antwoord is 25 print 'Goed!' anders print 'Jammer'", { antwoorden: ['24'] }, (r) =>
    r.ok && r.uitvoer.join('|') === 'Jammer' ? null : 'verwacht Jammer',
  );

  // In deze Hedy-versie: level 8 = herhaal op één regel, level 9 = herhaal met een ingesprongen blok.
  await proef('level 8 herhaal met tekenen', 8, 'kleur blauw\nherhaal 3 keer vooruit 50\ndraai 90\nherhaal 2 keer vooruit 40', {}, (r) =>
    r.ok && r.getekend === true && Array.isArray(r.turtlePad) && r.turtlePad.length >= 4 ? null : 'verwacht getekend',
  );
  await proef('level 8 alleen draaien tekent niets', 8, 'herhaal 4 keer draai 90', {}, (r) => (r.ok && r.getekend === false ? null : 'verwacht niet getekend'));

  await proef('level 9 inspringen', 9, "herhaal 2 keer\n    print 'ja'\nals 1 is 1\n    print 'goed'\nanders\n    print 'fout'", {}, (r) =>
    r.ok && r.uitvoer.join('|') === 'ja|ja|goed' ? null : 'verwacht ja|ja|goed',
  );
  await proef('level 9 te veel spaties -> fout met regel', 9, "herhaal 2 keer\n    als 1 is 1\n        print 'ja'", {}, (r) =>
    !r.ok && r.fout && r.fout.regel === 3 && /spaties/.test(r.fout.tekst) ? null : 'verwacht spatiefout op regel 3',
  );

  await proef('level 12 definieer/roep', 12, "definieer groet met naam\n    print 'Hoi ' naam\n\nroep groet met 'Noor'", {}, (r) =>
    r.ok && r.uitvoer.join('|') === 'Hoi Noor' ? null : 'verwacht Hoi Noor',
  );

  await proef('slaap wacht niet bij nakijken', 4, "print 'a'\nslaap 5\nprint 'b'", { maxMs: 2000 }, (r) => (r.ok && r.uitvoer.join('|') === 'a|b' ? null : 'verwacht a|b'));

  await proef('foute code -> Nederlandse fout met regel', 2, 'print hallo\nprnt doei', {}, (r) =>
    !r.ok && r.fout && r.fout.regel === 2 && /regel|commando|bedoelde/i.test(r.fout.tekst) ? null : 'verwacht fout op regel 2',
  );
  await proef('level 12 tekst zonder aanhalingstekens', 12, "print naam", {}, (r) => (!r.ok && r.fout && r.fout.regel === 1 && /aanhalingsteken/i.test(r.fout.tekst) ? null : 'verwacht aanhalingstekenfout'));
  await proef('fout tijdens het draaien (slaap met tekst)', 4, "x is vraag 'Hoe lang?'\nslaap x", { antwoorden: ['lang'] }, (r) => (!r.ok && r.fout && r.fout.regel === 2 && /slaap/.test(r.fout.tekst) ? null : 'verwacht looptijdfout over slaap'));
  await proef('oneindige lus stopt op maxMs', 9, "herhaal 10000000 keer\n    print 'x'", { maxMs: 1000 }, (r) => (!r.ok && r.fout && /te lang/.test(r.fout.tekst) ? null : 'verwacht te lang'));

  // code teruglezen
  await brug('laad', { code: 'print hallo wereld', level: 1 });
  const c = await brug('code');
  meld(c.code === 'print hallo wereld' && c.level === 1, 'code teruglezen');

  // Zichtbaar uitvoeren (zoals de knop) en schermafdrukken.
  const frame = page.frames().find((f) => f.url().startsWith(EDITOR + '/') && !f.url().includes('stil'));
  const u = await brug('voeruit');
  const zichtbaar = await frame.evaluate(() => document.getElementById('tekst').textContent);
  meld(u.ok && zichtbaar.includes('hallo wereld'), 'voeruit toont uitvoer', JSON.stringify(zichtbaar));
  if (SCHOTEN) {
    fs.mkdirSync(SCHOTEN, { recursive: true });
    await page.screenshot({ path: path.join(SCHOTEN, 'level1.png') });
  }

  // gewijzigd: echt typen in de editor
  await frame.click('.cm-content');
  await page.keyboard.press('End');
  await page.keyboard.type('!');
  await new Promise((r) => setTimeout(r, 1200));
  const gew = await page.evaluate(() => window.gebeurtenissen.filter((g) => g.soort === 'gewijzigd').pop());
  meld(gew && gew.code === 'print hallo wereld!', 'gewijzigd na typen', JSON.stringify(gew));

  // Knop Voer uit -> uitgevoerd-gebeurtenis
  await frame.click('#voeruit');
  await page.waitForFunction(() => window.gebeurtenissen.some((g) => g.soort === 'uitgevoerd'), { timeout: 10000 });
  const uitg = await page.evaluate(() => window.gebeurtenissen.find((g) => g.soort === 'uitgevoerd'));
  meld(uitg.ok === true, 'uitgevoerd na klik op Voer uit');

  // Een tekening zichtbaar
  await brug('laad', { code: 'kleur rood\nherhaal 5 keer\n    vooruit 120\n    draai 144\nkleur blauw\nherhaal 36 keer\n    vooruit 15\n    draai 10', level: 9 });
  const t = await brug('voeruit');
  await new Promise((r) => setTimeout(r, 300));
  const canvas = await frame.evaluate(() => document.querySelectorAll('#tekenveld canvas').length);
  meld(t.ok && canvas > 0, 'tekening zichtbaar', `canvassen: ${canvas}`);
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, 'tekening.png') });

  // Een fout zichtbaar
  await brug('laad', { code: 'print hallo\nprnt doei', level: 2 });
  await brug('voeruit');
  const melding = await frame.evaluate(() => document.getElementById('melding').textContent);
  meld(/Regel 2/.test(melding), 'fout zichtbaar met regel', JSON.stringify(melding));
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, 'fout.png') });

  // vraag zichtbaar: invoerveld verschijnt
  await brug('laad', { code: 'naam is vraag Hoe heet je?\nprint hallo naam', level: 2 });
  const lopend = brug('voeruit');
  await frame.waitForSelector('#invoer:not([hidden])', { timeout: 5000 });
  await frame.type('#invoerveld', 'Mo');
  await frame.click('#invoer button');
  const v = await lopend;
  const na = await frame.evaluate(() => document.getElementById('tekst').textContent);
  meld(v.ok && na.includes('hallo Mo'), 'vraag via invoerveld', JSON.stringify(na));

  // Stop: een lange herhaling zichtbaar starten en stoppen
  await brug('laad', { code: "herhaal 1000000 keer\n    print 'x'\n    slaap 1", level: 9 });
  const lang = brug('voeruit');
  await new Promise((r) => setTimeout(r, 1500));
  const tStop = Date.now();
  await frame.click('#stop');
  const gestopt = await lang;
  const tekstNa = await frame.evaluate(() => document.getElementById('tekst').textContent);
  meld(gestopt.ok === false && /Gestopt/.test(tekstNa) && Date.now() - tStop < 1500, 'Stop breekt een draaiend programma af', `${Date.now() - tStop} ms`);

  // Smal scherm: uitvoer onder de editor
  await page.evaluate(() => (document.getElementById('ed').style.width = '600px'));
  await new Promise((r) => setTimeout(r, 200));
  const onder = await frame.evaluate(() => document.querySelector('.uit').getBoundingClientRect().top >= document.querySelector('.code').getBoundingClientRect().bottom - 1);
  meld(onder, 'onder 800 px staat de uitvoer onder de editor');

  // Een vreemde oorsprong krijgt geen antwoord (los geopend in een eigen pagina: geen ouder).
  const csp = (await fetch(EDITOR + '/')).headers.get('content-security-policy') || '';
  meld(/wasm-unsafe-eval/.test(csp) && /frame-ancestors/.test(csp), 'CSP met wasm-unsafe-eval en frame-ancestors');

  // Andere talen (?taal=): eigen teksten, trefwoorden, kleuring en foutteksten in die taal, geen Nederlandse UI.
  const TAALPROEF = {
    en: { print: 'print', is: 'is', ask: 'ask', als: 'if', anders: 'else', herhaal: 'repeat', keer: 'times', vooruit: 'forward', knop: 'Run', regel: 'Line', fout: /line|command/i },
    de: { print: 'drucke', is: 'ist', ask: 'frage', als: 'falls', anders: 'sonst', herhaal: 'wiederhole', keer: 'mal', vooruit: 'vorwärts', knop: 'Ausführen', regel: 'Zeile', fout: /Zeile|Befehl/ },
    fr: { print: 'affiche', is: 'est', ask: 'demande', als: 'si', anders: 'sinon', herhaal: 'répète', keer: 'fois', vooruit: 'avance', knop: 'Exécuter', regel: 'Ligne', fout: /ligne|commande/i },
    es: { print: 'imprimir', is: 'es', ask: 'preguntar', als: 'si', anders: 'sino', herhaal: 'repetir', keer: 'veces', vooruit: 'adelante', knop: 'Ejecutar', regel: 'Línea', fout: /línea|comando/i },
  };
  // Woorden die alleen in de Nederlandse UI staan (niet in code of in een andere taal).
  const NL_WOORDEN = /\b(Voer uit|Even laden|Bron|Regel \d|Gestopt|Typ je antwoord|Druk op een toets|Je programma|commando|bedoelde)\b/;
  for (const [taal, w] of Object.entries(TAALPROEF)) {
    const p = await browser.newPage();
    const tf = [];
    p.on('pageerror', (e) => tf.push(String(e)));
    await p.goto(`${EDITOR}/?taal=${taal}&level=2`, { waitUntil: 'load' });
    await p.waitForFunction(() => window.HedyEditor, { timeout: 10000 });
    const klaar = await p.evaluate(() => window.HedyEditor.gereed);
    const ctl = (code, level, antwoorden) => p.evaluate((c, l, a) => window.HedyEditor.controleer({ code: c, level: l, antwoorden: a }), code, level, antwoorden || []);
    const r1 = await ctl(`${w.print} hallo`, 1);
    const r2 = await ctl(`naam ${w.is} ${w.ask} Wie?\n${w.print} hoi naam`, 2, ['Sam']);
    const r5 = await ctl(`x ${w.is} 3\n${w.als} x ${w.is} 3 ${w.print} 'ja' ${w.anders} ${w.print} 'nee'`, 5);
    const r8 = await ctl(`${w.herhaal} 2 ${w.keer} ${w.vooruit} 50`, 8);
    const rf = await ctl(`${w.print} hallo\nprnt doei`, 2);
    // Kleuring: het trefwoord in de editor krijgt de kleur van een commando.
    await p.evaluate((c) => { const v = window.HedyEditor.view; v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: c } }); }, `${w.print} hallo`);
    await new Promise((r) => setTimeout(r, 200));
    const kleur = await p.evaluate((woord) => {
      const el = [...document.querySelectorAll('.cm-content span')].find((s) => s.textContent === woord);
      return el ? getComputedStyle(el).color : null;
    }, w.print);
    await p.click('#voeruit');
    await new Promise((r) => setTimeout(r, 500));
    await p.evaluate((c) => { const v = window.HedyEditor.view; v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: c } }); }, `${w.print} hallo\nprnt doei`);
    await p.click('#voeruit');
    await new Promise((r) => setTimeout(r, 800));
    const ui = await p.evaluate(() => ({ lang: document.documentElement.lang, knop: document.getElementById('voeruit').textContent.trim(), tekst: document.body.innerText }));
    const nl = NL_WOORDEN.exec(ui.tekst);
    const fout =
      !klaar ? 'niet gereed' :
      !(r1.ok && r1.uitvoer.join('|') === 'hallo') ? 'print' :
      !(r2.ok && r2.uitvoer.join('|') === 'hoi Sam') ? 'vraag' :
      !(r5.ok && r5.uitvoer.join('|') === 'ja') ? 'als/anders' :
      !(r8.ok && r8.getekend) ? 'herhaal/vooruit' :
      !(!rf.ok && rf.fout && rf.fout.regel === 2 && w.fout.test(rf.fout.tekst)) ? 'fouttekst: ' + (rf.fout && rf.fout.tekst) :
      kleur !== 'rgb(31, 79, 163)' ? 'kleuring: ' + kleur :
      ui.lang !== taal || ui.knop !== w.knop ? 'UI: ' + ui.lang + ' ' + ui.knop :
      !ui.tekst.includes(w.regel + ' 2') ? 'melding zonder "' + w.regel + ' 2"' :
      nl ? 'Nederlandse tekst: ' + nl[0] :
      tf.length ? 'fout op de pagina: ' + tf[0] : null;
    meld(!fout, `taal ${taal}: trefwoorden, kleuring, fouten en UI`, fout || rf.fout.tekst.slice(0, 90));
    await p.close();
  }

  const echteFouten = fouten.filter((f) => !/favicon/.test(f));
  meld(echteFouten.length === 0, 'geen fouten in de console', echteFouten.slice(0, 5).join(' || '));
} finally {
  await browser.close();
  gast.close();
  if (server) server.kill();
}

console.log(mislukt ? `\n${mislukt} mislukt` : '\nAlles goed');
process.exit(mislukt ? 1 : 0);
