// Test van de slicer in Chrome for Testing (headless), achter dezelfde CSP als programmeren.oefenen.app:
//   1. los geopend: een kubus en een sleutelhanger met gat (zelf gemaakte STL) slicen voor elke printer; de G-code
//      nakijken: startcode, laaghoogte, temperaturen spuitkop en bed, alles binnen de plaat;
//   2. via Leerbrug (een ouderpagina): 4 sleutelhangers op een A1 mini, slicen, het .gcode.3mf openen en de
//      structuur vergelijken met wat Bambu Studio schrijft (bbs_3mf.cpp); te veel ontwerpen voor de plaat;
//   3. slepen: uit de zijbalk op de plaat, een botsing, buiten de plaat.
// PUPPETEER = pad naar puppeteer-core (standaard dat van sommie), CHROME = de browser, ALLE=1: alle printers.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { unzipSync, strFromU8 } from 'fflate';
import * as M from './modellen.mjs';

const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(hier, 'public');
const uitMap = path.join(hier, 'test/uit');
fs.mkdirSync(uitMap, { recursive: true });
const req = createRequire(import.meta.url);
const pup = req(process.env.PUPPETEER || '/Volumes/JWH/Developer/Webapps/sommie/node_modules/puppeteer-core');
const CHROME = process.env.CHROME || path.join(os.homedir(), '.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing');

/* ---- testmodellen ---- */
const modellen = { kubus: M.kubus(), sleutelhanger: M.sleutelhanger(), tweedelen: M.tweeDelen3MF() };
for (const [n, b] of Object.entries(modellen)) fs.writeFileSync(path.join(uitMap, n + (n === 'tweedelen' ? '.3mf' : '.stl')), b);

/* ---- server: /slicer/ met de CSP van de standaardregel in vercel.json; / = ouderpagina ---- */
const conf = JSON.parse(fs.readFileSync(path.join(hier, '..', 'vercel.json'), 'utf8'));
const csp = conf.headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.tar': 'application/x-tar' };
const OUDER = `<!doctype html><meta charset="utf-8"><body style="margin:0"><iframe id="f" src="/slicer/" style="width:1280px;height:800px;border:0"></iframe>
<script>
const f = document.getElementById('f'); let n = 0; const wacht = {}; window.gebeurtenissen = [];
window.addEventListener('message', (e) => { if (e.source !== f.contentWindow) return; const b = e.data;
  if (b.id && wacht[b.id]) { const w = wacht[b.id]; delete wacht[b.id]; b.soort === 'fout' ? w.nee(new Error(b.tekst)) : w.ja(b); } else window.gebeurtenissen.push(b); });
window.vraag = (soort, velden = {}, over = []) => new Promise((ja, nee) => { const id = 'q' + ++n; wacht[id] = { ja, nee }; f.contentWindow.postMessage({ leerbrug: 1, editor: 'slicer', soort, id, ...velden }, '*', over); });
</script>`;
const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/') {
    r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return r.end(OUDER);
  }
  const open = u.pathname.startsWith('/slicer-open/');
  if (!u.pathname.startsWith('/slicer/') && !open) return r.writeHead(404).end();
  const rest = u.pathname.slice(open ? '/slicer-open/'.length : '/slicer/'.length);
  let p = path.join(pub, decodeURIComponent(rest));
  if (!rest || rest.endsWith('/')) p = path.join(p, 'index.html');
  if (!p.startsWith(pub) || !fs.existsSync(p)) return r.writeHead(404).end();
  const deze = open ? csp.replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:*") : csp;
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Content-Security-Policy': deze });
  fs.createReadStream(p).pipe(r);
});
await new Promise((r) => server.listen(0, r));
/* ---- nagebootste Bambuddy (alleen de drie routes; met CORS zoals een proxy die zou zetten) ---- */
const bbLog = [];
const bb = http.createServer((q, r) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'X-API-Key, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
  if (q.method === 'OPTIONS') return r.writeHead(204, cors).end();
  const delen = [];
  q.on('data', (d) => delen.push(d));
  q.on('end', () => {
    const body = Buffer.concat(delen);
    bbLog.push({ methode: q.method, pad: q.url, sleutel: q.headers['x-api-key'], type: q.headers['content-type'], lengte: body.length, json: /json/.test(q.headers['content-type'] || '') ? JSON.parse(body) : null, zip: body.includes(Buffer.from('Metadata/plate_1.gcode')) });
    if (q.headers['x-api-key'] !== 'bb_test') return r.writeHead(401, { ...cors, 'Content-Type': 'application/json' }).end('{"detail":"Invalid API key"}');
    const j = (o) => r.writeHead(200, { ...cors, 'Content-Type': 'application/json' }).end(JSON.stringify(o));
    if (q.method === 'GET' && q.url === '/api/v1/printers/') return j([{ id: 7, name: 'A1 mini lokaal 3', model: 'A1 mini' }]);
    if (q.method === 'POST' && q.url === '/api/v1/library/files') return j({ id: 42, filename: 'x.gcode.3mf', file_type: 'gcode.3mf', file_size: body.length, thumbnail_path: null });
    if (q.method === 'POST' && q.url === '/api/v1/queue/') return j({ id: 1 });
    r.writeHead(404, cors).end();
  });
});
await new Promise((r) => bb.listen(0, '127.0.0.1', r));
const bbAdres = `http://127.0.0.1:${bb.address().port}`;
const basis = `http://localhost:${server.address().port}`;

