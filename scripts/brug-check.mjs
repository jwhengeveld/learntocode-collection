// Het contract met de app (oefenen.app), voor elke gebouwde editor: een gastpagina op een andere oorsprong praat via
// Leerbrug v1 zoals de client van de app (sommie: src/scratch/leerbrug.ts): hallo tot er antwoord komt, laden, het
// project opvragen, weer laden. Kijkt ook of een wijziging vlak vóór een leswissel bij de goede les terechtkomt.
//
// Gebruik: eerst de site bouwen (sh scripts/<editor>.sh), dan node scripts/brug-check.mjs [editor ...]
// Wat niet gebouwd is, wordt overgeslagen (met een regel). CHROME = pad naar de browser.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const puppeteer = createRequire(path.join(hier, '..', 'hedy-editor', 'package.json'))('puppeteer-core');
const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing');
const POORT = Number(process.env.PORT) || 8615;
const SITE = `http://localhost:${POORT}`;
const GAST = `http://localhost:${POORT + 1}`;

/*
 * Per editor wat de app gebruikt: `kan` (minstens), `a` en `b` twee projecten, `is` herkent een project, `wijzig` doet
 * in het venster van de editor wat een kind doet (weg = de editor meldt zonder project, of er is geen korte ingang).
 */
const E = {
  scratch: { kan: ['laad', 'project', 'beperk', 'markeer', 'controleer', 'voeruit', 'stop', 'plaatje', 'sprite'] },
  scratchjr: { kan: ['laad', 'project', 'controleer', 'voeruit', 'stop', 'plaatje'] },
  hedy: {
    kan: ['laad', 'project', 'controleer', 'markeer', 'voeruit', 'stop'],
    a: { formaat: 'hedy', data: { code: 'print les a', level: 1 } },
    b: { formaat: 'hedy', data: { code: 'print les b', level: 2 } },
    is: (d) => d.code,
    wijzig: () => window.HedyEditor.view.dispatch({ changes: { from: 0, insert: 'print nieuw\n' } }),
  },
  edublocks: {
    kan: ['laad', 'project', 'beperk', 'controleer', 'markeer', 'voeruit', 'stop'],
    a: { formaat: 'blockly-xml', data: { modus: 'python', xml: '' } },
    b: { formaat: 'blockly-xml', data: { modus: 'html', xml: '' } },
    is: (d) => d.modus + d.xml.length,
  },
  trinket: {
    kan: ['laad', 'project', 'controleer', 'markeer', 'voeruit', 'stop'],
    a: { formaat: 'bestanden', data: { modus: 'python', bestanden: { 'main.py': 'print("a")' } } },
    b: { formaat: 'bestanden', data: { modus: 'python', bestanden: { 'main.py': 'print("b")' } } },
    is: (d) => d.bestanden['main.py'],
    toets: '.cm-content',
  },
  stroom: {
    kan: ['laad', 'project', 'voeruit', 'stop', 'controleer', 'weergave', 'markeer', 'plaatje'],
    a: { formaat: 'stroomkring', data: { breed: 8, hoog: 6, delen: [{ soort: 'lamp', van: [1, 1], naar: [3, 1], stand: '.' }] } },
    b: { formaat: 'stroomkring', data: { breed: 8, hoog: 6, delen: [] } },
    is: (d) => d.delen.length,
    palet: 'draad3', // zoals een les het noemt; in de bak heet het een losse verbinding
  },
  ontwerp: { kan: ['laad', 'project', 'beperk', 'instellingen', 'controleer', 'printbestand', 'plaatje', 'markeer'] },
  makecode: { kan: ['laad', 'project', 'beperk', 'voeruit', 'stop', 'controleer', 'flash', 'markeer'] },
  slicer: { kan: ['laad', 'slice', 'bestand'] },
};

/*
 * Scratch: het project opvragen terwijl "Kijk of het klopt" draait. Het kind mag nooit de sprites halverwege bewaard
 * krijgen. Een sprite op (0, 0) die bij de vlag blijft lopen; het project.json mag ook zonder zip.
 */
