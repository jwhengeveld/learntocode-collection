// Test van 3D-ontwerpen: de gebouwde editor (public/, eerst `npm run bouw`) in Chrome for Testing, op /ontwerp/ met de
// headers uit vercel.json (dus ook de CSP), achter een kleine ouderpagina die Leerbrug spreekt.
// Bouwt een sleutelhanger (plaat, rond gat samengevoegd, tekst) en kijkt: hallo, laad + beperk, controleer, project,
// printbestand, opnieuw laden, gewijzigd, en de printcontrole bij een zwevend en een te groot ontwerp.
// Talen (13-12-2026): eerst zonder browser de dekking (elke tekst in nl, en, de, fr, es), daarna per taal (de, fr, es)
// de zichtbare kinderlaag: geen Engelse of Nederlandse tekst meer.
// PUPPETEER = pad naar puppeteer-core (standaard dat van sommie), CHROME = de browser, SHOTS = map voor screenshots.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { testNiveaus } from './test-niveaus.mjs';
import { fileURLToPath } from 'node:url';

const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(hier, 'public');
if (!fs.existsSync(path.join(pub, 'index.html'))) throw new Error('eerst bouwen: npm run bouw');
const conf = JSON.parse(fs.readFileSync(path.join(hier, '..', 'vercel.json'), 'utf8'));
const regels = conf.headers.map((h) => ({ re: new RegExp('^' + h.source.replace(/\(\.\*\)/g, '.*') + '$'), headers: h.headers }));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8' };

/* ------------------------------------------------------------------ dekking van de talen (zonder browser) */
const { NL, NL_KERN, NL_PATRONEN } = await import(path.join(hier, 'src/nl.mjs'));
const { DE_FR_ES, GROEP_KOP } = await import(path.join(hier, 'src/talen.mjs'));
const TALEN = ['de', 'fr', 'es'];
const vol = (r, n) => Array.isArray(r) && r.length === n && r.every((x) => typeof x === 'string' && x.trim());
/** Uit NL_PATRONEN: [Engels, Nederlands] per `__T("…","…")` in een vervanging. */
const patroonTeksten = NL_PATRONEN.flatMap(([, naar]) => [...naar.matchAll(/__T\(("(?:[^"\\]|\\.)*"),("(?:[^"\\]|\\.)*")\)/g)].map((m) => [JSON.parse(m[1]), JSON.parse(m[2])]));
{
  const dabble = [...Object.keys(NL), ...Object.keys(NL_KERN), ...patroonTeksten.map((x) => x[0])];
  const mis = dabble.filter((en) => !vol(DE_FR_ES[en], 3));
  assert.deepEqual(mis, [], 'DabbleCAD-teksten zonder de/fr/es in talen.mjs');
  assert.ok(vol(GROEP_KOP, 5), 'GROEP_KOP heeft vijf talen');
  console.log(`  ok dekking DabbleCAD: ${dabble.length} teksten in nl, de, fr en es (100%)`);
}
/* De eigen teksten van kind.js: TEKST (Nederlands → [en, de, fr, es]) en MELDING ([nl, en, de, fr, es] per melding). */
const kindBron = fs.readFileSync(path.join(hier, 'src/kind.js'), 'utf8');
const blok = (begin) => { const i = kindBron.indexOf(begin); assert.ok(i >= 0, begin); const j = kindBron.indexOf('\n  };', i); return kindBron.slice(i + begin.length - 1, j + 4); };
const TEKST = new Function('return ' + blok('var TEKST = {'))();
const MELDING = new Function('return ' + blok('var MELDING = {'))();
{
  const mis = Object.keys(TEKST).filter((nl) => !vol(TEKST[nl], 4));
  assert.deepEqual(mis, [], 'kinderlaag: zinnen zonder en/de/fr/es');
  /* elke Nederlandse tekst die kind.js aan L() of een venster geeft, staat in TEKST */
  const gebruikt = new Set();
  for (const m of kindBron.matchAll(/\b(?:L|venster|p|item)\('((?:[^'\\]|\\.)+)'/g)) gebruikt.add(m[1]);
  for (const m of kindBron.matchAll(/(?:tekst|uitleg): '((?:[^'\\]|\\.)+)'/g)) gebruikt.add(m[1]);
  /* en de namen in de tabellen: vormen, categorieën, instellingen, gereedschap */
  for (const naam of ['VORMEN', 'NAMEN', 'SOORT', 'CATS', 'PARAMS', 'ALGEMEEN', 'GEVORDERD_PARAMS']) {
    const i = kindBron.indexOf(`var ${naam} = `); assert.ok(i >= 0, naam);
    const tabel = kindBron.slice(i, kindBron.indexOf(';\n', i));
    for (const m of tabel.matchAll(/(?:: |, |\[)'([^']+)'\]?/g)) if (/[A-Z]/.test(m[1][0]) || /^[a-z]+ /.test(m[1])) gebruikt.add(m[1]);
  }
  for (const m of kindBron.slice(kindBron.indexOf('var NIVEAUS = ')).split(';\n')[0].matchAll(/, '([^']+)'\]/g)) gebruikt.add(m[1]);
  const namen = kindBron.slice(kindBron.indexOf('var namen = {'), kindBron.indexOf('};', kindBron.indexOf('var namen = {')));
  for (const m of namen.matchAll(/: '([^']+)'/g)) gebruikt.add(m[1]);
  /* catalogus-id's en sleutels zijn geen tekst */
  const geenTekst = (t) => /^[a-z0-9-]+$/.test(t) && !TEKST[t];
  const zonder = [...gebruikt].filter((t) => !geenTekst(t) && !TEKST[t]);
  assert.deepEqual(zonder, [], 'kinderlaag: teksten in kind.js die niet in TEKST staan');
  const melding = Object.keys(MELDING).filter((k) => MELDING[k].length !== 5 || MELDING[k].some((f) => typeof f !== 'function' || !f({ min: 1, x: 1, y: 1, z: 1, nu: [1, 1, 1] }).trim()));
  assert.deepEqual(melding, [], 'printmeldingen zonder vijf talen');
  console.log(`  ok dekking kinderlaag: ${Object.keys(TEKST).length} zinnen en ${Object.keys(MELDING).length} meldingen in nl, en, de, fr en es (100%)`);
}