const browser = await pup.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const fouten = [];
const resultaten = [];
const ok = (t) => console.log('  ok  ' + t);
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  page.on('pageerror', (e) => fouten.push('pagina: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && fouten.push('console: ' + m.text()));
  await page.goto(basis + '/slicer/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__slicer, { timeout: 20000 });

  /* ---- 1. los: per printer een kubus en een sleutelhanger ---- */
  console.log('1. los geopend, per printer');
  const PRINTERS = process.env.ALLE ? (await page.evaluate(() => [...document.querySelectorAll('#printer option')].map((o) => o.value))).filter((p) => p !== 'bambu-h2d') : ['bambu-a1-mini', 'bambu-p1s', 'prusa-mk4', 'creality-ender-3-v3'];
  const bestand = await page.$('#kies');
  await bestand.uploadFile(path.join(uitMap, 'kubus.stl'), path.join(uitMap, 'sleutelhanger.stl'));
  await page.waitForFunction(() => window.__slicer.staat.ontwerpen.length === 2);
  for (const id of PRINTERS) {
    await page.select('#printer', id);
    await page.waitForFunction((id) => window.__slicer.staat.profiel?.id === id, {}, id);
    await page.evaluate(() => window.__slicer.zetAllesErop());
    const t0 = Date.now();
    await page.click('#slice');
    await page.waitForFunction(() => !document.getElementById('uitkomst').hidden || document.getElementById('melding').classList.contains('fout'), { timeout: 180000 });
    const melding = await page.$eval('#melding', (e) => (e.classList.contains('fout') ? e.textContent : ''));
    assert.equal(melding, '', `${id}: ${melding}`);
    const u = await page.evaluate(async () => {
      const s = window.__slicer;
      const f = await s.printbestand('gcode');
      return { tekst: new TextDecoder().decode(f.data), tijd_s: s.staat.uitkomst.tijd_s, gram: s.staat.uitkomst.gram, profiel: s.staat.profiel, plaatsen: s.staat.ontwerpen.map((o) => [o.naam, o.x, o.y, o.rot]) };
    });
    fs.writeFileSync(path.join(uitMap, `browser-${id}.gcode`), u.tekst);
    const c = controleerGcode(u.tekst, u.profiel, id);
    resultaten.push({ id, sec: ((Date.now() - t0) / 1000).toFixed(1), ...c, tijd: Math.round(u.tijd_s / 60) + ' min', gram: u.gram });
    ok(`${id}: ${((Date.now() - t0) / 1000).toFixed(1)} s, ${Math.round(u.tijd_s / 60)} min, ${u.gram} g, lagen ${c.lagen} (${c.hoogte} mm), spuitkop ${c.spuitkop} °C, bed ${c.bed} °C, X ${c.x}, Y ${c.y}`);
  }

  /* ---- snelheid: alleen de sleutelhanger (~20 cm³) op de A1 mini ---- */
  await page.select('#printer', 'bambu-a1-mini');
  await page.waitForFunction(() => window.__slicer.staat.profiel?.id === 'bambu-a1-mini');
  await page.evaluate(() => {
    const s = window.__slicer.staat;
    for (const o of s.ontwerpen) o.opPlaat = o.naam === 'sleutelhanger';
    window.__slicer.zetAllesErop(s.ontwerpen.filter((o) => o.naam === 'sleutelhanger').map((o) => o.id));
  });
  const mm3 = await page.evaluate(() => Math.round(window.__slicer.staat.ontwerpen.find((o) => o.naam === 'sleutelhanger').mm3));
  let t0 = Date.now();
  await page.click('#slice');
  await page.waitForFunction(() => !document.getElementById('uitkomst').hidden, { timeout: 180000 });
  ok(`sleutelhanger ${(mm3 / 1000).toFixed(1)} cm³ op A1 mini: ${((Date.now() - t0) / 1000).toFixed(1)} s (inclusief project maken en G-code lezen)`);
  await page.screenshot({ path: path.join(uitMap, 'scherm-lagen.png') });

  /* ---- 2. via Leerbrug ---- */
  console.log('2. via Leerbrug');
  const ouder = await browser.newPage();
  await ouder.setViewport({ width: 1300, height: 820 });
  ouder.on('pageerror', (e) => fouten.push('ouder: ' + e.message));
  await ouder.goto(basis + '/', { waitUntil: 'load' });
  const hallo = await ouder.evaluate(async () => {
    for (let i = 0; i < 100; i++) {
      try {
        return await Promise.race([window.vraag('hallo'), new Promise((_, n) => setTimeout(() => n(new Error('wacht')), 300))]);
      } catch {}
    }
    throw new Error('geen hallo');
  });
  assert.equal(hallo.editor, 'slicer');
  assert.deepEqual(hallo.kan, ['hallo', 'laad', 'slice', 'bestand']);
  ok('hallo: ' + hallo.kan.join(', ') + `, ${hallo.printers.length} printers`);
  const sh = modellen.sleutelhanger.toString('base64');
  const laad = (n, extra = {}) => ouder.evaluate(async (sh, n, extra) => {
    const b = Uint8Array.from(atob(sh), (c) => c.charCodeAt(0));
    const bestanden = Array.from({ length: n }, (_, i) => ({ id: 'leerling' + (i + 1), naam: 'Leerling ' + (i + 1), titel: 'Sleutelhanger', data: b.buffer.slice(0), soort: 'stl' }));
    return window.vraag('laad', { bestanden, opPlaat: bestanden.map((b) => b.id), instellingen: { printer: 'bambu-a1-mini', kwaliteit: 'standaard', steun: false, rand: false }, ...extra });
  }, sh, n, extra);
  const vier = await laad(4);
  assert.equal(vier.opPlaat.length, 4, JSON.stringify(vier));
  assert.equal(vier.over.length, 0);
  ok('4 sleutelhangers op de A1 mini geschikt');
  const frame = ouder.frames().find((f) => f.url().includes('/slicer/'));
  const plaatsen = await frame.evaluate(() => window.__slicer.staat.ontwerpen.map((o) => ({ naam: o.naam, x: o.x, y: o.y, rot: o.rot })));
  await ouder.screenshot({ path: path.join(uitMap, 'scherm-vier.png') });
  t0 = Date.now();
  const sl = await ouder.evaluate(() => window.vraag('slice'));
  ok(`slice via brug: ${((Date.now() - t0) / 1000).toFixed(1)} s, ${Math.round(sl.tijd_s / 60)} min, ${sl.gram} g, ${sl.lagen} lagen`);
  const best = await ouder.evaluate(async () => {
    const a = await window.vraag('bestand');
    const u8 = new Uint8Array(a.data);
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return { naam: a.naam, soort: a.soort, b64: btoa(s) };
  });
  assert.equal(best.soort, 'gcode.3mf');
  assert.match(best.naam, /\.gcode\.3mf$/);
  const zipBuf = Buffer.from(best.b64, 'base64');
  fs.writeFileSync(path.join(uitMap, best.naam), zipBuf);
  const zip = unzipSync(new Uint8Array(zipBuf));
  const namen = Object.keys(zip).sort();
  for (const n of ['[Content_Types].xml', '_rels/.rels', '3D/3dmodel.model', 'Metadata/plate_1.gcode', 'Metadata/plate_1.gcode.md5', 'Metadata/model_settings.config', 'Metadata/_rels/model_settings.config.rels', 'Metadata/slice_info.config', 'Metadata/project_settings.config', 'Metadata/plate_1.json', 'Metadata/plate_1.png', 'Metadata/plate_1_small.png'])
    assert.ok(namen.includes(n), 'ontbreekt in .gcode.3mf: ' + n);
  const g = zip['Metadata/plate_1.gcode'];
  assert.equal(strFromU8(zip['Metadata/plate_1.gcode.md5']), crypto.createHash('md5').update(g).digest('hex').toUpperCase());
  const si = strFromU8(zip['Metadata/slice_info.config']);
  assert.match(si, /key="printer_model_id" value="N1"/);
  /* Wat Bambu Studio voor één spuitkop schrijft, zodat de printer het filament laat kiezen (18-12-2026). */
  assert.match(si, /key="extruder_type" value="0"/);
  assert.match(si, /key="nozzle_volume_type" value="0"/);
  assert.match(si, /<filament id="1" tray_info_idx="GFA00" type="PLA" color="#[0-9A-F]{6}" [^>]*group_id="0" nozzle_diameter="0.40" volume_type="Standard"/i);
  assert.equal((si.match(/<object identify_id=/g) || []).length, 4);
  for (let i = 1; i <= 4; i++) assert.ok(si.includes(`name="Leerling ${i}"`), 'object ' + i);
  assert.match(strFromU8(zip['Metadata/model_settings.config']), /key="gcode_file" value="Metadata\/plate_1.gcode"/);
  assert.match(strFromU8(zip['Metadata/_rels/model_settings.config.rels']), /Target="\/Metadata\/plate_1.gcode".*package\/2021\/gcode/);
  assert.match(strFromU8(zip['[Content_Types].xml']), /Extension="gcode" ContentType="text\/x.gcode"/);
  assert.equal(zip['Metadata/plate_1.png'][1], 0x50); // PNG
  const c4 = controleerGcode(strFromU8(g), JSON.parse(fs.readFileSync(path.join(pub, 'profielen/bambu-a1-mini.json'), 'utf8')), 'bambu-a1-mini (4)');
  ok(`.gcode.3mf: ${namen.length} onderdelen, md5 klopt, 4 objecten met naam, G-code binnen de plaat (X ${c4.x}, Y ${c4.y})`);
  const gebeurt = await ouder.evaluate(() => window.gebeurtenissen.map((g) => g.soort));
  assert.ok(gebeurt.includes('gereed') && gebeurt.includes('gesliced'), 'gebeurtenissen: ' + gebeurt);

  const veel = await laad(12);
  assert.ok(veel.over.length > 0 && veel.opPlaat.length + veel.over.length === 12, JSON.stringify(veel));
  const tekst = await frame.$eval('#melding', (e) => e.textContent);
  assert.match(tekst, /Past niet meer: \d+ ontwerpen/);
  const geenOverlap = await frame.evaluate(() => Object.values(window.__slicer.staat.controle).every((c) => c.ok));
  assert.ok(geenOverlap);
  ok(`12 sleutelhangers op A1 mini: ${veel.opPlaat.length} op de plaat, ${veel.over.length} over; melding "${tekst.slice(0, 60)}…"`);
  await ouder.screenshot({ path: path.join(uitMap, 'scherm-te-veel.png') });

  /* ---- 3. slepen ---- */
  console.log('3. slepen');
  await laad(3, { opPlaat: [] });
  const doos = async (sel) => (await frame.$(sel)).boundingBox();
  const sleepNaar = async (van, naar) => {
    await ouder.mouse.move(van.x, van.y);
    await ouder.mouse.down();
    for (let i = 1; i <= 8; i++) await ouder.mouse.move(van.x + ((naar.x - van.x) * i) / 8, van.y + ((naar.y - van.y) * i) / 8);
    await ouder.mouse.up();
  };
  const plaatPx = async (x, y) => {
    const d = await doos('#plaat');
    const p = await frame.evaluate((x, y) => { const [a, b] = window.__slicer.omzetting().naarPx(x, y); return [a / devicePixelRatio, b / devicePixelRatio]; }, x, y);
    return { x: d.x + p[0], y: d.y + p[1] };
  };
  const item = async (id) => {
    const d = await doos(`#ontwerpen li[data-id="${id}"]`);
    return { x: d.x + d.width / 2, y: d.y + d.height / 2 };
  };
  await sleepNaar(await item('leerling1'), await plaatPx(50, 50));
  await sleepNaar(await item('leerling2'), await plaatPx(130, 130));
  let st = await frame.evaluate(() => window.__slicer.staat.ontwerpen.map((o) => ({ id: o.id, op: o.opPlaat, x: o.x, y: o.y })));
  assert.ok(st[0].op && Math.abs(st[0].x - 50) < 1.5 && Math.abs(st[0].y - 50) < 1.5, JSON.stringify(st));
  assert.ok(st[1].op);
  let ctl = await frame.evaluate(() => window.__slicer.staat.controle);
  assert.ok(ctl.leerling1.ok && ctl.leerling2.ok);
  assert.equal(await frame.$eval('#slice', (b) => b.disabled), false);
  ok('twee ontwerpen uit de zijbalk op de plaat gesleept, op de plek van de muis');
  // botsing: leerling2 op leerling1 schuiven
  await sleepNaar(await plaatPx(130, 130), await plaatPx(60, 55));
  ctl = await frame.evaluate(() => window.__slicer.staat.controle);
  assert.deepEqual(ctl.leerling1.botst, ['leerling2']);
  assert.equal(await frame.$eval('#slice', (b) => b.disabled), true);
  assert.match(await frame.$eval('#melding', (e) => e.textContent), /niet goed: rood/);
  await ouder.screenshot({ path: path.join(uitMap, 'scherm-botsing.png') });
  ok('botsing: rood, "Maak printklaar" uit, melding');
  // buiten de plaat
  await sleepNaar(await plaatPx(60, 55), await plaatPx(170, 100));
  ctl = await frame.evaluate(() => window.__slicer.staat.controle);
  assert.equal(ctl.leerling2.buiten, true);
  assert.equal(ctl.leerling2.botst.length, 0);
  assert.equal(await frame.$eval('#slice', (b) => b.disabled), true);
  ok('buiten de plaat: rood, "Maak printklaar" uit');
  // draaien maakt het weer goed? terugslepen en draaien
  await sleepNaar(await plaatPx(170, 100), await plaatPx(120, 120));
  await frame.click('#draai');
  st = await frame.evaluate(() => window.__slicer.staat.ontwerpen.find((o) => o.id === 'leerling2'));
  assert.equal(st.rot, 90);
  ctl = await frame.evaluate(() => window.__slicer.staat.controle);
  assert.ok(ctl.leerling2.ok);
  await frame.click('#eraf');
  st = await frame.evaluate(() => window.__slicer.staat.ontwerpen.find((o) => o.id === 'leerling2'));
  assert.equal(st.opPlaat, false);
  ok('terugslepen, draaien (90°) en van de plaat halen');

  /* ---- 3MF met twee delen (zoals de 3D-editor) ---- */
  const drie = await ouder.evaluate(async (b64) => {
    const b = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return window.vraag('laad', { bestand: { naam: 'toren.3mf', data: b.buffer, soort: '3mf' } });
  }, modellen.tweedelen.toString('base64'));
  assert.equal(drie.opPlaat.length, 1);
  const maat = await frame.evaluate(() => { const o = window.__slicer.staat.ontwerpen[0]; return [o.model.max[0] - o.model.min[0], o.model.max[1] - o.model.min[1], o.hoog].map((v) => Math.round(v)); });
  assert.deepEqual(maat, [30, 20, 24]);
  ok('3MF met twee delen: één ontwerp van 30 × 20 × 24 mm');

  /* ---- 3b. kleuren (filamentwisselaar) ---- */
  console.log('3b. kleuren');
  {
    const emma = M.sleutelhangerNaam3MF().toString('base64');
    // een tweede ontwerp met hetzelfde rood: blauw plaatje, rode letters
    const sam = M.ontwerp3MF([{ tris: M.sleutelhangerDriehoeken({ L: 50, B: 24, D: 3, r: 3, n: 48 }), filament: 4 }, { tris: M.balk(20, 6, 3, 34, 18, 5), filament: 3 }], { naam: 'sam' }).toString('base64');
    const laadKleur = (instellingen) => ouder.evaluate(async (emma, sam, instellingen) => {
      const b = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0)).buffer;
      const bestanden = [{ id: 'emma', naam: 'Emma', data: b(emma), soort: '3mf' }, { id: 'sam', naam: 'Sam', data: b(sam), soort: '3mf' }];
      return window.vraag('laad', { bestanden, opPlaat: ['emma', 'sam'], instellingen });
    }, emma, sam, instellingen);
    // zonder wisselaar: kleuren zichtbaar, de slicer zegt dat het in één kleur wordt
    let r = await laadKleur({ printer: 'bambu-a1', kwaliteit: 'standaard', steun: false, rand: false, wisselaar: 0 });
    assert.deepEqual(r.ontwerpen.find((o) => o.id === 'emma').kleuren.map((k) => k.naam), ['wit', 'rood', 'blauw']);
    assert.match(await frame.$eval('#kleuren-hulp', (e) => e.textContent), /in één kleur geprint/);
    assert.deepEqual(await frame.$$eval('#wisselaar option', (o) => o.map((x) => x.textContent)), ['Geen (één kleur)', 'AMS lite (4 sloten)']);
    let s1 = await ouder.evaluate(() => window.vraag('slice'));
    assert.equal(s1.kleuren, null);
    ok('A1 zonder AMS lite: kleuren in de ontwerpen, melding "in één kleur", slice zonder wissels');
    // met AMS lite: drie sloten, hetzelfde rood deelt een slot, toren op de plaat
    r = await laadKleur({ printer: 'bambu-a1', wisselaar: 4 });
    const slot = (id, naam) => r.ontwerpen.find((o) => o.id === id).kleuren.find((k) => k.naam === naam)?.slot;
    assert.equal(slot('emma', 'rood'), slot('sam', 'rood'), JSON.stringify(r.ontwerpen));
    assert.equal(new Set([slot('emma', 'wit'), slot('emma', 'rood'), slot('emma', 'blauw')]).size, 3);
    assert.equal(slot('emma', 'blauw'), slot('sam', 'blauw'));
    assert.equal(await frame.$$eval('#sloten li', (l) => l.length), 4);
    assert.equal(await frame.$$eval('#sloten li.gebruikt', (l) => l.length), 3);
    const ok3 = await frame.evaluate(() => Object.values(window.__slicer.staat.controle).every((c) => c.ok) && window.__slicer.staat.profiel && document.getElementById('vulling-rij').hidden === false);
    assert.ok(ok3, 'ontwerpen naast de toren, keuze spoelen in de vulling zichtbaar');
    await ouder.screenshot({ path: path.join(uitMap, 'scherm-kleuren-plaat.png') });
    s1 = await ouder.evaluate(() => window.vraag('slice'));
    assert.ok(s1.kleuren && s1.kleuren.wissels > 0 && s1.kleuren.spoelGram > 0, JSON.stringify(s1.kleuren));
    assert.equal(s1.kleuren.sloten.length, 3);
    assert.match(await frame.$eval('#kleur-uitkomst', (e) => e.textContent), /3 kleuren, \d+ wissels\. Extra voor het wisselen/);
    await ouder.screenshot({ path: path.join(uitMap, 'scherm-kleuren-lagen.png') });
    const b3 = await ouder.evaluate(async () => {
      const a = await window.vraag('bestand');
      const u8 = new Uint8Array(a.data);
      let s = '';
      for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      return btoa(s);
    });
    const z3 = unzipSync(new Uint8Array(Buffer.from(b3, 'base64')));
    fs.writeFileSync(path.join(uitMap, 'kleuren-a1.gcode.3mf'), Buffer.from(b3, 'base64'));
    const si3 = strFromU8(z3['Metadata/slice_info.config']);
    const fl3 = [...si3.matchAll(/<filament id="(\d+)" [^>]*color="([^"]+)" used_m="[\d.]+" used_g="([\d.]+)"/g)];
    assert.equal(fl3.length, 3);
    assert.deepEqual(fl3.map((x) => x[2]).sort(), ['#1E88E5', '#E53935', '#FFFFFF']);
    assert.ok(fl3.every((x) => Number(x[3]) > 0));
    const pj3 = JSON.parse(strFromU8(z3['Metadata/plate_1.json']));
    assert.equal(pj3.filament_colors.length, 3);
    assert.deepEqual(JSON.parse(strFromU8(z3['Metadata/project_settings.config'])).filament_colour.length, 3);
    const g3 = strFromU8(z3['Metadata/plate_1.gcode']);
    assert.ok(/^M620 S1A/m.test(g3) && /^M620 S2A/m.test(g3));
    ok(`A1 + AMS lite: Emma en Sam delen het rode slot, toren vrij, ${s1.kleuren.wissels} wissels, +${s1.kleuren.spoelGram} g; .gcode.3mf met 3 filamenten (kleur, gram) in slice_info en plate_1.json`);
    // heel Sam in één slot, en sloten van de leerkracht op een P1S met 2 AMS
    await laadKleur({ printer: 'bambu-p1s', wisselaar: 8, sloten: [{ kleur: '#FFFFFF', naam: 'wit' }, { kleur: '#1A1A1A', naam: 'zwart' }, { kleur: '#E53935', naam: 'rood' }, { kleur: '#1E88E5', naam: 'blauw' }], koppel: { sam: 2 } });
    const st3 = await frame.evaluate(() => window.__slicer.staat.ontwerpen.map((o) => ({ id: o.id, eenSlot: o.eenSlot, koppel: Object.values(o.koppel) })));
    assert.deepEqual(st3.find((o) => o.id === 'emma').koppel.sort(), [1, 3, 4]);
    assert.equal(st3.find((o) => o.id === 'sam').eenSlot, 2);
    assert.equal(await frame.$$eval('#sloten li', (l) => l.length), 8);
    const s2 = await ouder.evaluate(() => window.vraag('slice'));
    assert.deepEqual(s2.kleuren.sloten.map((x) => x.slot).sort(), [1, 2, 3, 4]);
    ok('P1S met 2 × AMS (8 sloten), sloten van de leerkracht: wit 1, rood 3, blauw 4; Sam helemaal in slot 2 (zwart)');
    // MK4S + MMU3: standaard aan (5 sloten)
    await laadKleur({ printer: 'prusa-mk4s-mmu3' });
    assert.equal(await frame.$eval('#wisselaar', (e) => e.value), '5');
    const s4 = await ouder.evaluate(() => window.vraag('slice'));
    assert.ok(s4.kleuren.wissels > 0);
    ok(`Prusa MK4S + MMU3: wisselaar staat aan (5 sloten), ${s4.kleuren.wissels} wissels`);
    // terug naar de A1 mini zonder wisselaar (de pagina's hieronder lezen dezelfde opslag)
    await laadKleur({ printer: 'bambu-a1-mini', wisselaar: 0 });
  }

  /* ---- 4. Bambuddy ---- */
  console.log('4. Bambuddy (nagebootst)');
  const vulBambuddy = async (pg) => {
    await pg.evaluate((a) => localStorage.setItem('slicer.bambuddy.v1', JSON.stringify({ adres: a, sleutel: 'bb_test' })), bbAdres);
  };
  for (const [map, magWerken] of [['/slicer/', false], ['/slicer-open/', true]]) {
    const pg = await browser.newPage();
    await pg.setViewport({ width: 1280, height: 800 });
    await pg.goto(basis + map, { waitUntil: 'load' });
    await vulBambuddy(pg);
    await pg.reload({ waitUntil: 'load' });
    await pg.waitForFunction(() => window.__slicer);
    await (await pg.$('#kies')).uploadFile(path.join(uitMap, 'sleutelhanger.stl'));
    await pg.waitForFunction(() => window.__slicer.staat.ontwerpen.length === 1 && window.__slicer.staat.ontwerpen[0].opPlaat);
    await pg.click('#slice');
    await pg.waitForFunction(() => !document.getElementById('uitkomst').hidden, { timeout: 180000 });
    await pg.click('#bambuddy summary');
    const voor = bbLog.length;
    await pg.click('#bb-printers');
    await pg.waitForFunction(() => /gevonden|niet bereiken|weigert/.test(document.getElementById('bb-uit').textContent), { timeout: 15000 });
    const t1 = await pg.$eval('#bb-uit', (e) => e.textContent);
    if (!magWerken) {
      assert.match(t1, /niet bereiken/);
      assert.equal(bbLog.length, voor, 'met de CSP van nu mag er geen verzoek naar buiten gaan');
      ok('met de huidige CSP (connect-src self): geen verzoek, uitleg + terugval (bewaren, Bambuddy openen)');
    } else {
      assert.match(t1, /1 printer/);
      await pg.click('#bb-stuur');
      await pg.waitForFunction(() => /Verstuurd|niet bereiken|antwoordde/.test(document.getElementById('bb-uit').textContent), { timeout: 15000 });
      assert.match(await pg.$eval('#bb-uit', (e) => e.textContent), /Verstuurd/);
      const up = bbLog.find((l) => l.pad === '/api/v1/library/files');
      const qu = bbLog.find((l) => l.pad === '/api/v1/queue/');
      assert.ok(up && up.sleutel === 'bb_test' && /multipart\/form-data/.test(up.type) && up.zip, JSON.stringify(up));
      assert.deepEqual(qu.json, { library_file_id: 42, printer_id: 7, plate_id: 1, manual_start: true });
      ok('met connect-src naar het LAN en een CORS-proxy: printers, upload (.gcode.3mf, X-API-Key) en wachtrij (manual_start) kloppen');
    }
    await pg.close();
  }
} finally {
  await browser.close();
  server.close();
  bb.close();
}
if (fouten.length) {
  console.log('Fouten in de pagina:\n' + fouten.join('\n'));
  process.exitCode = 1;
}
console.log('\nPrinter | slice (s) | lagen | laag mm | spuitkop °C | bed °C | X | Y | tijd | gram | start');
for (const r of resultaten) console.log([r.id, r.sec, r.lagen, r.hoogte, r.spuitkop, r.bed, r.x, r.y, r.tijd, r.gram, r.start].join(' | '));