async function scratchNakijken() {
  const kostuum = [{ name: 'wit', dataFormat: 'svg', assetId: 'ff3f2e0196df3c7d286c4c13e441b003', md5ext: 'ff3f2e0196df3c7d286c4c13e441b003.svg', rotationCenterX: 240, rotationCenterY: 180 }];
  const basis = { variables: {}, lists: {}, broadcasts: {}, comments: {}, currentCostume: 0, costumes: kostuum, sounds: [], volume: 100 };
  const json = JSON.stringify({
    targets: [
      { ...basis, isStage: true, name: 'Stage', blocks: {}, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'off', textToSpeechLanguage: null },
      {
        ...basis, isStage: false, name: 'Loper', layerOrder: 1, visible: true, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around',
        blocks: {
          v: { opcode: 'event_whenflagclicked', next: 'h', parent: null, inputs: {}, fields: {}, shadow: false, topLevel: true, x: 0, y: 0 },
          h: { opcode: 'control_forever', next: null, parent: 'v', inputs: { SUBSTACK: [2, 'm'] }, fields: {}, shadow: false, topLevel: false },
          m: { opcode: 'motion_changexby', next: null, parent: 'h', inputs: { DX: [1, [4, '3']] }, fields: {}, shadow: false, topLevel: false },
        },
      },
    ],
    monitors: [], extensions: [], meta: { semver: '3.0.0', vm: '0.2.0', agent: 'brug-check' },
  });
  const l = await window.vraag('laad', { project: { editor: 'scratch', formaat: 'sb3', data: new TextEncoder().encode(json).buffer } });
  const nakijken = window.vraag('controleer', { start: 'vlag', duur: 1000 });
  const nogEens = window.vraag('controleer', { start: 'vlag', duur: 500 });
  await new Promise((r) => setTimeout(r, 400));
  const p = await window.vraag('project', { formaat: 'json' });
  const u = [await nakijken, await nogEens];
  const x = JSON.parse(p.project.data).targets.find((t) => t.name === 'Loper').x;
  return { laad: l.soort, x, reeks: u.map((a) => a.sprites?.[0]?.reeks.map((q) => q.x)) };
}

const PAGINA = `<!doctype html><link rel="icon" href="data:,"><body style="margin:0"><iframe id="f" allow="usb" style="width:1280px;height:760px;border:0"></iframe><script>
const naam = new URLSearchParams(location.search).get('e'), f = document.getElementById('f'); let n = 0; const wacht = {}; window.log = [];
addEventListener('message', (e) => { const b = e.data; if (e.source !== f.contentWindow || e.origin !== '${SITE}' || !b || b.leerbrug !== 1 || b.editor !== naam) return;
  log.push({ soort: b.soort, id: b.id, project: b.project }); if (b.id && wacht[b.id]) { wacht[b.id](b); delete wacht[b.id]; } });
window.vraag = (soort, velden = {}, ms = 20000) => new Promise((goed) => { const id = 'v' + ++n; wacht[id] = goed;
  f.contentWindow.postMessage({ ...velden, leerbrug: 1, editor: naam, soort, id }, '${SITE}');
  setTimeout(() => { if (wacht[id]) { delete wacht[id]; goed({ soort: 'geen antwoord' }); } }, ms); });
window.klaar = async () => { for (let i = 0; i < 30; i++) { const a = await vraag('hallo', {}, 1500); if (a.soort === 'antwoord') return a; } return { soort: 'geen antwoord' }; };
f.src = '${SITE}/' + naam + '/?taal=nl';
</script>`;

const gekozen = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(E);
for (const e of gekozen) if (!E[e]) throw new Error('onbekende editor: ' + e);
const server = spawn(process.execPath, [path.join(hier, 'serve.mjs')], { stdio: 'ignore', env: { ...process.env, PORT: String(POORT) } });
const gast = http.createServer((_req, res) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(PAGINA); });
await new Promise((r) => gast.listen(POORT + 1, r));
await new Promise((r) => setTimeout(r, 400));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });

let fout = 0;
async function kijk(naam) {
  const o = E[naam];
  const meld = (goed, wat, detail = '') => {
    if (!goed) fout++;
    console.log(`${goed ? 'GOED ' : 'FOUT '} ${naam}: ${wat}${goed || !detail ? '' : '  ' + String(JSON.stringify(detail)).slice(0, 300)}`);
  };
  const page = await browser.newPage();
  try {
    await page.goto(`${GAST}/?e=${naam}`);
    const hallo = await page.evaluate(() => window.klaar());
    meld(hallo.versie === 1 && o.kan.every((k) => hallo.kan?.includes(k)), 'hallo: versie 1, en alles wat de app gebruikt', hallo);
    const onbekend = await page.evaluate(() => window.vraag('bestaatniet'));
    meld(onbekend.soort === 'fout', 'een onbekend bericht krijgt een fout', onbekend);
    if (naam === 'scratch') {
      const r = await page.evaluate(scratchNakijken);
      meld(r.x === 0 && r.reeks.every((q) => q?.[0] === 0 && q.at(-1) > 0), 'project tijdens het nakijken: het werk zoals het kind het had', r);
    }
    if (naam === 'scratchjr') {
      await page.evaluate(() => window.vraag('laad', { project: null }, 30000));
      await page.evaluate(() => { window.log.length = 0; });
      await page.frames().find((x) => x.url().startsWith(`${SITE}/${naam}/`)).evaluate(() => { window.ScratchJr.changed = true; });
      const p = await page.evaluate(() => window.vraag('project'));
      await new Promise((r) => setTimeout(r, 1100));
      const volgorde = await page.evaluate(() => window.log.map((x) => x.soort));
      meld(!!p.project?.data?.json && volgorde.join() === 'gewijzigd,antwoord', 'wijziging, dan project: eerst gewijzigd, daarna niets', volgorde);
    }
    if (!o.a) return;

    const project = async () => (await page.evaluate(() => window.vraag('project'))).project;
    const laad = (p) => page.evaluate((x) => window.vraag('laad', { project: x }), { editor: naam, ...p });
    const l = await laad(o.a);
    const pa = await project();
    meld(l.soort === 'antwoord' && pa?.editor === naam && pa.formaat === o.a.formaat, 'laad en project in de vorm van de app', { l, pa });
    /* Wat de app bewaart, komt er precies zo weer uit. */
    await laad(o.b);
    const pb = await project();
    await laad(pa);
    const terug = await project();
    meld(o.is(terug.data) === o.is(pa.data) && o.is(pb.data) !== o.is(pa.data), 'een bewaard project komt gelijk terug', { pa, terug });

    if (o.palet) {
      const w = await page.evaluate((p) => window.vraag('markeer', { palet: p, hier: 'Hier' }), o.palet);
      meld(w.gelukt === true, `laat zien waar (${o.palet})`, w);
    }
    if (o.wijzig || o.toets) {
      /* Een leswissel vlak na een wijziging: de melding komt vóór het project, en na het laden komt er niets meer. */
      const frame = page.frames().find((x) => x.url().startsWith(`${SITE}/${naam}/`));
      await page.evaluate(() => { window.log.length = 0; });
      if (o.wijzig) await frame.evaluate(o.wijzig);
      else {
        await (await frame.$(o.toets)).focus();
        await page.keyboard.type('#x');
      }
      const nieuw = await project();
      const volgorde = await page.evaluate(() => window.log.map((x) => x.soort));
      meld(o.is(nieuw.data) !== o.is(pa.data) && volgorde.join() === 'gewijzigd,antwoord', 'wijziging, dan project: eerst gewijzigd', volgorde);
      await laad(o.b);
      await new Promise((r) => setTimeout(r, 1100));
      const later = await page.evaluate(() => window.log.filter((x) => x.soort === 'gewijzigd').length);
      meld(later === 1, 'na het laden van de volgende les geen late melding', later);
    }
  } catch (e) {
    meld(false, 'de proef liep vast', String(e));
  } finally {
    await page.close();
  }
}
try {
  for (const naam of gekozen) {
    if (fs.existsSync(path.join(hier, '..', 'public', naam, 'index.html'))) await kijk(naam);
    else console.log(`OVER  ${naam}: niet gebouwd`);
  }
} finally {
  await browser.close();
  gast.close();
  server.kill();
}
console.log(fout ? `${fout} fout(en)` : 'brug: alles goed');
process.exit(fout ? 1 : 0);