const puppeteer = createRequire(process.env.PUPPETEER || '/Volumes/JWH/Developer/Webapps/sommie/package.json')('puppeteer-core');
const CHROME = process.env.CHROME || path.join(os.homedir(), '.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing');
const SHOTS = process.env.SHOTS || null;

function serve(poort, fn) {
  return new Promise((res) => { const s = http.createServer(fn).listen(poort, '127.0.0.1', () => res(s)); });
}
const editor = await serve(8681, (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!p.startsWith('/ontwerp/')) { res.writeHead(404); return res.end(); }
  let rel = p.slice('/ontwerp/'.length) || 'index.html';
  const f = path.join(pub, path.normalize(rel));
  if (!f.startsWith(pub)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end(); }
    for (const r of regels) if (r.re.test(p)) for (const h of r.headers) res.setHeader(h.key, h.value);
    res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream');
    res.end(data);
  });
});
const ORIGIN = 'http://localhost:8681';
const ouder = await serve(8682, (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!doctype html><html><body style="margin:0"><iframe id="f" src="${ORIGIN}/ontwerp/" style="width:1366px;height:768px;border:0"></iframe>
<script>
const f = document.getElementById('f'); let n = 0; const wacht = {}; window.log = [];
addEventListener('message', (e) => { if (e.source !== f.contentWindow || e.origin !== '${ORIGIN}') return; const b = e.data;
  if (b.soort === 'antwoord' || b.soort === 'fout') { const w = wacht[b.id]; if (w) { delete wacht[b.id]; w(b); } } else log.push(b); });
window.vraag = (soort, velden = {}) => new Promise((res) => { const id = 'v' + (++n); wacht[id] = res;
  f.contentWindow.postMessage({ leerbrug: 1, editor: 'ontwerp', soort, id, ...velden }, '${ORIGIN}');
  setTimeout(() => { if (wacht[id]) { delete wacht[id]; res({ soort: 'geen-antwoord' }); } }, 20000); });
</script></body></html>`);
});

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const fouten = [];
let ok = 0;
const stap = (t) => { ok++; console.log('  ok', t); };
try {
  const p = await browser.newPage();
  await p.setViewport({ width: 1366, height: 768 });
  p.on('pageerror', (e) => fouten.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) fouten.push(m.text()); });
  await p.goto('http://localhost:8682/', { waitUntil: 'networkidle0' });
  const vraag = (soort, velden) => p.evaluate((s, v) => window.vraag(s, v), soort, velden || {});

  let hallo;
  for (let i = 0; i < 60 && (!hallo || hallo.soort !== 'antwoord'); i++) { hallo = await vraag('hallo'); if (hallo.soort !== 'antwoord') await new Promise((r) => setTimeout(r, 500)); }
  assert.equal(hallo.soort, 'antwoord');
  assert.equal(hallo.editor, 'ontwerp');
  assert.deepEqual(hallo.kan, ['hallo', 'laad', 'project', 'beperk', 'instellingen', 'controleer', 'printbestand', 'plaatje', 'markeer']);
  assert.equal(hallo.printen, 'zelf', 'standaard print het kind zelf (openbare editor)');
  assert.ok(hallo.alleVormen.length > 80 && hallo.alleVormen.includes('gear') && hallo.alleVormen.includes('char-A'), 'alle vormen');
  assert.ok(!hallo.alleVormen.includes('scribble') && !hallo.alleVormen.includes('relief'));
  assert.ok(hallo.printers.some((q) => q.id === 'bambu-a1-mini' && q.x === 180));
  assert.ok(hallo.vormen.includes('text') && hallo.vormen.includes('cylinder-hole'));
  stap('hallo');

  assert.equal((await vraag('laad', { project: null, beperk: { vormen: ['box', 'cylinder-hole', 'text'] } })).soort, 'antwoord');
  const fr = p.frames().find((x) => x.url().startsWith(ORIGIN));
  const tegels = await fr.evaluate(() => [...document.querySelectorAll('.shape-tile')].map((t) => t.getAttribute('aria-label')));
  assert.deepEqual(tegels, ['Blok', 'Gat (rond)', 'Tekst']);
  assert.equal(await fr.evaluate(() => window.dabble.editor.doc.name), 'Mijn ontwerp');
  assert.equal(await fr.evaluate(() => document.querySelector('.workspace-bar').offsetParent), null, 'laser/CNC-balk verborgen');
  assert.equal(await fr.evaluate(() => (() => { const b = document.querySelector('.kind-bestand'); b.click(); const i = document.querySelector('[data-qa="kind-printer"]'); const t = i.firstChild.textContent; const u = i.querySelector('small').textContent; b.click(); return { t, u }; })().t), 'Naar de printer…', 'Naar de printer staat in Bestand');
  assert.equal(await fr.evaluate(() => document.querySelector('.save-state') && getComputedStyle(document.querySelector('.save-state')).display), 'none', 'in de app geen eigen opslagstand');
  stap('laad met beperk: drie vormen, Nederlands, rustige balk');

  // Alle vormen: categorieën, en een les mag ook vormen buiten de basis inzetten.
  assert.equal((await vraag('beperk', { vormen: ['gear', 'st-keyring', 'char-A', 'scribble'] })).vormen.join(), 'gear,st-keyring,char-A');
  assert.deepEqual(await fr.evaluate(() => [...document.querySelectorAll('.shape-tile')].map((t) => t.getAttribute('aria-label'))), ['Tandwiel', 'Sleutelhanger', 'A']);
  await vraag('beperk', { vormen: null });
  const cats = await fr.evaluate(() => [...document.querySelectorAll('.side-filter option')].map((o) => o.textContent));
  assert.deepEqual(cats, ['Basisvormen', 'Meer vormen', 'Symbolen', 'Bouwen en techniek', 'Onderdelen op maat', 'Letters en cijfers', 'Voorbeelden', 'Alle vormen']);
  const meer = await fr.evaluate(() => { const s = document.querySelector('.side-filter select'); s.value = 'structural'; s.dispatchEvent(new Event('change')); return [...document.querySelectorAll('.shape-tile')].map((t) => t.getAttribute('aria-label')); });
  assert.ok(meer.includes('Tandwiel') && meer.includes('Trap'), meer.join());
  await fr.evaluate(() => { const s = document.querySelector('.side-filter select'); s.value = 'basic'; s.dispatchEvent(new Event('change')); });
  await vraag('beperk', { vormen: ['box', 'cylinder-hole', 'text'] });
  stap('alle vormen: categorieën en beperk buiten de basis');

  // De sleutelhanger, met dezelfde handelingen als het vormpaneel.
  await fr.evaluate(() => {
    const ed = window.dabble.editor, S = window.dabbleLib.shapes;
    const cat = (id) => S.CATALOG.find((e) => e.id === id);
    const plaat = S.nodeFromCatalog(cat('box'));
    ed.addNode(plaat); ed.select([plaat.id]); ed.setShapeSize(0, 60); ed.setShapeSize(1, 22); ed.setShapeSize(2, 3);
    ed.setPosition('x', -30); ed.setPosition('y', -11); ed.setPosition('z', 0);
    const gat = S.nodeFromCatalog(cat('cylinder-hole'));
    ed.addNode(gat); ed.select([gat.id]); ed.setShapeSize(0, 6); ed.setShapeSize(1, 6); ed.setShapeSize(2, 3);
    ed.setPosition('x', -27); ed.setPosition('y', -3); ed.setPosition('z', 0);
    ed.select([plaat.id, gat.id]);
    window.__plaat = plaat.id;
  });
  await fr.evaluate(() => window.dabble.editor.group('union'));
  await fr.evaluate(() => {
    const ed = window.dabble.editor, S = window.dabbleLib.shapes;
    const t = S.nodeFromCatalog(S.CATALOG.find((e) => e.id === 'text')); t.params.text = 'EMMA';
    ed.addNode(t); ed.select([t.id]); ed.setShapeSize(2, 2); ed.setPosition('x', -18); ed.setPosition('y', -6); ed.setPosition('z', 3);
  });
  await new Promise((r) => setTimeout(r, 1200));
  // Rechtermuismenu: Nederlands, zonder boetseren en eigen vormen.
  const menu = await fr.evaluate(() => {
    const ed = window.dabble.editor; ed.select([ed.doc.nodes[0].id]);
    const c = document.querySelector('.viewport canvas'); const r = c.getBoundingClientRect();
    const hit = ed.doc.nodes[0];
    window.dabble._contextMenu({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, preventDefault() {}, target: c });
    return [...document.querySelectorAll('.menu .menu-label')].map((x) => x.textContent);
  });
  assert.ok(menu.includes('Kopiëren') && menu.includes('Gat maken') && !menu.some((m) => /Sculpt|Creations|Details|Mesh/.test(m)), menu.join(' | '));
  await fr.evaluate(() => document.querySelectorAll('.menu').forEach((m) => m.remove()));
  stap('rechtermuismenu: ' + menu.length + ' items in het Nederlands');

  const u = await vraag('controleer');
  assert.equal(u.soort, 'antwoord');
  assert.equal(u.aantal, 2);
  assert.deepEqual(u.teksten, ['EMMA']);
  assert.equal(u.gaten, 1);
  assert.equal(u.gatGemaakt, true);
  assert.deepEqual(u.maat, [60, 22, 5]);
  assert.equal(u.print.ok, true, JSON.stringify(u.print));
  assert.equal(u.vormen[0].soort, 'groep');
  assert.equal(u.vormen[0].delen[1].naam, 'Gat (rond)');
  stap('controleer: plaat met gat, tekst, printbaar (' + u.print.gram + ' g)');
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ontwerp-sleutelhanger.png') });

  const pr = await vraag('project');
  assert.equal(pr.project.editor, 'ontwerp');
  assert.equal(pr.project.formaat, 'dabble');
  const lengte = JSON.stringify(pr.project.data).length;
  assert.ok(pr.project.data.app === 'DabbleCAD' && Array.isArray(pr.project.data.nodes) && lengte < 20000, 'project klein: ' + lengte);
  stap('project (' + lengte + ' tekens JSON)');

  const pb = await p.evaluate(async () => { const a = await window.vraag('printbestand'); return { soort: a.soort, naam: a.naam, bytes: a.data && a.data.byteLength, kop: a.data && Array.from(new Uint8Array(a.data, 0, 2)) }; });
  assert.equal(pb.soort, 'antwoord');
  assert.equal(pb.naam, 'mijn-ontwerp.3mf');
  assert.deepEqual(pb.kop, [0x50, 0x4b], '3MF is een zip');
  stap('printbestand (' + pb.bytes + ' bytes)');

  // Plaatje voor de galerij (13-12-2026): twee vormen (plaat met gat, tekst) → data-URL ≤ 4000 tekens, een echt beeld.
  {
    const pl = await vraag('plaatje');
    assert.equal(pl.soort, 'antwoord', JSON.stringify(pl));
    assert.match(pl.plaatje, /^data:image\/(webp|jpeg);base64,/);
    assert.ok(pl.plaatje.length <= 4000, 'plaatje te groot: ' + pl.plaatje.length);
    const beeld = await p.evaluate(async (url) => {
      const img = new Image(); img.src = url; await img.decode();
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data; const kleuren = new Set(); let donker = 0;
      for (let i = 0; i < d.length; i += 4) { kleuren.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); if (d[i] + d[i + 1] + d[i + 2] < 600) donker++; }
      return { w: c.width, h: c.height, kleuren: kleuren.size, donker: donker / (d.length / 4) };
    }, pl.plaatje);
    assert.ok(beeld.w >= 100 && beeld.h >= 75, JSON.stringify(beeld));
    assert.ok(beeld.kleuren > 8 && beeld.donker > 0.05, 'plaatje is één kleur: ' + JSON.stringify(beeld));
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'ontwerp-plaatje.' + (pl.plaatje.startsWith('data:image/webp') ? 'webp' : 'jpg')), Buffer.from(pl.plaatje.split(',')[1], 'base64'));
    const klein = await vraag('plaatje', { breed: 80, hoog: 60 });
    assert.ok(klein.plaatje.length <= 4000 && klein.plaatje.length < pl.plaatje.length);
    const groot = await vraag('plaatje', { breed: 640, hoog: 480, kwaliteit: 0.95 });
    assert.ok(groot.plaatje.length <= 4000, 'groot gevraagd, toch ≤ 4000: ' + groot.plaatje.length);
    stap(`plaatje: ${pl.plaatje.slice(5, pl.plaatje.indexOf(';'))} ${beeld.w}×${beeld.h}, ${pl.plaatje.length} tekens, ${beeld.kleuren} kleuren (80×60: ${klein.plaatje.length}, 640×480 gevraagd: ${groot.plaatje.length})`);
  }

  const gewijzigd = await p.evaluate(() => window.log.filter((b) => b.soort === 'gewijzigd').length);
  assert.ok(gewijzigd >= 1, 'gewijzigd gemeld');
  assert.ok(await p.evaluate(() => window.log.some((b) => b.soort === 'gereed')), 'gereed gemeld');
  stap('gebeurtenissen gereed en gewijzigd');

  assert.equal((await vraag('laad', { project: null })).soort, 'antwoord');
  assert.equal((await vraag('controleer')).aantal, 0);
  assert.equal((await vraag('laad', { project: pr.project })).soort, 'antwoord');
  assert.deepEqual((await vraag('controleer')).teksten, ['EMMA']);
  stap('leeg laden en het project terugzetten');

  // Kleuren (13-12-2026): het palet van de klas, kleur per vorm, het 3MF met filament per onderdeel, en de slicer leest het.
  {
    const ins = await vraag('instellingen', { filamenten: [{ naam: 'wit', kleur: '#ffffff' }, { naam: 'zwart', kleur: '#1A1A1A' }, { naam: 'rood', kleur: '#E53935' }, { naam: 'blauw', kleur: '#1E88E5' }] });
    assert.deepEqual(ins.filamenten.map((f) => f.naam + f.kleur), ['wit#FFFFFF', 'zwart#1A1A1A', 'rood#E53935', 'blauw#1E88E5']);
    // de plaat met gat (groep) wit, de tekst rood: zoals een kind het doet, met het palet bij "Vast"
    const palet = await fr.evaluate(() => {
      const ed = window.dabble.editor;
      const tekst = ed.doc.nodes.find((n) => n.kind === 'text');
      ed.select([tekst.id]);
      window.dabble.inspector.render();
      document.querySelector('.insp-kind .kind-btn').click();
      const cellen = [...document.querySelectorAll('.color-pop.kind-kleurpalet .color-cell')];
      const uit = { kop: document.querySelector('.kind-kleurkop').textContent, namen: cellen.map((c) => c.getAttribute('aria-label')), eigen: !!document.querySelector('.color-pop input[type=color]') };
      cellen.find((c) => c.getAttribute('aria-label') === 'rood').click();
      uit.tekstKleur = ed.doc.nodes.find((n) => n.kind === 'text').color;
      ed.select([ed.doc.nodes.find((n) => n.type === 'group').id]);
      ed.setColor('#ffffff');
      return uit;
    });
    assert.deepEqual(palet, { kop: 'Kies een kleur', namen: ['wit', 'zwart', 'rood', 'blauw'], eigen: false, tekstKleur: '#e53935' });
    if (SHOTS) {
      await fr.evaluate(() => { const ed = window.dabble.editor; ed.select([ed.doc.nodes.find((n) => n.kind === 'text').id]); window.dabble.inspector.render(); document.querySelector('.insp-kind .kind-btn').click(); });
      await p.screenshot({ path: path.join(SHOTS, 'ontwerp-kleurpalet.png') });
      await fr.evaluate(() => document.querySelectorAll('.color-pop').forEach((x) => x.remove()));
    }
    stap('kleurpalet van de klas bij "Vast": vier kleuren met naam, geen eigen kleur; tekst rood, plaat wit');
    let c = await vraag('controleer');
    assert.deepEqual(c.kleuren, [{ nr: 1, naam: 'wit', kleur: '#FFFFFF' }, { nr: 3, naam: 'rood', kleur: '#E53935' }]);
    assert.equal(c.vormen.find((v) => v.soort === 'groep').filament, 1);
    assert.equal(c.vormen.find((v) => v.soort === 'text').filament, 3);
    assert.equal(c.vormen.find((v) => v.soort === 'groep').delen.find((d) => d.gat).filament, null);
    stap('controleer: kleuren wit (1) en rood (3), per vorm het filament, een gat geen');
    const lees3mf = () => p.evaluate(async () => { const a = await window.vraag('printbestand'); const u8 = new Uint8Array(a.data); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); });
    const { unzipSync, strFromU8 } = await import(path.join(hier, 'bron/deps/node_modules/three/examples/jsm/libs/fflate.module.js'));
    const { leesModel, gebruikteKleuren } = await import(path.join(hier, '..', 'slicer-editor/src/model.js'));
    let buf = Buffer.from(await lees3mf(), 'base64');
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'ontwerp-kleuren.3mf'), buf);
    let z = unzipSync(new Uint8Array(buf));
    let model = strFromU8(z['3D/3dmodel.model']);
    assert.match(model, /<m:colorgroup id="1"><m:color color="#FFFFFFFF"\/><m:color color="#1A1A1AFF"\/><m:color color="#E53935FF"\/><m:color color="#1E88E5FF"\/><\/m:colorgroup>/);
    assert.deepEqual([...model.matchAll(/<object id="\d+" name="[^"]*" type="model" pid="1" pindex="(\d)"/g)].map((m) => +m[1]).sort(), [0, 2]);
    assert.match(model, /<components><component objectid="2"\/><component objectid="3"\/><\/components>/);
    const ms = strFromU8(z['Metadata/model_settings.config']);
    assert.deepEqual([...ms.matchAll(/<part id="(\d+)"[\s\S]*?key="extruder" value="(\d+)"/g)].map((m) => m[2]).sort(), ['1', '3']);
    assert.equal(JSON.parse(strFromU8(z['Metadata/filamenten.json'])).length, 4);
    let m = leesModel(new Uint8Array(buf), 'x.3mf');
    assert.deepEqual(gebruikteKleuren(m).map((k) => `${k.nr} ${k.naam}`), ['1 wit', '3 rood']);
    stap('printbestand 3MF: m:colorgroup, pid/pindex per vorm, extruder per onderdeel in model_settings.config; de slicer leest wit en rood');

    // samenvoegen houdt per deel de kleur (multicolor): één onderdeel met per driehoek een kleur
    await fr.evaluate(() => { const ed = window.dabble.editor; ed.select(ed.doc.nodes.map((n) => n.id)); ed.group('union'); });
    await new Promise((r) => setTimeout(r, 800));
    c = await vraag('controleer');
    assert.equal(c.aantal, 1);
    assert.deepEqual(c.kleuren.map((k) => k.naam), ['wit', 'rood']);
    buf = Buffer.from(await lees3mf(), 'base64');
    z = unzipSync(new Uint8Array(buf));
    model = strFromU8(z['3D/3dmodel.model']);
    assert.match(model, /pindex="0"/);
    assert.ok((model.match(/ p1="2"/g) || []).length > 20, 'rode driehoeken in de samengevoegde vorm');
    m = leesModel(new Uint8Array(buf), 'x.3mf');
    assert.deepEqual(gebruikteKleuren(m).map((k) => k.naam), ['wit', 'rood']);
    stap('samengevoegd: per deel zijn kleur (per driehoek p1), de slicer leest wit en rood');

    // andere klaskleuren: het palet volgt, een nieuwe vorm krijgt een klaskleur
    await vraag('instellingen', { filamenten: [{ naam: 'geel', kleur: '#FDD835' }, { naam: 'groen', kleur: '#43A047' }] });
    const nieuw = await fr.evaluate(() => {
      const ed = window.dabble.editor, S = window.dabbleLib.shapes;
      const n = S.nodeFromCatalog(S.CATALOG.find((e) => e.id === 'box'));
      ed.addNode(n); ed.select([n.id]); window.dabble.inspector.render();
      document.querySelector('.insp-kind .kind-btn').click();
      const namen = [...document.querySelectorAll('.color-pop.kind-kleurpalet .color-cell')].map((x) => x.getAttribute('aria-label'));
      document.querySelectorAll('.color-pop').forEach((x) => x.remove());
      const kleur = n.color;
      ed.deleteSelection ? ed.deleteSelection() : null;
      return { namen, kleur };
    });
    assert.deepEqual(nieuw.namen, ['geel', 'groen']);
    assert.ok(['#fdd835', '#43a047'].includes(nieuw.kleur), nieuw.kleur);
    await vraag('instellingen', { filamenten: [] }); // terug naar de standaard
    assert.equal((await vraag('instellingen', {})).filamenten.length, 4);
    stap('eigen klaskleuren (geel, groen): palet en nieuwe vorm volgen; leeg = standaard');
    assert.equal((await vraag('laad', { project: pr.project })).soort, 'antwoord');
  }

  // Printer van de leerkracht: het werkvlak krijgt de maat van de plaat, de controle kijkt mee; STL als bestand.
  const ins = await vraag('instellingen', { printer: 'prusa-mk4', bestand: 'stl' });
  assert.equal(ins.printer.naam, 'Prusa MK4 / MK3S+');
  assert.deepEqual(await fr.evaluate(() => [window.dabble.editor.doc.workplane.width, window.dabble.editor.doc.workplane.length]), [250, 210]);
  const stl = await p.evaluate(async () => { const a = await window.vraag('printbestand'); return a.naam; });
  assert.equal(stl, 'mijn-ontwerp.stl');
  assert.equal((await vraag('controleer')).printer.id, 'prusa-mk4');
  await vraag('instellingen', { printer: { naam: 'Onze printer', x: 100, y: 100, z: 100 }, bestand: '3mf' });
  assert.ok((await vraag('controleer')).print.ok, 'past op 10 cm');
  await vraag('instellingen', { printer: { naam: 'Mini', x: 50, y: 50, z: 50 } });
  assert.ok((await vraag('controleer')).print.problemen.includes('te-groot'), 'te groot op 5 cm');
  await vraag('instellingen', { printer: 'standaard' });
  stap('instellingen: printer met vaste plaat, eigen maten, STL');

  // Stand Gevorderd (klas 1 en 2): meer gereedschap, schetsen, randen en plek in het vormpaneel; de les zet hem vast.
  assert.equal((await vraag('instellingen', { modus: 'gevorderd' })).modus, 'gevorderd');
  const gev = await fr.evaluate(() => {
    const ed = window.dabble.editor; ed.select([ed.doc.nodes[0].id]);
    window.dabble.inspector.render();
    return {
      knoppen: ['intersect', 'pattern', 'more'].map((id) => !window.dabble.btn[id].classList.contains('kind-weg')),
      schets: [...document.querySelectorAll('.shape-tile')].some((t) => t.getAttribute('aria-label') === 'Eigen vorm tekenen'),
      secties: [...document.querySelectorAll('.insp-section summary')].map((x) => x.textContent),
    };
  });
  assert.deepEqual(gev.knoppen, [true, true, true]);
  assert.ok(gev.secties.includes('Randen') && gev.secties.includes('Plek en maat'), gev.secties.join());
  await vraag('beperk', { vormen: null });
  assert.ok(await fr.evaluate(() => [...document.querySelectorAll('.shape-tile')].some((t) => t.getAttribute('aria-label') === 'Eigen vorm tekenen')), 'schetsen in Gevorderd');
  assert.equal(await fr.evaluate(() => { document.querySelector('.kind-bestand').click(); const m = [...document.querySelectorAll('.kind-menu button')].map((b) => b.firstChild.textContent); document.querySelector('.kind-menu').remove(); return m.some((x) => /Gevorderd/.test(x)); }), false, 'vaste stand: geen schakelaar');
  await vraag('instellingen', { modus: 'basis' });
  assert.equal(await fr.evaluate(() => window.dabble.btn.intersect.classList.contains('kind-weg')), true);
  await vraag('beperk', { vormen: ['box', 'cylinder-hole', 'text'] });
  stap('standen Basis en Gevorderd');

  // Menu Bestand: in de app geen Nieuw ontwerp, wel openen, bewaren en een model toevoegen.
  const menuB = await fr.evaluate(() => { document.querySelector('.kind-bestand').click(); const m = [...document.querySelectorAll('.kind-menu button')].map((b) => b.firstChild.textContent); document.querySelector('.kind-menu').remove(); return m; });
  assert.deepEqual(menuB, ['Naar de printer…', 'Open een ontwerp…', 'Bewaar als bestand', 'Voeg een 3D-model toe…']);
  stap('menu Bestand');

  // In de klas print alleen de leerkracht (13-12-2026): geen printbestand voor het kind, wel "Stuur naar je leerkracht".
  {
    assert.equal((await vraag('instellingen', { printen: 'leerkracht' })).printen, 'leerkracht');
    assert.equal((await vraag('hallo')).printen, 'leerkracht');
    await fr.evaluate(() => {
      window.__downloads = [];
      const oud = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__downloads.push(this.download); return; } return oud.call(this); };
    });
    await fr.evaluate(() => window.OntwerpKind.api.naarDePrinter());
    const v = await fr.evaluate(() => ({ knoppen: [...document.querySelectorAll('.kind-venster button')].map((b) => b.textContent), tekst: document.querySelector('.kind-venster').innerText, titel: (() => { const b = document.querySelector('.kind-bestand'); b.click(); const i = document.querySelector('[data-qa="kind-printer"]'); const t = i.firstChild.textContent; const u = i.querySelector('small').textContent; b.click(); return { t, u }; })().u }));
    assert.ok(!v.knoppen.includes('Bewaar het bestand') && v.knoppen.includes('Stuur naar je leerkracht'), v.knoppen.join());
    assert.ok(!/Je krijgt een bestand/.test(v.tekst), v.tekst);
    assert.match(v.titel, /stuur het naar je leerkracht/);
    const voor = await p.evaluate(() => window.log.length);
    await fr.evaluate(() => document.querySelector('[data-qa="kind-insturen"]').click());
    await new Promise((r) => setTimeout(r, 300));
    const ins = await p.evaluate((n) => window.log.slice(n).filter((b) => b.soort === 'insturen'), voor);
    assert.equal(ins.length, 1);
    assert.equal(ins[0].naam, 'Mijn ontwerp');
    assert.equal(await fr.evaluate(() => !!document.querySelector('.kind-venster')), false, 'venster dicht na insturen');
    // menu Bestand: alleen het ontwerpbestand, geen printbestand
    const mb = await fr.evaluate(() => { document.querySelector('.kind-bestand').click(); const m = [...document.querySelectorAll('.kind-menu button')].map((b) => b.firstChild.textContent); document.querySelector('.kind-menu').remove(); return m; });
    assert.ok(!mb.some((x) => /3MF|STL|printbestand/i.test(x)), mb.join());
    assert.deepEqual(await fr.evaluate(() => window.__downloads), [], 'geen download');
    // terug naar zelf: dan wel weer het printbestand
    await vraag('instellingen', { printen: 'zelf' });
    await fr.evaluate(() => window.OntwerpKind.api.naarDePrinter());
    assert.ok(await fr.evaluate(() => [...document.querySelectorAll('.kind-venster button')].some((b) => b.textContent === 'Bewaar het bestand')));
    await fr.evaluate(() => document.querySelector('.kind-venster').remove());
    stap('printen leerkracht: geen downloadknop, "Stuur naar je leerkracht" stuurt insturen {naam}; zelf: weer Bewaar het bestand');
  }

  // Printcontrole: zwevend, en te groot.
  await fr.evaluate(() => { const ed = window.dabble.editor; ed.select(ed.doc.nodes.map((n) => n.id)); ed.setPosition('z', 10); });
  assert.ok((await vraag('controleer')).print.problemen.includes('zweeft'));
  await fr.evaluate(() => window.OntwerpKind.api.naarDePrinter());
  const venster = await fr.evaluate(() => document.querySelector('.kind-venster h2').textContent + ' | ' + document.querySelector('.kind-venster .kind-fout').textContent);
  assert.match(venster, /^Nog niet te printen \| Je ontwerp zweeft/);
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'ontwerp-zweeft.png') });
  await fr.evaluate(() => document.querySelector('.kind-venster .hoofd').click()); // Neerzetten
  await new Promise((r) => setTimeout(r, 500));
  assert.equal((await vraag('controleer')).print.ok, true);
  await fr.evaluate(() => { const ed = window.dabble.editor; ed.select([ed.doc.nodes[0].id]); ed.setSize('x', 250); });
  assert.ok((await vraag('controleer')).print.problemen.includes('te-groot'));
  stap('printcontrole: zweeft (met Neerzetten) en te groot');

  assert.deepEqual((await vraag('beperk', { vormen: null })).vormen.length, hallo.vormen.length);
  stap('beperk opheffen');

  // Engels (9-12-2026): dezelfde bundel, met ?taal=en.
  // In een eigen context (eigen opslag): anders opent DabbleCAD los het laatst bewaarde ontwerp van de stappen hierboven.
  const ctx = browser.createBrowserContext ? await browser.createBrowserContext() : await browser.createIncognitoBrowserContext();
  const pe = await ctx.newPage();
  await pe.setViewport({ width: 1366, height: 768 });
  pe.on('pageerror', (e) => fouten.push('en: ' + e.message));
  await pe.goto(`${ORIGIN}/ontwerp/?taal=en`, { waitUntil: 'networkidle0' });
  await pe.waitForFunction(() => window.dabble && window.dabble.designId && document.querySelector('.shape-tile'), { timeout: 30000 });
  const en = await pe.evaluate(() => ({
    knop: (() => { const b = document.querySelector('.kind-bestand'); b.click(); const i = document.querySelector('[data-qa="kind-printer"]'); const t = i.firstChild.textContent; const u = i.querySelector('small').textContent; b.click(); return { t, u }; })().t,
    bestand: document.querySelector('.kind-bestand').textContent,
    tegels: [...document.querySelectorAll('.shape-tile')].slice(0, 3).map((t) => t.getAttribute('aria-label')),
    cat: document.querySelector('.side-filter option').textContent,
    lang: document.documentElement.lang,
    naam: window.dabble.editor.doc.name,
  }));
  assert.deepEqual(en, { knop: 'To the printer…', bestand: 'File', tegels: ['Box', 'Cylinder', 'Sphere'], cat: 'Basic shapes', lang: 'en', naam: 'My design' });
  await pe.evaluate(() => { const ed = window.dabble.editor, S = window.dabbleLib.shapes; const n = S.nodeFromCatalog(S.CATALOG.find((e) => e.id === 'box')); ed.addNode(n); ed.select([n.id]); ed.setPosition('z', 10); window.OntwerpKind.api.naarDePrinter(); });
  assert.match(await pe.evaluate(() => document.querySelector('.kind-venster').innerText), /Not ready to print yet[\s\S]*floats above the plate/);
  await pe.close();
  await ctx.close();
  stap('Engels: knoppen, vormen, categorieën en de printcontrole');

  // Duits, Frans, Spaans (13-12-2026): dezelfde bundel met ?taal=de|fr|es, in de stand Gevorderd (de meeste teksten).
  // Elke zichtbare tekst (en title/aria-label) in de kinderlaag mag geen Engelse of Nederlandse tekst zijn, tenzij die
  // in de taal zelf hetzelfde is (Ring, Plus, Vase). Engels = de bron van DabbleCAD (sleutels van nl.mjs, de catalogus,
  // de soortnamen) en de Engelse kolom van kind.js; Nederlands = de waarden van nl.mjs en de sleutels van kind.js.
  {
    const schoon = (t) => String(t).trim();
    const ENGELS = new Set([...Object.keys(NL), ...Object.keys(NL_KERN), ...Object.keys(DE_FR_ES), GROEP_KOP[0], ...Object.values(TEKST).map((r) => r[0])].map(schoon));
    const NEDERLANDS = new Set([...Object.values(NL), ...Object.values(NL_KERN), ...patroonTeksten.map((x) => x[1]), GROEP_KOP[1], ...Object.keys(TEKST)].map(schoon));
    /* stukjes uit de patronen ('shapes', 'drag onto the workplane, …'): ook niet ín een langere tekst */
    const stukjes = patroonTeksten.flatMap(([en, nl]) => [en, nl]).filter((x) => x.length > 4);
    const VERWACHT = {
      de: { printer: 'Zum Drucker…', bestand: 'Datei', cat: 'Grundformen', tegels: ['Eigene Form zeichnen', 'Würfel', 'Zylinder', 'Kugel'], naam: 'Mein Design', titel: '3D-Design', kopie: 'Kopieren', venster: /^Noch nicht druckbar \| Dein Design schwebt/ },
      fr: { printer: 'Vers l’imprimante…', bestand: 'Fichier', cat: 'Formes de base', tegels: ['Dessiner ta forme', 'Cube', 'Cylindre', 'Sphère'], naam: 'Ma création', titel: 'Création 3D', kopie: 'Copier', venster: /^Pas encore prêt à imprimer \| Ta création flotte/ },
      es: { printer: 'A la impresora…', bestand: 'Archivo', cat: 'Formas básicas', tegels: ['Dibujar tu forma', 'Cubo', 'Cilindro', 'Esfera'], naam: 'Mi diseño', titel: 'Diseño 3D', kopie: 'Copiar', venster: /^Todavía no se puede imprimir \| Tu diseño flota/ },
    };
    for (const taal of TALEN) {
      const k = TALEN.indexOf(taal);
      const EIGEN = new Set([...Object.values(DE_FR_ES).map((r) => r[k]), GROEP_KOP[2 + k], ...Object.values(TEKST).map((r) => r[1 + k])].map(schoon));
      const fout = (t) => (ENGELS.has(t) || NEDERLANDS.has(t)) && !EIGEN.has(t);
      const cx = browser.createBrowserContext ? await browser.createBrowserContext() : await browser.createIncognitoBrowserContext();
      const pt = await cx.newPage();
      await pt.setViewport({ width: 1366, height: 768 });
      pt.on('pageerror', (e) => fouten.push(taal + ': ' + e.message));
      pt.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) fouten.push(taal + ': ' + m.text()); });
      await pt.goto(`${ORIGIN}/ontwerp/?taal=${taal}&modus=gevorderd`, { waitUntil: 'networkidle0' });
      await pt.waitForFunction(() => window.dabble && window.dabble.designId && document.querySelector('.shape-tile'), { timeout: 30000 });
      const v = VERWACHT[taal];
      const kop = await pt.evaluate(() => ({
        printer: (() => { const b = document.querySelector('.kind-bestand'); b.click(); const i = document.querySelector('[data-qa="kind-printer"]'); const t = i.firstChild.textContent; const u = i.querySelector('small').textContent; b.click(); return { t, u }; })().t,
        bestand: document.querySelector('.kind-bestand').textContent,
        cat: document.querySelector('.side-filter option').textContent,
        tegels: [...document.querySelectorAll('.shape-tile')].slice(0, 4).map((t) => t.getAttribute('aria-label')),
        naam: window.dabble.editor.doc.name, lang: document.documentElement.lang, titel: document.title, taal: window.OntwerpTaal,
      }));
      assert.deepEqual(kop, { printer: v.printer, bestand: v.bestand, cat: v.cat, tegels: v.tegels, naam: v.naam, lang: taal, titel: v.titel, taal }, taal);
      /* De app geeft een leeg ontwerp mee met de standaardnaam "Mijn ontwerp": in de taal van het kind (13-12-2026). */
      assert.equal(await pt.evaluate(async () => { await window.OntwerpKind.api.laad({ data: { app: 'DabbleCAD', version: 1, name: 'Mijn ontwerp', nodes: [], workplane: { width: 180, length: 180, snap: 1, units: 'mm' } } }); return window.dabble.editor.doc.name; }), v.naam, taal + ': standaardnaam uit de app');

      /* Alles wat zichtbaar is, na elke handeling: tekst, title, aria-label en placeholder van zichtbare elementen. */
      const gezien = new Map();
      const neem = async (waar) => {
        const t = await pt.evaluate(() => {
          const uit = [];
          const zichtbaar = (el) => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && (el.offsetParent !== null || cs.position === 'fixed'); };
          const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = w.nextNode())) { const x = n.textContent.trim(); if (x && n.parentElement && !n.parentElement.closest('script,style') && zichtbaar(n.parentElement)) uit.push(x); }
          document.querySelectorAll('[title],[aria-label],[placeholder]').forEach((el) => { if (zichtbaar(el)) ['title', 'aria-label', 'placeholder'].forEach((a) => { const x = (el.getAttribute(a) || '').trim(); if (x) uit.push(x); }); });
          document.querySelectorAll('select option').forEach((o) => { if (zichtbaar(o.parentElement)) uit.push(o.textContent.trim()); });
          return uit;
        });
        t.forEach((x) => { if (!gezien.has(x)) gezien.set(x, waar); });
      };
      await neem('start');
      await pt.evaluate(() => { const ed = window.dabble.editor, S = window.dabbleLib.shapes; for (const id of ['box', 'star', 'cylinder-hole', 'text']) ed.addNode(S.nodeFromCatalog(S.CATALOG.find((e) => e.id === id))); ed.select([ed.doc.nodes[0].id]); window.dabble.inspector.render(); });
      await new Promise((r) => setTimeout(r, 400));
      await neem('vormpaneel');
      for (const i of [1, 3]) { await pt.evaluate((i) => { const ed = window.dabble.editor; ed.select([ed.doc.nodes[i].id]); window.dabble.inspector.render(); }, i); await neem('vormpaneel ' + i); }
      await pt.evaluate(() => document.querySelector('.insp-kind .kind-btn').click());
      await neem('kleurpalet');
      await pt.evaluate(() => document.querySelectorAll('.color-pop').forEach((x) => x.remove()));
      await pt.evaluate(() => { const ed = window.dabble.editor; ed.select(ed.doc.nodes.slice(0, 3).map((n) => n.id)); ed.group('union'); window.dabble.inspector.render(); });
      await new Promise((r) => setTimeout(r, 600));
      await neem('samengevoegd');
      const menuT = await pt.evaluate(() => { const ed = window.dabble.editor; ed.select([ed.doc.nodes[0].id]); const c = document.querySelector('.viewport canvas'); const r = c.getBoundingClientRect(); window.dabble._contextMenu({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, preventDefault() {}, target: c }); return [...document.querySelectorAll('.menu .menu-label')].map((x) => x.textContent); });
      assert.ok(menuT.includes(v.kopie) && !menuT.some((m) => /Select faces|Sculpt|Creations|Details|Mesh/.test(m)), taal + ': ' + menuT.join(' | '));
      await neem('rechtermuismenu');
      await pt.evaluate(() => document.querySelectorAll('.menu').forEach((m) => m.remove()));
      await pt.evaluate(() => { window.dabble.editor.select([]); const c = document.querySelector('.viewport canvas'); const r = c.getBoundingClientRect(); window.dabble._contextMenu({ clientX: r.left + 5, clientY: r.top + 5, preventDefault() {}, target: c }); });
      await neem('rechtermuismenu leeg');
      await pt.evaluate(() => document.querySelectorAll('.menu').forEach((m) => m.remove()));
      for (const c of ['more', 'flat', 'structural', 'generators', 'text', 'starters', 'all']) {
        await pt.evaluate((c) => { const s = document.querySelector('.side-filter select'); s.value = c; s.dispatchEvent(new Event('change')); }, c);
        await neem('categorie ' + c);
      }
      await pt.evaluate(() => { const s = document.querySelector('.side-filter select'); s.value = 'basic'; s.dispatchEvent(new Event('change')); });
      await pt.evaluate(() => document.querySelector('.kind-bestand').click());
      await neem('menu Bestand');
      await pt.evaluate(() => document.querySelector('.kind-menu').remove());
      await pt.evaluate(() => window.OntwerpKind.api.naarDePrinter());
      await neem('naar de printer');
      await pt.evaluate(() => document.querySelector('.kind-venster').remove());
      await pt.evaluate(() => { const ed = window.dabble.editor; ed.select(ed.doc.nodes.map((n) => n.id)); ed.setPosition('z', 10); window.OntwerpKind.api.naarDePrinter(); });
      assert.match(await pt.evaluate(() => document.querySelector('.kind-venster h2').textContent + ' | ' + document.querySelector('.kind-venster .kind-fout').textContent), v.venster);
      await neem('printcontrole');
      if (SHOTS) await pt.screenshot({ path: path.join(SHOTS, `ontwerp-${taal}.png`) });
      await pt.evaluate(() => document.querySelector('.kind-venster').remove());

      /* Ook wat niet tegelijk in beeld staat: elke vorm uit de catalogus, elke soort, elke instelling, de categorieën. */
      const lijsten = await pt.evaluate(() => {
        const S = window.dabbleLib.shapes, K = window.OntwerpKind;
        const vormen = K.vormen(S.CATALOG, 'all').map((e) => e.name);
        const soorten = Object.keys(S.KINDS).map((kind) => K.soortNaam({ kind }) || S.kindName({ kind })).concat([K.soortNaam({ type: 'group' }), K.soortNaam({ kind: 'box', hole: true }), K.soortNaam({ kind: 'cylinder', hole: true })]);
        const labels = Object.keys(S.KINDS).flatMap((kind) => K.params(kind, S.KINDS[kind].params || []).map((d) => d.label));
        return { vormen, soorten, labels, cats: K.categorieen().map((c) => c.name), kleuren: K.kleuren().map((c) => c.naam), catalogus: S.CATALOG.filter((e) => !/^char-/.test(e.id)).map((e) => e.name), mist: K.mist() };
      });
      assert.ok(lijsten.vormen.length > 80, 'alle vormen');
      lijsten.catalogus.forEach((x) => ENGELS.add(schoon(x)));
      ['vormen', 'soorten', 'labels', 'cats', 'kleuren'].forEach((w) => lijsten[w].forEach((x) => { if (!gezien.has(x)) gezien.set(x, w); }));
      assert.deepEqual(lijsten.mist, [], taal + ': eigen teksten zonder vertaling');
      const rest = [...gezien.keys()].filter((t) => fout(schoon(t)) || stukjes.some((x) => new RegExp('(^|\\W)' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|\\W)').test(t)));
      assert.deepEqual(rest.map((t) => `${t} (${gezien.get(t)})`), [], taal + ': Engelse of Nederlandse tekst in beeld');
      await pt.close();
      await cx.close();
      stap(`${taal}: ${gezien.size} zichtbare teksten (vormpaneel, categorieën, knoppen, menu's, meldingen), geen Engels of Nederlands`);
    }
  }

  await testNiveaus({ vraag, fr, stap, p });
  assert.deepEqual(fouten, [], 'geen fouten in de console');
  stap('geen fouten in de console (met de CSP van vercel.json)');
  console.log(`3D-ontwerpen: ${ok} stappen goed`);
} finally {
  await browser.close();
  editor.close();
  ouder.close();
}
