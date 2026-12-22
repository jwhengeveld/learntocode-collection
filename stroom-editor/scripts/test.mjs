// Test van de stroomkring-editor: eerst de oplosser (kring.ts, in node), dan de editor in Chrome for Testing achter
// een kleine ouderpagina die Leerbrug spreekt (hallo, laad, gewijzigd, project, voeruit, controleer, stop).
// PUPPETEER = pad naar puppeteer-core (standaard dat van sommie), CHROME = de browser, SHOTS = map voor screenshots.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { testHulp } from './test-hulp.mjs';
import { testVrij } from './test-vrij.mjs';

const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stroom-'));

/* ---- 1. de oplosser ---- */
await esbuild.build({ entryPoints: [path.join(hier, 'src/kring.ts')], bundle: true, format: 'esm', outfile: path.join(tmp, 'kring.mjs'), logLevel: 'warning' });
const K = await import(pathToFileURL(path.join(tmp, 'kring.mjs')).href);
const B = 8, H = 6;
const ring = (midden) => [
  K.legDeel('batterij', [0, 3], [0, 1]), // plus boven
  K.legDeel('draad', [0, 1], [2, 1]),
  ...midden,
  K.legDeel('draad', [4, 1], [6, 1]),
  K.legDeel('lamp', [6, 1], [6, 3]),
  K.legDeel('draad', [0, 3], [5, 3]),
  K.legDeel('draad', [5, 3], [6, 3]),
];
const per = (delen, t) => K.simuleer(B, H, delen, t);
const lampVan = (u, plek) => u.per[plek].licht;
// gesloten kring: het lampje brandt fel
let kring = ring([K.legDeel('draad', [2, 1], [4, 1])]);
assert.equal(lampVan(per(kring), '6163'), 'fel');
// open schakelaar: uit; dicht: fel
let sch = K.legDeel('schakelaar', [2, 1], [4, 1]);
assert.equal(lampVan(per(ring([sch])), '6163'), 'uit');
assert.equal(lampVan(per(ring([K.draaiDeel(sch)])), '6163'), 'fel');
// knop: alleen als hij is ingedrukt
const knop = ring([K.legDeel('knop', [2, 1], [4, 1])]);
assert.equal(lampVan(per(knop, K.RUST), '6163'), 'uit');
assert.equal(lampVan(per(knop, K.GEWOON), '6163'), 'fel');
// serie: twee lampjes zwak
const serie = ring([K.legDeel('lamp', [2, 1], [4, 1])]);
assert.equal(lampVan(per(serie), '6163'), 'zwak');
assert.equal(lampVan(per(serie), '2141'), 'zwak');
// parallel: allebei fel
const par = [...kring, K.legDeel('lamp', [4, 1], [4, 3])];
assert.equal(lampVan(per(par), '6163'), 'fel');
assert.equal(lampVan(per(par), '4143'), 'fel');
// kortsluiting: een draad naast het lampje
const kort = [...kring.filter((d) => K.plekVan(d) !== '6163'), K.legDeel('draad', [6, 1], [6, 3])];
assert.equal(per(kort).kortsluiting, true);
// LED: goed om brandt, verkeerd om niet; twee batterijen zonder weerstand: stuk; met weerstand: zwak
const ledGoed = ring([K.legDeel('led', [4, 1], [2, 1])]); // plus links (naar de plus van de batterij)
assert.equal(per(ledGoed).per['2141'].licht, 'fel');
const ledFout = ring([K.legDeel('led', [2, 1], [4, 1])]);
assert.equal(per(ledFout).per['2141'].licht, 'uit');
const twee = [K.legDeel('batterij', [0, 3], [0, 1]), K.legDeel('batterij', [0, 5], [0, 3]), K.legDeel('draad', [0, 1], [2, 1]), K.legDeel('led', [4, 1], [2, 1]), K.legDeel('draad', [4, 1], [6, 1]), K.legDeel('draad', [6, 1], [6, 5]), K.legDeel('draad', [0, 5], [5, 5]), K.legDeel('draad', [5, 5], [6, 5])];
assert.deepEqual(per(twee).ledTeVeel, ['2141']);
// motor: draairichting wisselt met de plus
const mot = ring([K.legDeel('motor', [2, 1], [4, 1], false)]);
const mot2 = ring([K.legDeel('motor', [2, 1], [4, 1], true)]);
assert.ok(per(mot).per['2141'].draait && per(mot2).per['2141'].draait && per(mot).per['2141'].draait !== per(mot2).per['2141'].draait);
// tekst heen en terug, en overlap wordt geweigerd
const t = K.bordTekst(serie);
assert.equal(K.bordTekst(K.leesBord(t, B, H)), t);
assert.equal(K.leesBord('d.0030,d.1050', B, H), null);
// doelen
assert.ok(K.doelGehaald({ soort: 'licht', wie: '6163', hoe: 'fel', bij: { knop: true } }, knop, B, H));
assert.ok(K.doelGehaald({ soort: 'licht', wie: '6163', hoe: 'uit', bij: { knop: false } }, knop, B, H));
assert.ok(!K.doelGehaald({ soort: 'veilig' }, kort, B, H));
assert.ok(K.doelGehaald({ soort: 'gelijk', bord: K.bordTekst(ring([sch])) }, ring([K.draaiDeel(sch)]), B, H));
// data heen en terug
assert.equal(K.bordTekst(K.leesKring(JSON.parse(JSON.stringify({ breed: B, hoog: H, delen: serie }))).delen), t);
// een losse verbinding (18-12-2026): tussen twee willekeurige punten, ook schuin, sluit hij de kring
{
  const met = [K.legDeel('batterij', [0, 3], [0, 1]), K.legDeel('lamp', [6, 1], [6, 3]), K.legDeel('kabel', [0, 1], [6, 1]), K.legDeel('kabel', [6, 3], [0, 3])];
  assert.equal(lampVan(per(met), '6163'), 'fel', 'kabel: gesloten kring');
  const schuin = K.legDeel('kabel', [5, 0], [1, 4]);
  assert.deepEqual([schuin.van, schuin.naar], [[1, 4], [5, 0]], 'kabel: linker punt eerst');
  assert.ok(K.pastDeel('kabel', [1, 4], [5, 0], B, H), 'kabel: schuin mag');
  assert.ok(!K.pastDeel('kabel', [2, 2], [2, 2], B, H), 'kabel: niet naar hetzelfde punt');
  const tekst = K.bordTekst([schuin]);
  assert.equal(K.leesBord(tekst, B, H).length, 1, 'kabel: als tekst terug te lezen');
  /* Hij ligt niet op de punten ertussen: een onderdeel eronder mag. */
  assert.ok(K.kanErbij({ breed: B, hoog: H, delen: [K.legDeel('kabel', [0, 0], [6, 0])] }, K.legDeel('lamp', [2, 0], [4, 0])), 'kabel: hangt erboven');
}
console.log('oplosser: goed');
await esbuild.build({ entryPoints: [path.join(hier, 'src/hulp.ts')], bundle: true, format: 'esm', outfile: path.join(tmp, 'hulp.mjs'), logLevel: 'warning' });
testHulp(K, await import(pathToFileURL(path.join(tmp, 'hulp.mjs')).href));

