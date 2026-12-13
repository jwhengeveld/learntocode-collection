// Test van 3D-ontwerpen: de gebouwde editor (public/, eerst `npm run bouw`) in Chrome for Testing, op /ontwerp/ met de
// headers uit vercel.json (dus ook de CSP), achter een kleine ouderpagina die Leerbrug spreekt.
// Bouwt een sleutelhanger (plaat, rond gat samengevoegd, tekst) en kijkt: hallo, laad + beperk, controleer, project,
// printbestand, opnieuw laden, gewijzigd, en de printcontrole bij een zwevend en een te groot ontwerp.
// PUPPETEER = pad naar puppeteer-core (standaard dat van sommie), CHROME = de browser, SHOTS = map voor screenshots.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(hier, 'public');
if (!fs.existsSync(path.join(pub, 'index.html'))) throw new Error('eerst bouwen: npm run bouw');
const conf = JSON.parse(fs.readFileSync(path.join(hier, '..', 'vercel.json'), 'utf8'));
const regels = conf.headers.map((h) => ({ re: new RegExp('^' + h.source.replace(/\(\.\*\)/g, '.*') + '$'), headers: h.headers }));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8' };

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
  assert.deepEqual(hallo.kan, ['hallo', 'laad', 'project', 'beperk', 'instellingen', 'controleer', 'printbestand']);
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
  assert.equal(await fr.evaluate(() => document.querySelector('.kind-printer').textContent), 'Naar de printer');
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
  assert.deepEqual(menuB, ['Open een ontwerp…', 'Bewaar als bestand', 'Voeg een 3D-model toe…']);
  stap('menu Bestand');

  // Printcontrole: zwevend, en te groot.
  await fr.evaluate(() => { const ed = window.dabble.editor; ed.select(ed.doc.nodes.map((n) => n.id)); ed.setPosition('z', 10); });
  assert.ok((await vraag('controleer')).print.problemen.includes('zweeft'));
  await fr.evaluate(() => document.querySelector('.kind-printer').click());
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
    knop: document.querySelector('.kind-printer').textContent,
    bestand: document.querySelector('.kind-bestand').textContent,
    tegels: [...document.querySelectorAll('.shape-tile')].slice(0, 3).map((t) => t.getAttribute('aria-label')),
    cat: document.querySelector('.side-filter option').textContent,
    lang: document.documentElement.lang,
    naam: window.dabble.editor.doc.name,
  }));
  assert.deepEqual(en, { knop: 'To the printer', bestand: 'File', tegels: ['Box', 'Cylinder', 'Sphere'], cat: 'Basic shapes', lang: 'en', naam: 'My design' });
  await pe.evaluate(() => { const ed = window.dabble.editor, S = window.dabbleLib.shapes; const n = S.nodeFromCatalog(S.CATALOG.find((e) => e.id === 'box')); ed.addNode(n); ed.select([n.id]); ed.setPosition('z', 10); document.querySelector('.kind-printer').click(); });
  assert.match(await pe.evaluate(() => document.querySelector('.kind-venster').innerText), /Not ready to print yet[\s\S]*floats above the plate/);
  await pe.close();
  await ctx.close();
  stap('Engels: knoppen, vormen, categorieën en de printcontrole');

  assert.deepEqual(fouten, [], 'geen fouten in de console');
  stap('geen fouten in de console (met de CSP van vercel.json)');
  console.log(`3D-ontwerpen: ${ok} stappen goed`);
} finally {
  await browser.close();
  editor.close();
  ouder.close();
}
