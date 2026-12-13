// Proef van de trinket-editor via de brug, zoals de app hem gebruikt: een gastpagina op een ándere oorsprong
// (localhost:8651) zet de editor (localhost:8650) in een iframe en praat er via postMessage mee.
// Gebruik: npm run bouw, dan npm test. Start zelf scripts/serve.mjs als die nog niet draait.
// Schermafdrukken: SCHOTEN=<map> (standaard geen).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import puppeteer from 'puppeteer-core';

const hier = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing');
const EDITOR = (process.env.TRINKET_URL || 'http://localhost:8650').replace(/\/$/, '');
const EDITOR_ORIGIN = new URL(EDITOR).origin;
const GAST_ORIGIN = 'http://localhost:8651';
const SCHOTEN = process.env.SCHOTEN || '';

async function bereikbaar(url) {
  try { return (await fetch(url)).ok; } catch { return false; }
}
let server = null;
if (!(await bereikbaar(EDITOR + '/index.html'))) {
  server = spawn(process.execPath, [path.join(hier, 'serve.mjs')], { stdio: 'ignore', env: { ...process.env, PORT: '8650' } });
  for (let i = 0; i < 50 && !(await bereikbaar(EDITOR + '/index.html')); i++) await new Promise((r) => setTimeout(r, 100));
}

const GAST = `<!DOCTYPE html><html><body style="margin:0;overflow:hidden">
<iframe id="ed" src="${EDITOR}/" style="width:100vw;height:100vh;border:0;display:block"></iframe>
<script>
  var ed = document.getElementById('ed');
  var n = 0, wacht = {}, gebeurtenissen = [];
  window.addEventListener('message', function (e) {
    if (e.origin !== '${EDITOR_ORIGIN}' || !e.data || e.data.trinket !== 1) return;
    if (e.data.id && wacht[e.data.id]) { wacht[e.data.id](e.data); delete wacht[e.data.id]; }
    else gebeurtenissen.push(e.data);
  });
  window.brug = function (soort, extra) {
    var id = 'v' + (++n);
    return new Promise(function (ok) {
      wacht[id] = ok;
      ed.contentWindow.postMessage(Object.assign({ trinket: 1, soort: soort, id: id }, extra || {}), '${EDITOR_ORIGIN}');
    });
  };
  window.gebeurtenissen = gebeurtenissen;
</script></body></html>`;
const gast = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(GAST);
});
await new Promise((r) => gast.listen(8651, r));
// Spion: een 'externe' server op een andere oorsprong. Elk verzoek dat hier aankomt, had de machine kunnen verlaten.
let spionHits = 0;
const spion = http.createServer((req, res) => { spionHits++; res.end('x'); });
await new Promise((r) => spion.listen(8652, '127.0.0.1', r));
const SPION = 'http://127.0.0.1:8652';

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
let mislukt = 0;
function meld(goed, naam, detail) {
  if (!goed) mislukt++;
  console.log((goed ? 'GOED  ' : 'FOUT  ') + naam + (detail ? '  ' + detail : ''));
}