/* ---- 1b. de talen: elke taal heeft elke zin, en Nederlands blijft de standaard ---- */
await esbuild.build({ entryPoints: [path.join(hier, 'src/talen.ts')], bundle: true, format: 'esm', outfile: path.join(tmp, 'talen.mjs'), logLevel: 'warning' });
const TL = await import(pathToFileURL(path.join(tmp, 'talen.mjs')).href);
const TALEN = K.TALEN;
assert.deepEqual(TALEN, ['nl', 'en', 'de', 'fr', 'es']);
assert.equal(K.leesTaal('DE'), 'de');
assert.equal(K.leesTaal('pt'), 'nl');
assert.equal(K.leesTaal(undefined), 'nl');
assert.equal(TL.taalUitAdres('?taal=fr'), 'fr');
assert.equal(TL.taalUitAdres('?taal=xx'), 'nl');
assert.equal(TL.taalUitAdres(''), 'nl');
const plekjes = (t) => new Set([...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1].toLowerCase()));
const sleutels = Object.keys(TL.UI.nl);
for (const taal of TALEN) {
  const ui = TL.UI[taal];
  const mist = sleutels.filter((k) => typeof ui[k] !== 'string' || ui[k].trim() === '');
  assert.deepEqual(mist, [], `dekking ${taal}: ontbreekt ${mist.join(', ')}`);
  assert.deepEqual(Object.keys(ui).filter((k) => !sleutels.includes(k)), [], `dekking ${taal}: onbekende sleutels`);
  // Dezelfde {plekjes} als in het Nederlands; alleen de naam van het onderdeel mag een taal weglaten (de/fr/es bij "draai").
  for (const k of sleutels) {
    const [hier, nl] = [plekjes(ui[k]), plekjes(TL.UI.nl[k])];
    assert.ok([...hier].every((x) => nl.has(x)) && [...nl].every((x) => x === 'naam' || hier.has(x)), `plekjes ${taal}.${k}`);
  }
  const w = K.WOORDEN[taal];
  for (const soort of K.SOORTEN) assert.ok(w.naam[soort]?.[0] && w.naam[soort]?.[1], `naam ${taal}.${soort}`);
  for (const c of K.CATEGORIEEN) assert.ok(K.categorieNaam(c.id, taal), `categorie ${taal}.${c.id}`);
}
// Ontbreekt een zin, dan Engels, dan Nederlands.
assert.equal(TL.vertaal('de', 'bouwen'), 'Bauen');
assert.equal(TL.vertaal('nl', 'nog', { n: 3 }), 'nog 3');
// Alle zinnen van de kring in een taal: onderdeelnamen, categorieën, doelen, waarom niet, de kring in woorden.
const DOELEN = [];
for (const wie of ['lampen', 'leds', 'motoren', 'zoemers', '6163']) for (const hoe of ['aan', 'fel', 'zwak', 'uit']) DOELEN.push({ soort: 'licht', wie, hoe });
for (const bij of [{ knop: true }, { knop: false }, { magneet: true }, { magneet: false }, { vinger: true }, { vinger: false }, { licht: true }, { licht: false }, { knop: true, licht: false }]) DOELEN.push({ soort: 'licht', wie: '6163', hoe: 'fel', bij });
for (const richting of ['ja', 'nee', 'links', 'rechts']) DOELEN.push({ soort: 'draait', wie: 'motoren', richting, bij: { knop: true } });
DOELEN.push({ soort: 'zoemt', wie: 'zoemers', aan: true }, { soort: 'zoemt', wie: 'zoemers', aan: false }, { soort: 'veilig' }, { soort: 'gelijk', bord: '' });
for (const delen of K.SOORTEN) DOELEN.push({ soort: 'aantal', delen, min: 1, max: 1 }, { soort: 'aantal', delen, max: 2 }, { soort: 'aantal', delen, min: 3 });
const alleSoorten = K.SOORTEN.map((soort, i) => K.legDeel(soort, [0, i % 10], [2, i % 10]));
const kringZinnen = (taal) => {
  const z = [];
  for (const b of K.BAK_SOORTEN) z.push(K.bakNaam(b, false, taal), K.bakNaam(b, true, taal));
  for (const c of K.CATEGORIEEN) z.push(K.categorieNaam(c.id, taal));
  for (const d of DOELEN) z.push(K.doelTekst(d, { 6163: 'A' }, taal), K.doelTekst(d, undefined, taal));
  z.push(K.kringTekst(alleSoorten, taal), K.kringTekst([...alleSoorten, K.draaiDeel(K.legDeel('schakelaar', [3, 0], [5, 0]))], taal));
  const bezet = { breed: B, hoog: H, delen: [K.legDeel('lamp', [2, 1], [4, 1])] };
  for (const soort of K.SOORTEN) z.push(K.waaromNietErbij({ breed: B, hoog: H, delen: [K.legDeel(soort, [2, 1], [4, 1])] }, K.legDeel('draad', [2, 1], [4, 1]), taal));
  z.push(K.waaromNietErbij(bezet, K.legDeel('lamp', [7, 1], [9, 1]), taal));
  const o = (doelen, extra = {}) => ({ breed: B, hoog: H, begin: '', bak: {}, doelen, ...extra });
  z.push(K.waaromNiet(o([]), '', taal), K.waaromNiet(o([], { begin: 'l.2141', vast: ['2141'] }), K.bordTekst(kring), taal));
  z.push(K.waaromNiet(o([]), K.bordTekst(kort), taal), K.waaromNiet(o([]), K.bordTekst(twee), taal), K.waaromNiet(o([{ soort: 'licht', wie: '6163', hoe: 'uit' }]), K.bordTekst(kring), taal));
  for (const x of z) assert.ok(typeof x === 'string' && x && !/undefined|null|\{\w+\}/.test(x), `zin ${taal}: ${x}`);
  return z;
};
// Zonder taal precies het Nederlands van vroeger (de app kopieert kring.ts en de bestaande aanroepen blijven werken).
for (const d of DOELEN) assert.equal(K.doelTekst(d, { 6163: 'A' }), K.doelTekst(d, { 6163: 'A' }, 'nl'));
assert.equal(K.doelTekst({ soort: 'licht', wie: '6163', hoe: 'fel', bij: { knop: true } }, { 6163: 'A' }), 'lampje A brandt fel als de knop is ingedrukt');
assert.equal(K.kringTekst(ring([sch])), '1 batterijhouder, 4 verbindingsstukken, 1 schakelaar, 1 lampje, schakelaar open');
assert.equal(K.waaromNiet({ breed: B, hoog: H, begin: '', bak: {}, doelen: [] }, ''), 'Er ligt nog niets op het bord.');
assert.equal(K.bakNaam('draad3'), 'verbindingsstuk van 3');
// Woorden die alleen Nederlands zijn: wat in de Nederlandse zinnen staat en niet in die van de taal zelf.
const woordenVan = (zinnen) => new Set(zinnen.join(' ').toLowerCase().split(/[^a-zà-ÿœ]+/).filter((x) => x.length >= 4));
const NL_WOORDEN = woordenVan([...Object.values(TL.UI.nl), ...kringZinnen('nl')]);
const eigenWoorden = {};
const nlRest = {};
for (const taal of TALEN.slice(1)) {
  eigenWoorden[taal] = woordenVan([...Object.values(TL.UI[taal]), ...kringZinnen(taal)]);
  nlRest[taal] = new Set([...NL_WOORDEN].filter((x) => !eigenWoorden[taal].has(x)));
  // De zoeker moet echt Nederlands herkennen (anders slaagt de test zonder iets te zeggen).
  for (const x of ['lampje', 'schakelaar', 'kortsluiting', 'uitproberen', 'bouwplaat', 'batterijhouder', 'zoemer', 'brandt', 'onderdeel']) assert.ok(nlRest[taal].has(x), `zoeker ${taal} kent ${x}`);
  const fout = [...woordenVan(kringZinnen(taal))].filter((x) => nlRest[taal].has(x));
  assert.deepEqual(fout, [], `Nederlands in de kringzinnen (${taal})`);
}
console.log('talen: goed (dekking 100% in', TALEN.join(', ') + ')');