/* ---- de G-code nakijken ---- */
function controleerGcode(tekst, profiel, id) {
  const regels = tekst.split('\n');
  // startcode: wat de printer als eerste doet (na de commentaarkop)
  const verwacht = {
    'bambu-a1-mini': /;===== machine: A1 mini/, 'bambu-a1': /;===== machine: A1 =/, 'bambu-p1s': /;===== machine: P1S|M1002 gcode_claim_action/, 'bambu-x1c': /M1002 gcode_claim_action/, 'bambu-p1p': /M1002 gcode_claim_action/, 'bambu-p2s': /M1002|G28/, 'bambu-h2s': /M1002|G28/,
    'prusa-mk4': /M862\.3 P "MK4"/, 'prusa-mk4s': /M862\.3 P "MK4S"/, 'prusa-mini': /M862\.3 P "MINI"/,
    'prusa-mk4s-mmu3': /M862\.3 P "MK4S"[\s\S]*M862\.6 P "MMU3"/, 'prusa-mk4-mmu3': /M862\.3 P "MK4"[\s\S]*M862\.6 P "MMU3"/,
    'creality-ender-3-v3': /START_PRINT EXTRUDER_TEMP=\d+ BED_TEMP=\d+/, 'creality-k1': /START_PRINT|print_start|G28/i,
    'creality-k1-cfs': /START_PRINT EXTRUDER_TEMP=\d+ BED_TEMP=\d+/, 'creality-k2': /START_PRINT|G28/,
    'flashforge-ad5m': /G28|M190/, 'ultimaker-s5': /^;START_OF_HEADER/,
  };
  const sleutel = id.replace(/ \(.*/, '');
  const exe = tekst.indexOf('; EXECUTABLE_BLOCK_START');
  assert.ok(verwacht[sleutel].test(sleutel === 'ultimaker-s5' ? tekst : tekst.slice(exe)), `${id}: startcode klopt niet`);
  if (sleutel === 'ultimaker-s5') assert.match(regels[0], /^;START_OF_HEADER/, 'UltiMaker: kop bovenaan');
  // laaghoogte en lagen
  const lagen = regels.filter((r) => r.startsWith('; CHANGE_LAYER')).length;
  const hoogtes = [...new Set(regels.filter((r, i) => r.startsWith('; LAYER_HEIGHT:') && regels[i - 2]?.startsWith('; CHANGE_LAYER')).map((r) => Number(r.split(':')[1])))];
  const verwachtH = profiel.hoogte.standaard;
  const meest = hoogtes.sort((a, b) => regels.filter((r) => r === `; LAYER_HEIGHT: ${b}`).length - regels.filter((r) => r === `; LAYER_HEIGHT: ${a}`).length)[0];
  assert.ok(Math.abs(meest - verwachtH) < 0.011, `${id}: laaghoogte ${meest}, verwacht ${verwachtH}`);
  // temperaturen: de laatste spuitkop- en bedtemperatuur vóór de eerste laag
  const eersteLaag = regels.findIndex((r) => r.startsWith('; CHANGE_LAYER'));
  let spuit = null, bedT = null;
  for (let i = 0; i < eersteLaag; i++) {
    const r = regels[i].trim();
    let m = /^M10[49]\b.*?\b[SR](\d+)/.exec(r);
    if (m && +m[1] > 0) spuit = +m[1];
    m = /^M1[49]0\b.*?\bS(\d+)/.exec(r);
    if (m && +m[1] > 0) bedT = +m[1];
    m = /EXTRUDER_TEMP=(\d+) BED_TEMP=(\d+)/.exec(r);
    if (m) [spuit, bedT] = [+m[1], +m[2]];
  }
  assert.ok(spuit >= 190 && spuit <= 235, `${id}: spuitkop ${spuit} °C voor PLA`);
  assert.ok(bedT >= 45 && bedT <= 70, `${id}: bed ${bedT} °C voor PLA`);
  // binnen de plaat: alle extrusie na de startcode
  let x = 0, y = 0, inModel = false, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, rel = false;
  for (const r of regels) {
    if (r.startsWith('; CHANGE_LAYER')) inModel = true;
    if (r.startsWith('G91')) rel = true;
    if (r.startsWith('G90')) rel = false;
    if (!/^G[0-3] /.test(r)) continue;
    const mx = / X(-?[\d.]+)/.exec(r), my = / Y(-?[\d.]+)/.exec(r), me = / E(-?[\d.]+)/.exec(r);
    const nx = mx ? (rel ? x + +mx[1] : +mx[1]) : x, ny = my ? (rel ? y + +my[1] : +my[1]) : y;
    if (inModel && me && +me[1] > 0 && (nx !== x || ny !== y)) {
      x0 = Math.min(x0, x, nx); x1 = Math.max(x1, x, nx); y0 = Math.min(y0, y, ny); y1 = Math.max(y1, y, ny);
    }
    x = nx; y = ny;
  }
  const b = profiel.bed;
  assert.ok(x0 >= b.min[0] && x1 <= b.max[0] && y0 >= b.min[1] && y1 <= b.max[1], `${id}: buiten de plaat X ${x0}..${x1} Y ${y0}..${y1}`);
  const start = (tekst.slice(exe).split('\n').find((r) => /^(M862\.3|START_PRINT|;===== machine|M1002 gcode_claim_action|G28|;START_OF_HEADER|M190)/.test(r)) || '').slice(0, 40);
  return { lagen, hoogte: meest, spuitkop: spuit, bed: bedT, x: `${x0.toFixed(1)}..${x1.toFixed(1)}`, y: `${y0.toFixed(1)}..${y1.toFixed(1)}`, start };
}