try {
  // ---------- Talen: dekking (zonder browser) ----------
  // Elke zin bestaat in nl, en, de, fr en es, met dezelfde placeholders en evenveel backticks; elke sleutel die de
  // code of index.html gebruikt, bestaat.
  const pub = path.join(hier, '..', 'public');
  const ctx = { window: {}, location: { search: '' }, URLSearchParams };
  vm.runInNewContext(fs.readFileSync(path.join(pub, 'talen.js'), 'utf8'), ctx);
  const TT = ctx.window.TrinketTaal;
  const W = TT.woorden;
  const sleutels = Object.keys(W.nl);
  const ph = (t) => (t.match(/\{\w+\}/g) || []).map((x) => x.toLowerCase()).sort().join(',');
  const bt = (t) => (t.match(/`/g) || []).length;
  for (const taal of ['en', 'de', 'fr', 'es']) {
    const fout = [];
    for (const k of sleutels) {
      const t = W[taal][k];
      if (typeof t !== 'string' || !t.trim()) { fout.push(k + ' ontbreekt'); continue; }
      if (ph(t) !== ph(W.nl[k])) fout.push(k + ' placeholders ' + ph(t) + ' ≠ ' + ph(W.nl[k]));
      if (bt(t) !== bt(W.nl[k])) fout.push(k + ' backticks');
    }
    const extra = Object.keys(W[taal]).filter((k) => !(k in W.nl));
    meld(fout.length === 0 && extra.length === 0, `talen: ${taal} dekt 100% (${sleutels.length} zinnen)`, fout.concat(extra.map((k) => k + ' te veel')).slice(0, 6).join(' | '));
  }
  const gebruikt = new Set();
  for (const f of ['editor.js', 'python.js', 'brug.js', 'html.js']) {
    for (const m of fs.readFileSync(path.join(pub, f), 'utf8').matchAll(/\bT\('([\w.]+)'/g)) gebruikt.add(m[1]);
  }
  for (const m of fs.readFileSync(path.join(hier, '..', 'src/cm.js'), 'utf8').matchAll(/\.T\('([\w.]+)'/g)) gebruikt.add(m[1]);
  for (const m of fs.readFileSync(path.join(pub, 'index.html'), 'utf8').matchAll(/data-t(?:-title|-aria|-leeg)?="([\w.]+)"/g)) gebruikt.add(m[1]);
  // T('soort.' + t) kiest de sleutel zelf: die soorten moeten er allemaal zijn.
  gebruikt.delete('soort.');
  for (const t of ['int', 'float', 'str', 'list', 'dict', 'NoneType', 'bool', 'anders']) gebruikt.add('soort.' + t);
  const zoek = [...gebruikt].filter((k) => !(k in W.nl));
  meld(gebruikt.size > 60 && zoek.length === 0, `talen: alle ${gebruikt.size} gebruikte sleutels bestaan`, zoek.join(', '));
  meld(TT.taal === 'nl' && TT.T('py.hoofdletter', { naam: '{x}' }) === 'Python let op hoofdletters: schrijf `{x}`.', 'talen: standaard nl, waarden worden niet opnieuw vervangen');

  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 768 });
  const fouten = [];
  const buiten = [];
  const verzoeken = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') fouten.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => fouten.push(String(e)));
  page.on('request', (r) => {
    const u = r.url();
    verzoeken.push(u);
    if (u.startsWith(SPION)) return; // apart geteld, server-kant
    if (!(u.startsWith(EDITOR_ORIGIN + '/') || u.startsWith(GAST_ORIGIN + '/') || u.startsWith('data:') || u.startsWith('blob:') || u === 'about:srcdoc' || u === 'about:blank')) buiten.push(u);
  });
  page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) fouten.push('HTTP ' + r.status() + ' ' + r.url()); });
  page.on('requestfailed', (r) => { if (!r.url().startsWith(SPION)) fouten.push('verzoek mislukt: ' + r.url() + ' ' + (r.failure() && r.failure().errorText)); });

  await page.goto(GAST_ORIGIN + '/', { waitUntil: 'load' });
  const brug = (soort, extra) => page.evaluate((s, x) => window.brug(s, x), soort, extra);
  const editorFrame = () => page.frames().find((f) => f.url() === EDITOR + '/');

  const hallo = await brug('hallo');
  meld(hallo.soort === 'klaar', 'hallo -> klaar');

  async function proef(naam, modus, bestanden, opties, verwacht) {
    const l = await brug('laad', { modus, bestanden });
    if (l.soort !== 'antwoord') return meld(false, naam, 'laad mislukt: ' + JSON.stringify(l));
    const t = Date.now();
    const r = await brug('controleer', opties || {});
    const fout = verwacht(r);
    const kort = modus === 'python'
      ? { ok: r.ok, uitvoer: r.uitvoer, vragen: r.vragen, getekend: r.getekend, fout: r.fout }
      : { ok: r.ok, tekst: r.tekst, elementen: r.elementen, consolefouten: r.consolefouten };
    meld(!fout, naam, (fout ? fout + ' | ' : '') + `${Date.now() - t} ms | ` + JSON.stringify(kort));
    return r;
  }

  // ---------- Python ----------
  await proef('python print', 'python', { 'main.py': "print('hallo')" }, {}, (r) => (r.ok && r.uitvoer.join('|') === 'hallo' && r.getekend === false ? null : 'verwacht hallo'));
  await proef('python input met antwoord', 'python', { 'main.py': "naam = input('Hoe heet je? ')\nprint('Hallo ' + naam)" }, { antwoorden: ['Sam'] }, (r) =>
    r.ok && r.uitvoer.join('|') === 'Hallo Sam' && r.vragen[0] === 'Hoe heet je? ' ? null : 'verwacht Hallo Sam');
  await proef('python f-string + int(input())', 'python', { 'main.py': "a = int(input())\nprint(f'{a} keer 2 is {a*2}')" }, { antwoorden: ['21'] }, (r) =>
    r.ok && r.uitvoer.join('|') === '21 keer 2 is 42' ? null : 'verwacht 42');
  await proef('python turtle tekent', 'python', { 'main.py': 'import turtle\nt = turtle.Turtle()\nfor i in range(4):\n    t.forward(80)\n    t.left(90)' }, {}, (r) =>
    r.ok && r.getekend === true ? null : 'verwacht getekend');
  await proef('python turtle alleen draaien tekent niets', 'python', { 'main.py': 'import turtle\nt = turtle.Turtle()\nt.left(90)' }, {}, (r) =>
    r.ok && r.getekend === false ? null : 'verwacht niet getekend');
  await proef('python penup tekent niets', 'python', { 'main.py': 'import turtle\nt = turtle.Turtle()\nt.penup()\nt.forward(100)' }, {}, (r) =>
    r.ok && r.getekend === false ? null : 'verwacht niet getekend');
  await proef('python NameError -> regel + tekst', 'python', { 'main.py': "print('a')\nprint(naam)" }, {}, (r) =>
    !r.ok && r.fout && r.fout.regel === 2 && /naam/.test(r.fout.tekst) && r.uitvoer.join('|') === 'a' ? null : 'verwacht fout op regel 2');
  await proef('python SyntaxError -> regel', 'python', { 'main.py': "print('a')\nif True\n    print('b')" }, {}, (r) =>
    !r.ok && r.fout && r.fout.regel === 2 && r.fout.soort === 'SyntaxError' ? null : 'verwacht syntaxfout op regel 2');
  await proef('python TypeError tekst + getal', 'python', { 'main.py': "x = 5\nprint('x is ' + x)" }, {}, (r) =>
    !r.ok && r.fout && r.fout.regel === 2 && r.fout.soort === 'TypeError' ? null : 'verwacht TypeError regel 2');
  // Nederlandse uitleg waar Skulpt alleen "bad input" zegt
  await proef('uitleg: dubbele punt', 'python', { 'main.py': "if 1 > 0\n    print('ja')" }, {}, (r) =>
    r.fout && /dubbele punt/.test(r.fout.tekst) ? null : 'verwacht dubbele punt');
  await proef('uitleg: inspringen', 'python', { 'main.py': "for i in range(2):\nprint(i)" }, {}, (r) =>
    r.fout && r.fout.regel === 2 && /inspringen/.test(r.fout.tekst) ? null : 'verwacht inspringen');
  await proef('uitleg: aanhalingsteken', 'python', { 'main.py': "print('hoi)" }, {}, (r) =>
    r.fout && /sluit niet/.test(r.fout.tekst) ? null : 'verwacht aanhalingsteken');
  await proef('uitleg: == in if', 'python', { 'main.py': "a = 1\nif a = 1:\n    print(a)" }, {}, (r) =>
    r.fout && /==/.test(r.fout.tekst) ? null : 'verwacht ==');
  await proef('uitleg: hoofdletter', 'python', { 'main.py': "Print('x')" }, {}, (r) =>
    r.fout && /hoofdletters/.test(r.fout.tekst) ? null : 'verwacht hoofdletters');
  await proef('uitleg: int van tekst', 'python', { 'main.py': "int('drie')" }, {}, (r) =>
    r.fout && /geen heel getal/.test(r.fout.tekst) ? null : 'verwacht int-uitleg');
  await proef('python oneindige lus stopt op maxMs', 'python', { 'main.py': 'while True:\n    pass' }, { maxMs: 1000 }, (r) =>
    !r.ok && r.fout && r.fout.soort === 'TimeoutError' ? null : 'verwacht TimeoutError');
  await proef('python import eigen bestand', 'python', { 'main.py': 'import hulp\nprint(hulp.dubbel(4))', 'hulp.py': 'def dubbel(x):\n    return 2 * x' }, {}, (r) =>
    r.ok && r.uitvoer.join('|') === '8' ? null : 'verwacht 8');
  await proef('python random + lijst', 'python', { 'main.py': "import random\nd = ['hond', 'kat']\nprint(random.choice(d))" }, {}, (r) =>
    r.ok && ['hond', 'kat'].includes(r.uitvoer[0]) ? null : 'verwacht dier');

  // ---------- HTML ----------
  const pagina = {
    'index.html': '<!DOCTYPE html>\n<html>\n<head>\n  <title>Proef</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Mijn hobby</h1>\n  <p>Ik hou van <strong>voetbal</strong>.</p>\n  <script src="script.js"></script>\n</body>\n</html>',
    'style.css': 'h1 { color: navy; }\np { font-size: 20px; }',
    'script.js': "document.body.insertAdjacentHTML('beforeend', '<p>Door JS</p>');",
  };
  await proef('html kop + alinea + css + js', 'html', pagina, {}, (r) =>
    r.ok && r.elementen.h1 === 1 && r.elementen.p === 1 && r.elementen.style === 1 && r.elementen.strong === 1 &&
    /<style>h1 \{ color: navy; \}/.test(r.html) && /Mijn hobby/.test(r.tekst) && /Door JS/.test(r.tekst) && r.consolefouten.length === 0
      ? null : 'verwacht h1/p/style, tekst met JS');
  await proef('html JS-fout -> consolefouten', 'html', { 'index.html': '<p>x</p><script>nietBestaand();</script><script>console.error("eigen fout")</script>' }, {}, (r) =>
    !r.ok && r.consolefouten.length === 2 && /nietBestaand/.test(r.consolefouten[0]) && /eigen fout/.test(r.consolefouten[1]) ? null : 'verwacht 2 fouten');
  await proef('html extern plaatje/fetch/css wordt geblokkeerd', 'html', {
    'index.html': `<link rel="stylesheet" href="${SPION}/a.css"><p>x</p><img src="${SPION}/b.png"><script>fetch("${SPION}/c").catch(function(){document.body.insertAdjacentHTML("beforeend","<p>fetch geblokkeerd</p>")})</script>`,
  }, {}, (r) => (/fetch geblokkeerd/.test(r.tekst) && spionHits === 0 ? null : 'verwacht blokkade, spion kreeg ' + spionHits));
  await proef('html sandbox: geen toegang tot de editor', 'html', {
    'index.html': '<p id="u"></p><script>var t; try { t = parent.document.title; } catch (e) { t = "afgeschermd"; } try { t += "|" + localStorage.length } catch (e) { t += "|geen opslag" } document.getElementById("u").textContent = t;</script>',
  }, {}, (r) => (r.tekst === 'afgeschermd|geen opslag' ? null : 'verwacht afgeschermd, kreeg ' + r.tekst));

  await proef('html klik: knoppen aanklikken bij nakijken', 'html', {
    'index.html': '<ul id="l"></ul><button class="erbij">Erbij</button><button class="ander">Ander</button><script>document.querySelector(".erbij").onclick=function(){document.getElementById("l").insertAdjacentHTML("beforeend","<li>regel</li>")}</script>',
  }, { klik: ['.erbij', '.erbij', 'button.bestaat-niet'] }, (r) =>
    r.ok && r.geklikt === 2 && (r.tekst.match(/regel/g) || []).length === 2 && !/regel/.test(r.tekstVoor) && /<li>regel<\/li>/.test(r.dom) ? null : 'verwacht 2 klikken');

  // bestanden teruglezen
  await brug('laad', { modus: 'html', bestanden: pagina });
  const bb = await brug('bestanden');
  meld(bb.modus === 'html' && bb.bestanden['style.css'] === pagina['style.css'] && Object.keys(bb.bestanden).length === 3, 'bestanden teruglezen');

  // ongeldige laad
  const slecht = await brug('laad', { modus: 'java', bestanden: {} });
  meld(slecht.soort === 'fout', 'onbekende modus geeft fout', slecht.tekst);

  // ---------- Zichtbaar + schermafdrukken ----------
  const frame = editorFrame();
  if (SCHOTEN) fs.mkdirSync(SCHOTEN, { recursive: true });

  // HTML zichtbaar
  await brug('laad', { modus: 'html', bestanden: pagina });
  await new Promise((r) => setTimeout(r, 600));
  const zichtbaar = await frame.evaluate(() => !!document.querySelector('#voorbeeldplek iframe'));
  meld(zichtbaar, 'html-voorvertoning zichtbaar');
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, 'html-1366x768.png') });

  // gewijzigd na typen + autorun
  await frame.evaluate(() => window.TrinketEditor.naarEinde());
  await page.keyboard.type('\n<p>Getypt</p>');
  await new Promise((r) => setTimeout(r, 1300));
  const gew = await page.evaluate(() => window.gebeurtenissen.filter((g) => g.soort === 'gewijzigd').pop());
  meld(gew && /Getypt/.test(gew.bestanden['index.html']), 'gewijzigd na typen');

  // Python zichtbaar: input via veld, turtle
  await brug('laad', { modus: 'python', bestanden: { 'main.py': "naam = input('Hoe heet je? ')\nprint('Hallo ' + naam + '!')\n\nimport turtle\nt = turtle.Turtle()\nt.speed(0)\nt.color('blue')\nt.pensize(3)\nfor i in range(5):\n    t.forward(120)\n    t.right(144)\n" } });
  const lopend = brug('voeruit');
  await frame.waitForSelector('#invoer:not([hidden])', { timeout: 5000 });
  await frame.type('#invoerveld', 'Mo');
  await frame.click('#invoer button');
  const v = await lopend;
  const tekst = await frame.evaluate(() => document.getElementById('tekst').textContent);
  const canv = await frame.evaluate(() => document.querySelectorAll('#tekenveld canvas').length);
  meld(v.ok && /Hallo Mo!/.test(tekst) && canv > 0, 'python zichtbaar: input via veld + tekenveld', JSON.stringify(tekst) + ' canvassen ' + canv);
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, 'python-1366x768.png') });

  // fout zichtbaar
  await brug('laad', { modus: 'python', bestanden: { 'main.py': "print('a')\nprint(naam)" } });
  await brug('voeruit');
  const melding = await frame.evaluate(() => document.getElementById('melding').textContent);
  meld(/^Regel 2/.test(melding), 'fout zichtbaar met regel', JSON.stringify(melding));

  // Stop
  await brug('laad', { modus: 'python', bestanden: { 'main.py': 'i = 0\nwhile True:\n    i += 1' } });
  const lang = brug('voeruit');
  await new Promise((r) => setTimeout(r, 800));
  const tStop = Date.now();
  await frame.click('#stop');
  const gestopt = await lang;
  meld(gestopt.ok === false && Date.now() - tStop < 1500, 'Stop breekt een lus af', `${Date.now() - tStop} ms`);

  // 1024x768
  await page.setViewport({ width: 1024, height: 768 });
  await brug('laad', { modus: 'python', bestanden: { 'main.py': "import turtle\nt = turtle.Turtle()\nt.speed(0)\nfor kleur in ['red', 'orange', 'green', 'blue']:\n    t.color(kleur)\n    for i in range(4):\n        t.forward(90)\n        t.left(90)\n    t.left(90)\nprint('Vier vierkanten')\n" } });
  await brug('voeruit');
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, 'python-1024x768.png') });
  await brug('laad', { modus: 'html', bestanden: pagina });
  await new Promise((r) => setTimeout(r, 600));
  if (SCHOTEN) await page.screenshot({ path: path.join(SCHOTEN, 'html-1024x768.png') });

  // Smal: onder elkaar
  await page.setViewport({ width: 700, height: 900 });
  await new Promise((r) => setTimeout(r, 200));
  const onder = await frame.evaluate(() => document.querySelector('.uit').getBoundingClientRect().top >= document.querySelector('.code').getBoundingClientRect().bottom - 1);
  meld(onder, 'onder 800 px staat de uitvoer onder de editor');

  // HTML-modus laadt geen Skulpt
  const p2 = await browser.newPage();
  const p2verzoeken = [];
  p2.on('request', (r) => p2verzoeken.push(r.url()));
  await p2.goto(EDITOR + '/index.html?modus=html', { waitUntil: 'networkidle0' });
  const p2sk = await p2.evaluate(() => typeof window.Sk);
  meld(p2sk === 'undefined' && !p2verzoeken.some((u) => /skulpt|stil\.html/.test(u)), 'html-modus laadt geen Skulpt', p2verzoeken.filter((u) => /vendor|stil/.test(u)).map((u) => u.split('/').pop()).join(', '));
  await p2.close();

  // ---------- Talen in de browser: ?taal=en|de|fr|es ----------
  // Geen Nederlandse UI-tekst in knoppen/titels/meldingen, foutuitleg (NameError zichtbaar, SyntaxError via het
  // nakijkvenster) in die taal, JS-fout in de voorvertoning met het eigen woord voor 'regel'.
  const NL = /\b(Voer uit|Regel|Bestanden|Uitvoer|Voorvertoning|Nakijken|Gestopt|niet|kent|haakje|dubbele punt|inspringen|spaties|Hier komt|programma|Hoe heet je|Mijn pagina|wereld|een|het)\b/;
  const VERWACHT = {
    en: { naam: /Python does not know naam \(yet\)/, syntax: /colon/, regel: 'Line 2: ' },
    de: { naam: /Python kennt naam \(noch\) nicht/, syntax: /Doppelpunkt/, regel: 'Zeile 2: ' },
    fr: { naam: /Python ne connaît pas \(encore\) naam\./, syntax: /deux-points/, regel: 'Ligne 2 : ' },
    es: { naam: /Python no conoce \(todavía\) naam\./, syntax: /dos puntos/, regel: 'Línea 2: ' },
  };
  for (const taal of Object.keys(VERWACHT)) {
    const v = VERWACHT[taal];
    const pt = await browser.newPage();
    const ptFouten = [];
    pt.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') ptFouten.push(m.text()); });
    pt.on('pageerror', (e) => ptFouten.push(String(e)));
    await pt.goto(EDITOR + '/index.html?taal=' + taal, { waitUntil: 'load' });
    const ui = await pt.evaluate(() => {
      const t = [document.title];
      document.querySelectorAll('button, label').forEach((el) => t.push(el.textContent.trim()));
      document.querySelectorAll('[title]').forEach((el) => t.push(el.title));
      document.querySelectorAll('[aria-label]').forEach((el) => t.push(el.getAttribute('aria-label')));
      t.push(document.getElementById('tekst').getAttribute('data-leeg'));
      return { lang: document.documentElement.lang, teksten: t.filter(Boolean), voorbeeld: window.TrinketEditor.bestanden()['main.py'] };
    });
    const nlUi = ui.teksten.filter((t) => NL.test(t));
    meld(ui.lang === taal && nlUi.length === 0 && !NL.test(ui.voorbeeld), `taal ${taal}: UI zonder Nederlands`, ui.teksten.join(' | ') + (nlUi.length ? ' || NL: ' + nlUi.join(', ') : ''));

    // NameError zichtbaar (knop; backticks worden <code>, dus zonder backticks in de tekst), uitleg met regel in die taal; de Engelse foutsoort blijft erachter.
    const mel = await pt.evaluate(async () => {
      window.TrinketEditor.laad('python', { 'main.py': "print('a')\nprint(naam)" });
      await window.TrinketEditor.voerUit();
      return document.getElementById('melding').textContent;
    });
    meld(mel.startsWith(v.regel) && v.naam.test(mel) && /\(NameError: name 'naam' is not defined\)/.test(mel) && !NL.test(mel.replace(/naam/g, '')), `taal ${taal}: NameError-uitleg`, JSON.stringify(mel));

    // SyntaxError via het verborgen nakijkvenster (stil.html krijgt ?taal= mee).
    const syn = await pt.evaluate(() => window.TrinketEditor.controleer({}).then((r) => r));
    const synFout = await pt.evaluate(async () => {
      window.TrinketEditor.laad('python', { 'main.py': "print('a')\nif True\n    print('b')" });
      return (await window.TrinketEditor.controleer({})).fout;
    });
    meld(syn && synFout && synFout.regel === 2 && synFout.soort === 'SyntaxError' && v.syntax.test(synFout.tekst) && !NL.test(synFout.tekst), `taal ${taal}: SyntaxError-uitleg bij nakijken`, JSON.stringify(synFout && synFout.tekst));

    // Stop-melding en JS-fout in de voorvertoning
    const web = await pt.evaluate(async (w) => {
      window.TrinketEditor.laad('html', { 'index.html': '<p>x</p>\n<script>nietBestaand();</script>' });
      for (let i = 0; i < 40 && !document.getElementById('webfouten').textContent; i++) await new Promise((r) => setTimeout(r, 50));
      return document.getElementById('webfouten').textContent;
    });
    const regelWoord = { en: 'line', de: 'Zeile', fr: 'ligne', es: 'línea' }[taal];
    meld(new RegExp('\\(' + regelWoord + ' \\d+\\)').test(web), `taal ${taal}: JS-fout in voorvertoning met '${regelWoord}'`, JSON.stringify(web.trim()));
    meld(ptFouten.length === 0, `taal ${taal}: geen consolefouten`, ptFouten.slice(0, 3).join(' || '));
    await pt.close();
  }
  // Onbekende taal → nl
  const pq = await browser.newPage();
  await pq.goto(EDITOR + '/index.html?taal=it', { waitUntil: 'load' });
  const pqUi = await pq.evaluate(() => ({ lang: document.documentElement.lang, knop: document.getElementById('voeruit').textContent.trim() }));
  meld(pqUi.lang === 'nl' && pqUi.knop === 'Voer uit', 'onbekende taal (it) valt terug op nl', JSON.stringify(pqUi));
  await pq.close();

  const csp = (await fetch(EDITOR + '/')).headers.get('content-security-policy') || '';
  const csp2 = (await fetch(EDITOR + '/voorbeeld.html')).headers.get('content-security-policy') || '';
  meld(/frame-ancestors/.test(csp) && /connect-src 'none'/.test(csp2), 'CSP editor + voorvertoning');

  meld(buiten.length === 0, 'geen verzoeken buiten de eigen oorsprong', buiten.join(', ') + ` (${verzoeken.length} verzoeken totaal)`);
  // CSP-meldingen over de spion zijn de bedoeling (de blokkade-proef).
  const echteFouten = fouten.filter((f) => !/favicon/.test(f) && !f.includes('127.0.0.1:8652'));
  meld(spionHits === 0, 'spion-server kreeg geen enkel verzoek', String(spionHits));
  meld(echteFouten.length === 0, 'geen fouten of waarschuwingen in de console', echteFouten.slice(0, 6).join(' || '));
} finally {
  await browser.close();
  gast.close();
  spion.close();
  if (server) server.kill();
}
console.log(mislukt ? `\n${mislukt} mislukt` : '\nAlles goed');
process.exit(mislukt ? 1 : 0);