/* ---- 2. de editor in de browser ---- */
const req = (await import('node:module')).createRequire(import.meta.url);
const pup = req(process.env.PUPPETEER || '/Volumes/JWH/Developer/Webapps/sommie/node_modules/puppeteer-core');
const CHROME = process.env.CHROME || path.join(os.homedir(), '.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing');
const SHOTS = process.env.SHOTS || path.join(tmp, 'shots');
const wacht = (ms) => new Promise((ok) => setTimeout(ok, ms));
fs.mkdirSync(SHOTS, { recursive: true });

const pub = path.join(hier, 'public');
const editorServer = http.createServer((q, r) => {
  let p = new URL(q.url, 'http://x').pathname;
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(pub, path.normalize(p));
  if (!f.startsWith(pub) || !fs.existsSync(f)) return r.writeHead(404).end();
  r.setHeader('Content-Type', { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream');
  r.end(fs.readFileSync(f));
}).listen(8671);
const ouder = `<!doctype html><meta charset=utf-8><body style="margin:0"><iframe id=f src="http://127.0.0.1:8671/" style="width:100%;height:100vh;border:0"></iframe><script>
const f=document.getElementById('f');const O='http://127.0.0.1:8671';let n=0;const wacht={};window.gebeurd=[];
addEventListener('message',e=>{if(e.source!==f.contentWindow||e.origin!==O)return;const b=e.data;if(b.id&&wacht[b.id]){wacht[b.id](b);delete wacht[b.id];}else window.gebeurd.push(b);});
window.vraag=(soort,extra={})=>new Promise(ok=>{const id='t'+(++n);wacht[id]=ok;f.contentWindow.postMessage({...extra,leerbrug:1,editor:'stroom',soort,id},O);});
</script>`;
// ?taal=xx op de ouderpagina gaat mee naar het adres van de editor (zoals de app dat straks doet).
const ouderServer = http.createServer((q, r) => {
  const taal = new URL(q.url, 'http://x').searchParams.get('taal');
  r.writeHead(200, { 'Content-Type': 'text/html' }).end(taal ? ouder.replace('8671/"', `8671/?taal=${encodeURIComponent(taal)}"`) : ouder);
}).listen(8672);

const browser = await pup.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1100, height: 760 });
  await page.goto('http://localhost:8672/');
  let hallo;
  for (let i = 0; i < 40 && !hallo; i++) {
    hallo = await page.evaluate(() => Promise.race([window.vraag('hallo'), new Promise((ok) => setTimeout(() => ok(null), 250))]));
  }
  assert.equal(hallo?.editor, 'stroom');
  assert.ok(hallo.kan.includes('controleer'));
  const data = { breed: B, hoog: H, delen: ring([K.legDeel('schakelaar', [2, 1], [4, 1])]) };
  const geladen = await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, beperk: { bak: { lamp: 1, draad3: 2 }, vast: ['0103'] }, labels: { lamp: 'L', schakelaar: 'S' }, namen: { 6163: 'A' } }), data);
  assert.equal(geladen.soort, 'antwoord');
  const frame = page.frames().find((x) => x.url().startsWith('http://127.0.0.1:8671'));
  await page.screenshot({ path: path.join(SHOTS, '1-bouwen-bouwplaat.png') });
  // controleer: de schakelaar staat open, dus het lampje is uit; dat doel is niet gehaald
  const doel = [{ soort: 'licht', wie: '6163', hoe: 'fel' }, { soort: 'veilig' }];
  let c = await page.evaluate((doel) => window.vraag('controleer', { doelen: doel }), doel);
  assert.equal(c.ok, false);
  assert.equal(c.doelen[0].gehaald, false);
  // het kind tikt op de schakelaar en zet hem dicht
  await frame.click('.deel[data-plek="2141"]');
  await frame.evaluate(() => [...document.querySelectorAll('.deelbalk button')].find((b) => b.textContent === 'Zet dicht').click());
  await new Promise((ok) => setTimeout(ok, 500));
  const gebeurd = await page.evaluate(() => window.gebeurd);
  assert.ok(gebeurd.some((b) => b.soort === 'gewijzigd' && b.project.formaat === 'stroomkring'), 'gewijzigd');
  c = await page.evaluate((doel) => window.vraag('controleer', { doelen: doel }), doel);
  assert.equal(c.ok, true);
  // het kind legt er een lampje bij (parallel), met de bak
  await frame.click('[data-bak="lamp"]');
  await frame.click('.tik[data-punt="43"]');
  await frame.click('.tik[data-punt="41"]');
  const p = await page.evaluate(() => window.vraag('project'));
  assert.equal(p.project.data.delen.length, 8);
  assert.ok(p.tekst.includes('l.4143'));
  // bouwen, in het schema
  await frame.click('[data-weergave="schema"]');
  await page.screenshot({ path: path.join(SHOTS, '2-bouwen-schema.png') });
  await frame.click('[data-weergave="bouwplaat"]');
  // uitproberen (voeruit): de bak gaat dicht, de stroom vloeit
  const aan = await page.evaluate(() => window.vraag('voeruit'));
  assert.equal(aan.ok, true);
  assert.equal(await frame.$eval('.bak', (b) => b.hidden), true);
  assert.ok((await frame.$$('.lint-golf')).length > 0, 'de stroom vloeit');
  await wacht(300);
  await page.screenshot({ path: path.join(SHOTS, '3-uitproberen-bouwplaat.png') });
  await frame.click('[data-weergave="schema"]');
  await wacht(300);
  await page.screenshot({ path: path.join(SHOTS, '4-uitproberen-schema.png') });
  // in Uitproberen bedient een tik: de schakelaar gaat open, de stroom staat stil (droge sporen)
  await frame.click('.deel[data-plek="2141"]');
  assert.equal((await frame.$$('.lint-golf')).length, 0, 'schakelaar open: geen stroom');
  assert.ok((await frame.$$('.droog')).length > 0);
  await frame.click('.deel[data-plek="2141"]');
  // terug naar Bouwen: de stroom is uit, de schakelaar blijft dicht
  await frame.click('[data-stand="bouwen"]');
  assert.equal((await frame.$$('.stroom')).length, 0);
  assert.ok((await page.evaluate(() => window.vraag('project'))).tekst.includes('s12141'));
  await frame.click('[data-weergave="bouwplaat"]');
  // een drukknop in een parallelle kring: vasthouden en loslaten
  const knopData = { breed: B, hoog: H, delen: [...ring([K.legDeel('knop', [2, 1], [4, 1])]), K.legDeel('lamp', [4, 1], [4, 3])] };
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, stand: 'uitproberen', namen: { 6163: 'A' } }), knopData);
  assert.equal((await frame.$$('.lint-golf')).length, 0, 'knop los: geen stroom');
  const verslagTekst = await frame.$eval('.verslag', (v) => v.textContent);
  assert.ok(verslagTekst.includes('Lampje A') && verslagTekst.includes('Lampje B'), 'namen: ' + verslagTekst);
  const vak = await (await frame.$('.deel[data-plek="2141"]')).boundingBox();
  const [kx, ky] = [vak.x + vak.width / 2, vak.y + vak.height / 2];
  // een korte opname: los, indrukken, vasthouden, loslaten
  const frames = path.join(tmp, 'frames');
  fs.mkdirSync(frames, { recursive: true });
  let n = 0;
  const neem = async (keer) => {
    for (let i = 0; i < keer; i++) {
      await page.screenshot({ path: path.join(frames, `f${String(n++).padStart(3, '0')}.png`), clip: { x: 0, y: 0, width: 1100, height: 600 } });
      await wacht(50);
    }
  };
  await neem(8);
  await page.mouse.move(kx, ky);
  await page.mouse.down();
  assert.ok((await frame.$$('.lint-golf')).length > 0, 'knop in: meteen stroom');
  await neem(4);
  await page.screenshot({ path: path.join(SHOTS, '5-knop-ingedrukt-bouwplaat.png') });
  await neem(14);
  await page.mouse.up();
  assert.equal((await frame.$$('.lint-golf')).length, 0, 'knop los: meteen stil');
  await neem(10);
  try {
    const { execFileSync } = await import('node:child_process');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '10', '-i', path.join(frames, 'f%03d.png'), '-vf', 'scale=760:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse', path.join(SHOTS, 'drukknop-parallel.gif')]);
  } catch (e) {
    console.log('geen gif (ffmpeg):', e.message);
  }
  // ingedrukt in het schema, met het toetsenbord (spatie vasthouden)
  await frame.click('[data-weergave="schema"]');
  const toets = (soort) => frame.evaluate((soort) => document.querySelector('.deel[data-plek="2141"]').dispatchEvent(new KeyboardEvent(soort, { key: ' ', bubbles: true })), soort);
  await toets('keydown');
  assert.ok((await frame.$$('.lint-golf')).length > 0);
  await wacht(200);
  await page.screenshot({ path: path.join(SHOTS, '6-knop-ingedrukt-schema.png') });
  await toets('keyup');
  assert.equal((await frame.$$('.lint-golf')).length, 0);
  await frame.click('[data-weergave="bouwplaat"]');
  // kortsluiting: een breed lint over de korte weg, het lampje blijft droog
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data } }), { breed: B, hoog: H, delen: kort });
  const k2 = await page.evaluate(() => window.vraag('voeruit'));
  assert.equal(k2.kortsluiting, true);
  await wacht(200);
  await page.screenshot({ path: path.join(SHOTS, '7-kortsluiting.png') });
  // een LED die verkeerd om ligt: een dam
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, stand: 'uitproberen' }), { breed: B, hoog: H, delen: ledFout });
  assert.equal((await frame.$$('.dam')).length, 1, 'een dam bij de LED');
  await page.screenshot({ path: path.join(SHOTS, '8-led-dam.png') });
  // alleen uitproberen: geen knop Bouwen, en stop blijft bij uitproberen
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, beperk: { bouwen: false } }), { breed: B, hoog: H, delen: kring });
  assert.equal(await frame.$eval('[data-stand="bouwen"]', (b) => b.hidden), true);
  await page.evaluate(() => window.vraag('stop'));
  assert.ok((await frame.$$('.stroom')).length > 0);
  // motor en zoemer op een telefoon: de propeller draait
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  const motData = { breed: 7, hoog: 5, delen: ring([K.legDeel('motor', [2, 1], [4, 1])]).map((d) => (K.plekVan(d) === '6163' ? K.legDeel('zoemer', [6, 1], [6, 3]) : d)) };
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, stand: 'uitproberen' }), motData);
  assert.equal((await frame.$$('.propeller.rechts, .propeller.links')).length, 1, 'de motor draait');
  await wacht(200);
  await page.screenshot({ path: path.join(SHOTS, '9-telefoon-motor.png') });
  await page.setViewport({ width: 1100, height: 760 });
  // het schema toont elk soort onderdeel met een eigen symbool, ook als de stroom eroverheen loopt
  const dicht = (d) => (d.soort === 'schakelaar' ? { ...d, stand: '1' } : d);
  const symboolVan = async (soort, stand) => {
    const d = K.legDeel(soort, [2, 1], [4, 1]);
    const data = { breed: B, hoog: H, delen: ring([stand === '1' ? dicht(d) : d]) };
    await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, stand: 'uitproberen', weergave: 'schema' }), data);
    return frame.$eval('.deel[data-plek="2141"]', (g) => {
      const sym = g.querySelector('g[transform]');
      return { vormen: sym ? sym.querySelectorAll('line, circle, rect:not(.sym-achter), path').length : 0, achter: !!g.querySelector('.sym-achter'), html: sym?.innerHTML ?? '' };
    });
  };
  const draadSym = await symboolVan('draad');
  /* Een losse verbinding is in het schema een lijn, net als een verbindingsstuk. */
  for (const soort of K.SOORTEN.filter((x) => x !== 'draad' && x !== 'kabel')) {
    const sym = await symboolVan(soort);
    assert.ok(sym.vormen >= 3 && sym.achter, `schema: ${soort} heeft een symbool (${sym.vormen} vormen)`);
    assert.notEqual(sym.html, draadSym.html, `schema: ${soort} is geen draad`);
    const volgorde = await frame.evaluate(() => { const st = document.querySelector('.stroom'); const deel = document.querySelector('.deel[data-plek="2141"]'); return st ? Boolean(st.compareDocumentPosition(deel) & Node.DOCUMENT_POSITION_FOLLOWING) : true; });
    assert.ok(volgorde, `schema: de stroom loopt onder ${soort} door`);
  }
  const open = await symboolVan('schakelaar', '0');
  const toe = await symboolVan('schakelaar', '1');
  assert.notEqual(open.html, toe.html, 'schema: open en dicht zie je');
  // dicht: de hendel ligt op het tweede contact; open: hij staat er duidelijk van af
  const hendel = async (stand) => {
    await symboolVan('schakelaar', stand);
    return frame.$eval('.deel[data-plek="2141"] g[transform]', (g) => {
      const c = [...g.querySelectorAll('circle')].map((x) => ({ x: +x.getAttribute('cx'), y: +x.getAttribute('cy'), r: +x.getAttribute('r') })).sort((a, b) => b.x - a.x)[0];
      const l = [...g.querySelectorAll('line')].find((x) => +x.getAttribute('x1') === 0.66 && +x.getAttribute('y1') === 0);
      return Math.hypot(+l.getAttribute('x2') - c.x, +l.getAttribute('y2') - c.y) - c.r;
    });
  };
  assert.ok(Math.abs(await hendel('1')) <= 0.02, 'dichte schakelaar: hendel op het contact');
  assert.ok((await hendel('0')) >= 0.2, 'open schakelaar: hendel van het contact af');
  // splitsen: in een parallelle kring is het lint vóór de vertakking breder dan in elke tak
  const par = { breed: B, hoog: H, delen: [...ring([dicht(K.legDeel('schakelaar', [2, 1], [4, 1]))]), K.legDeel('lamp', [4, 1], [4, 3])] };
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, stand: 'uitproberen', weergave: 'schema', namen: { 6163: 'A', 4143: 'B' } }), par);
  const breedtes = await frame.$$eval('.lint-kern', (l) => l.map((x) => Number(x.getAttribute('stroke-width'))));
  assert.ok(Math.max(...breedtes) >= 1.6 * Math.min(...breedtes), 'splitsen: ' + breedtes.join(','));
  await wacht(300);
  await page.screenshot({ path: path.join(SHOTS, '10-parallel-schema.png') });
  await frame.click('[data-weergave="bouwplaat"]');
  await wacht(300);
  await page.screenshot({ path: path.join(SHOTS, '11-parallel-bouwplaat.png') });
  // waar twee blokjes één nop delen, schuift het ene niet over het andere: een klik-nopje zit ertussen
  assert.ok((await frame.$$('.klik')).length >= 4, 'klik-nopjes');
  // één label per onderdeel, en labels overlappen elkaar niet
  const merken = await frame.$$eval('.merk', (m) => m.map((x) => x.getBoundingClientRect()).map((r) => [r.left, r.top, r.right, r.bottom]));
  for (let i = 0; i < merken.length; i++) for (let j = i + 1; j < merken.length; j++) {
    const [a, b] = [merken[i], merken[j]];
    assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], 'labels overlappen');
  }
  // slepen en snappen, terugveren, draaien, spiegelen, ongedaan maken, toetsenbord
  const ifr = await (await page.$('iframe')).boundingBox();
  const naarScherm = (k, r) => frame.evaluate(([k, r]) => {
    const p = new DOMPoint(56 + k * 64, 56 + r * 64).matrixTransform(document.querySelector('.bord').getScreenCTM());
    return [p.x, p.y];
  }, [k, r]).then(([x, y]) => [ifr.x + x, ifr.y + y]);
  const tekstNu = async () => (await page.evaluate(() => window.vraag('project'))).tekst;
  const gifBeelden = path.join(tmp, 'sleep');
  fs.mkdirSync(gifBeelden, { recursive: true });
  let gifN = 0;
  const gifBeeld = () => page.screenshot({ path: path.join(gifBeelden, `f${String(gifN++).padStart(3, '0')}.png`), clip: { x: 0, y: 0, width: 1100, height: 640 } });
  const sleepVeld = { breed: B, hoog: H, delen: [K.legDeel('lamp', [3, 1], [5, 1]), K.legDeel('weerstand', [3, 4], [5, 4])] };
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data } }), sleepVeld);
  const [lx, ly] = await naarScherm(4, 1);
  await page.mouse.move(lx, ly);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) {
    await page.mouse.move(lx - 18 * i, ly + 22 * i);
    await wacht(40);
    await gifBeeld();
  }
  assert.equal((await frame.$$('.spooklaag')).length, 1, 'spookbeeld tijdens slepen');
  assert.equal((await frame.$$('.spooklaag.mag-niet')).length, 0, 'hier mag het');
  await page.screenshot({ path: path.join(SHOTS, '15-slepen-spook.png') });
  await page.mouse.up();
  await wacht(100);
  await gifBeeld();
  // gesnapt op hele nopjes, op een andere plek
  const gesnapt = await tekstNu();
  const lp = gesnapt.match(/l\.(\d{4})/)[1];
  assert.notEqual(lp, '3151', 'verplaatst: ' + gesnapt);
  // terugveren: op de weerstand mag het niet
  const [mx, my] = await naarScherm((+lp[0] + +lp[2]) / 2, (+lp[1] + +lp[3]) / 2);
  await page.evaluate(() => 0);
  const [wx, wy] = await naarScherm(4, 4);
  // de lamp ligt liggend; op het midden van de weerstand komt hij er precies overheen
  await page.mouse.move(mx, my);
  await page.mouse.down();
  await page.mouse.move(mx + 20, my + 10, { steps: 3 });
  await page.mouse.move(wx, wy, { steps: 6 });
  await wacht(80);
  assert.equal((await frame.$$('.spooklaag.mag-niet')).length, 1, 'rood spookbeeld');
  await page.screenshot({ path: path.join(SHOTS, '17-terugveren-rood.png') });
  await page.mouse.up();
  await wacht(400);
  assert.equal(await tekstNu(), gesnapt, 'teruggeveerd');
  // tik kiest het onderdeel: de werkbalk staat erbij
  await frame.click(`.deel[data-plek="${lp}"]`);
  await wacht(100);
  assert.equal(await frame.$eval('.deelbalk', (b) => b.hidden), false);
  const balkLabels = await frame.$$eval('.deelbalk button', (b) => b.map((x) => x.getAttribute('aria-label')));
  assert.ok(balkLabels.every(Boolean) && balkLabels.length >= 3, 'werkbalk met labels');
  await page.screenshot({ path: path.join(SHOTS, '16-werkbalk.png') });
  await gifBeeld();
  // draaien: een kwartslag, en het snapt
  await frame.click('.deelbalk [data-qa="draai"]');
  await wacht(100);
  await gifBeeld();
  const gedraaid = await tekstNu();
  const lampPlek = gedraaid.match(/l\.(\d{4})/)[1];
  assert.notEqual(lampPlek, lp, 'gedraaid: ' + gedraaid);
  assert.equal(lampPlek[0], lampPlek[2], 'staat rechtop');
  assert.ok((await frame.$eval('.alleen-voorlezen', (x) => x.textContent)).includes('gedraaid'), 'voorgelezen');
  for (let i = 0; i < 4; i++) await gifBeeld();
  // ongedaan maken en opnieuw
  await page.keyboard.down('Control');
  await page.keyboard.press('z');
  await page.keyboard.up('Control');
  await wacht(50);
  assert.equal(await tekstNu(), gesnapt, 'ongedaan');
  await page.keyboard.down('Control');
  await page.keyboard.down('Shift');
  await page.keyboard.press('z');
  await page.keyboard.up('Shift');
  await page.keyboard.up('Control');
  await wacht(50);
  assert.equal(await tekstNu(), gedraaid, 'opnieuw');
  // toetsenbord: focus, pijltje, R, Delete, Ctrl+Z
  await frame.$eval(`.deel[data-plek="${lampPlek}"]`, (g) => g.focus());
  await page.keyboard.press('ArrowLeft');
  await wacht(50);
  const verschoven = `${+lampPlek[0] - 1}${lampPlek[1]}${+lampPlek[2] - 1}${lampPlek[3]}`;
  assert.ok((await tekstNu()).includes('l.' + verschoven), 'pijltje: ' + (await tekstNu()));
  assert.equal(await frame.evaluate(() => document.activeElement?.getAttribute('data-plek')), verschoven, 'focus blijft');
  await page.keyboard.press('r');
  await wacht(50);
  assert.ok(!(await tekstNu()).includes('l.' + verschoven), 'R draait');
  await page.keyboard.press('Delete');
  await wacht(50);
  assert.ok(!(await tekstNu()).includes('l.'), 'Delete');
  await page.keyboard.down('Control');
  await page.keyboard.press('z');
  await page.keyboard.up('Control');
  assert.ok((await tekstNu()).includes('l.'), 'terug na Delete');
  // spiegelen van een LED: de solver ziet het
  const ledKring = { breed: B, hoog: H, delen: ring([K.legDeel('weerstand', [2, 1], [4, 1])]).map((d) => (K.plekVan(d) === '6163' ? K.legDeel('led', [6, 1], [6, 3], false) : d)) };
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data } }), ledKring);
  const ledVerslag = async () => {
    await page.evaluate(() => window.vraag('voeruit'));
    const t = await frame.$eval('.verslag', (v) => v.textContent);
    await page.evaluate(() => window.vraag('stop'));
    return t;
  };
  const voor = await ledVerslag();
  await frame.click('.deel[data-plek="6163"]');
  await frame.click('.deelbalk [data-qa="spiegel"]');
  const na2 = await ledVerslag();
  assert.notEqual(voor, na2, 'spiegelen verandert de LED');
  assert.ok((voor + na2).includes('houdt de stroom tegen'), 'een kant houdt de stroom tegen: ' + voor + ' / ' + na2);
  // kopie: de telling van de bak klopt
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, beperk: { bak: { lamp: 1 } } }), { breed: B, hoog: H, delen: [] });
  await frame.click('[data-bak="lamp"]');
  await frame.click('.tik[data-punt="11"]');
  if ((await frame.$$('.tik[data-punt="31"]')).length) await frame.click('.tik[data-punt="31"]');
  await frame.click('.deel');
  assert.equal((await frame.$$('.deelbalk [data-qa="kopie"]')).length, 0, 'geen kopie als de bak leeg is');
  // de gif: slepen, draaien, loslaten
  try {
    const { execFileSync } = await import('node:child_process');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '6', '-i', path.join(gifBeelden, 'f%03d.png'), '-vf', 'scale=760:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse', path.join(SHOTS, '18-slepen-draaien.gif')]);
  } catch (e) {
    console.log('geen gif (ffmpeg):', e.message);
  }
  // de bak als blokkenpalet: elk onderdeel in precies één categorie
  for (const b of K.BAK_SOORTEN) assert.equal(K.CATEGORIEEN.filter((c) => c.soorten.includes(b)).length, 1, `categorie van ${b}`);
  assert.equal(K.CATEGORIEEN.flatMap((c) => c.soorten).length, K.BAK_SOORTEN.length, 'geen onderdelen buiten de bak');
  const leeg = { breed: B, hoog: H, delen: [] };
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data } }), leeg);
  assert.deepEqual(await frame.$$eval('.cat', (c) => c.map((x) => x.dataset.cat)), K.CATEGORIEEN.map((c) => c.id), 'alle categorieën');
  await wacht(200);
  await page.screenshot({ path: path.join(SHOTS, '12-bak-desktop.png') });
  // een tik op een categorie scrollt de lijst naar het kopje, en die categorie licht op
  await frame.click('.cat[data-cat="licht"]');
  await wacht(500);
  assert.equal(await frame.$eval('.cat.actief', (x) => x.dataset.cat), 'licht', 'scrollen naar Licht');
  await page.screenshot({ path: path.join(SHOTS, '13-bak-licht.png') });
  // slepen: een lampje uit de bak naar de plaat
  const kaart = await frame.$('[data-bak="lamp"]');
  const kb = await kaart.boundingBox();
  const punt = await frame.$eval('.punt', () => {
    const b = document.querySelector('.bord');
    const m = b.getScreenCTM();
    const p = new DOMPoint(56 + 64, 56 + 64).matrixTransform(m);
    return [p.x, p.y];
  });
  const iframe = await (await page.$('iframe')).boundingBox();
  await page.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2);
  await page.mouse.down();
  await page.mouse.move(kb.x + kb.width / 2 + 30, kb.y + kb.height / 2, { steps: 4 });
  await page.mouse.move(iframe.x + punt[0], iframe.y + punt[1], { steps: 8 });
  await page.mouse.up();
  const na = await page.evaluate(() => window.vraag('project'));
  assert.ok(na.project.data.delen.some((d) => d.soort === 'lamp'), 'slepen legt een lampje: ' + na.tekst);
  // beperk.categorieen: alleen deze categorieën in de bak; een lege valt weg
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, beperk: { categorieen: ['stroom', 'verbinden', 'licht'], bak: { batterij: 1, draad3: 2, lamp: 1, knop: 1 } } }), leeg);
  assert.deepEqual(await frame.$$eval('.cat', (c) => c.map((x) => x.dataset.cat)), ['stroom', 'verbinden', 'licht'], 'beperk.categorieen');
  assert.equal((await frame.$$('[data-bak="knop"]')).length, 0);
  assert.ok((await frame.$eval('[data-bak="lamp"]', (x) => x.textContent)).includes('nog 1'));
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.evaluate((data) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data } }), leeg);
  await wacht(300);
  await page.screenshot({ path: path.join(SHOTS, '14-bak-telefoon.png') });
  await page.setViewport({ width: 1100, height: 760 });
  // een verkeerd project geeft een nette fout
  const fout = await page.evaluate(() => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data: { breed: 4, hoog: 4, delen: [{ soort: 'lamp', van: [0, 0], naar: [3, 0] }] } } }));
  assert.equal(fout.soort, 'fout');
  await testVrij(page, SHOTS);
  // In elke andere taal: geen Nederlandse tekst in de editor (knoppen, categorieën, meldingen, verslag, doelzinnen).
  const laadIn = (fr, data, extra = {}) => page.evaluate(([data, extra]) => window.vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, ...extra }), [data, extra]);
  const alleTekst = (fr) => fr.evaluate(() => {
    const z = [document.title, document.body.innerText];
    for (const e of document.querySelectorAll('[aria-label], [title]')) z.push(e.getAttribute('aria-label') || '', e.getAttribute('title') || '');
    for (const e of document.querySelectorAll('.alleen-voorlezen, svg text')) z.push(e.textContent);
    return z.join('\n');
  });
  const wereldData = { breed: 10, hoog: 7, delen: [
    K.legDeel('batterij', [0, 3], [0, 1]), K.legDeel('draad', [0, 1], [2, 1]), K.legDeel('knop', [2, 1], [4, 1]), K.legDeel('magneet', [4, 1], [6, 1]),
    K.legDeel('aanraak', [6, 1], [8, 1]), K.legDeel('draad', [8, 1], [9, 1]), K.legDeel('sensor', [9, 1], [9, 3]), K.legDeel('draad', [0, 3], [2, 3]),
    K.legDeel('motor', [2, 3], [4, 3]), K.legDeel('zoemer', [4, 3], [6, 3]), K.legDeel('led', [6, 3], [8, 3]), K.legDeel('lamp', [7, 3], [9, 3], true),
  ].filter((d) => K.plekVan(d) !== '7393') };
  for (const taal of TALEN.slice(1)) {
    await page.setViewport({ width: 1100, height: 760 });
    await page.goto(`http://localhost:8672/?taal=${taal}`);
    let h;
    for (let i = 0; i < 40 && !h; i++) h = await page.evaluate(() => Promise.race([window.vraag('hallo'), new Promise((ok) => setTimeout(() => ok(null), 250))]));
    assert.equal(h?.taal, taal, 'hallo geeft de taal');
    const fr = page.frames().find((x) => x.url().startsWith('http://127.0.0.1:8671'));
    assert.equal(await fr.evaluate(() => document.documentElement.lang), taal, 'html lang');
    const stukken = [];
    // Bouwen: de bak met alle categorieën, een gekozen onderdeel met zijn werkbalk, een kaartje uit de bak.
    await laadIn(fr, { breed: B, hoog: H, delen: ring([K.legDeel('schakelaar', [2, 1], [4, 1])]) }, { namen: { 6163: 'A' }, beperk: { vast: ['0103'] } });
    stukken.push(await alleTekst(fr));
    assert.ok((await fr.$eval('[data-stand="bouwen"]', (b) => b.textContent)) === TL.vertaal(taal, 'bouwen'), 'knop Bouwen vertaald');
    // Eerst een tik naast het bord: in een vers geladen iframe gaat de eerste muisklik van puppeteer verloren.
    await fr.click('.melding');
    await fr.click('.deel[data-plek="2141"]');
    await wacht(100);
    stukken.push(await alleTekst(fr));
    await fr.click('.deelbalk [data-qa="schakel"]');
    await fr.click('.deel[data-plek="0103"]');
    await wacht(100);
    stukken.push(await alleTekst(fr));
    await fr.click('.deel[data-plek="6163"]');
    await fr.click('.deelbalk [data-qa="draai"]');
    await wacht(100);
    stukken.push(await alleTekst(fr));
    await fr.click('[data-bak="lamp"]');
    stukken.push(await alleTekst(fr));
    await fr.click('.tik[data-punt="21"]');
    stukken.push(await alleTekst(fr));
    await fr.click('[data-bak="lamp"]');
    await laadIn(fr, { breed: B, hoog: H, delen: [] }, { beperk: { bak: { lamp: 1, draad3: 2 } } });
    stukken.push(await alleTekst(fr));
    // Uitproberen: de wereld (knop, magneet, vinger, licht), het verslag, en de schema-weergave.
    await laadIn(fr, wereldData, { stand: 'uitproberen' });
    stukken.push(await alleTekst(fr));
    // Elke wereldknop één keer (de balk wordt na elke klik opnieuw getekend), dan staat de andere tekst erop.
    const nWereld = (await fr.$$('.balk.wereld button')).length;
    assert.equal(nWereld, 4, 'vier wereldknoppen');
    for (let i = 0; i < nWereld; i++) await fr.evaluate((i) => document.querySelectorAll('.balk.wereld button')[i].click(), i);
    await fr.click('[data-weergave="schema"]');
    stukken.push(await alleTekst(fr));
    await fr.click('[data-weergave="bouwplaat"]');
    const stroomKnop = await fr.$('[data-qa="stroom"]');
    await stroomKnop.click();
    stukken.push(await alleTekst(fr));
    await laadIn(fr, { breed: B, hoog: H, delen: kort }, { stand: 'uitproberen' });
    const kortTekst = await alleTekst(fr);
    assert.ok(kortTekst.includes(TL.vertaal(taal, 'kortsluiting')), 'kortsluiting-melding vertaald');
    stukken.push(kortTekst);
    await laadIn(fr, { breed: B, hoog: H, delen: twee }, { stand: 'uitproberen' });
    stukken.push(await alleTekst(fr));
    await laadIn(fr, { breed: B, hoog: H, delen: ledFout }, { stand: 'uitproberen' });
    stukken.push(await alleTekst(fr));
    const uit = page.evaluate(() => window.gebeurd.filter((b) => b.soort === 'uitgevoerd').map((b) => b.fout?.tekst || '').join('\n'));
    stukken.push(await uit);
    // De doelzinnen van controleer.
    const cc = await page.evaluate((doelen) => window.vraag('controleer', { doelen }), DOELEN.slice(0, 40));
    stukken.push(cc.doelen.map((d) => d.tekst).join('\n'));
    const tekst = stukken.join('\n');
    const nlHier = [...woordenVan([tekst])].filter((x) => nlRest[taal].has(x));
    assert.deepEqual(nlHier, [], `Nederlandse woorden in de editor (${taal})`);
    await page.screenshot({ path: path.join(SHOTS, `20-taal-${taal}.png`) });
  }
  console.log('talen in de editor: goed (geen Nederlands in', TALEN.slice(1).join(', ') + ')');
  console.log('editor: goed; screenshots in', SHOTS);
} finally {
  await browser.close();
  editorServer.close();
  ouderServer.close();
}
