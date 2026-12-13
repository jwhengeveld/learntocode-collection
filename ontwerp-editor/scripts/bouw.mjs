// Bouwt 3D-ontwerpen in public/ (served op /ontwerp/): DabbleCAD (Apache-2.0) op een vaste commit, met de kinderlaag.
//
//   node scripts/bouw.mjs
//
// 1. De bron op de vaste commit (package.json › dabblecad) in bron/DabbleCAD (niet in git), en alleen de pakketten
//    van de webversie (Electron, Capacitor en het AI-model zijn voor de desktop- en Android-app).
// 2. Vite bouwt src/renderer met een plug-in die:
//    - het AI-dieptemodel weglaat (onnxruntime, 15 MB): core/depthai.js wordt een lege module;
//    - een paar vaste naden legt (NADEN hieronder): elke naad moet precies één keer passen, anders stopt de build,
//      zodat een nieuwe DabbleCAD-versie nooit stil iets anders doet;
//    - de teksten die een kind ziet meertalig maakt, letterlijk per tekst: `__T("English", ["nl", "de", "fr", "es"])`
//      (Nederlands in src/nl.mjs, Duits, Frans en Spaans in src/talen.mjs; kind.js kiest op de taal).
// 3. In public/index.html: de kinderlaag (kind.css, kind.js), de leerbrug (leerbrug.js, brug.js).
//
// Vijf talen (13-12-2026): nl, en, de, fr, es, in één bundel. Waar de teksten staan:
//   src/nl.mjs     DabbleCAD-teksten in het Nederlands (Engelse tekst als sleutel), NL_PATRONEN, NL_KERN
//   src/talen.mjs  dezelfde DabbleCAD-teksten in het Duits, Frans en Spaans ([de, fr, es] per Engelse tekst)
//   src/kind.js    onze eigen teksten (TEKST: Nederlands als sleutel, [en, de, fr, es]) en de printmeldingen
//   src/bron.html  de bronpagina, per taal een blok (bron.js laat het goede zien)
//
// Licht houden: alleen de 3D-werkplaats van DabbleCAD telt mee, de rest valt weg of is één keer gedownload en
// daarna uit de cache (assets/ heeft een hash in de naam: immutable).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NL, NL_PATRONEN, NL_KERN } from '../src/nl.mjs';
import { DE_FR_ES, GROEP_KOP } from '../src/talen.mjs';

const hier = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(hier, 'package.json'), 'utf8')).dabblecad;
const bron = path.resolve(process.env.DABBLECAD_BRON || path.join(hier, 'bron', 'DabbleCAD'));
const pub = path.join(hier, 'public');
const brug = path.resolve(hier, '..', 'universal-bridge', 'leerbrug.js');

function sh(cmd, args, cwd = bron) {
  console.log(`$ ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, { cwd, stdio: 'inherit' });
}

// 1. De bron.
if (!fs.existsSync(path.join(bron, '.git'))) {
  fs.mkdirSync(bron, { recursive: true });
  sh('git', ['init', '-q']);
  sh('git', ['remote', 'add', 'origin', pkg.repo]);
}
let head = '';
try {
  head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: bron, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
} catch {
  /* nog geen commit */
}
if (head !== pkg.commit) {
  sh('git', ['fetch', '-q', '--depth', '1', 'origin', pkg.commit]);
  sh('git', ['checkout', '-q', '--force', pkg.commit]);
}
// Alleen wat de webversie gebruikt, op de versies van de lock van DabbleCAD (geen Electron, Capacitor of het
// AI-model: dat scheelt gigabytes). In bron/deps, met een koppeling bron/DabbleCAD/node_modules → ../deps/node_modules.
const WEB = ['vite', 'three', 'manifold-3d', 'opentype.js', 'clipper-lib', 'three-bvh-csg', 'three-mesh-bvh', '@fontsource/roboto', 'qrcode-generator'];
const lock = JSON.parse(fs.readFileSync(path.join(bron, 'package-lock.json'), 'utf8'));
const deps = Object.fromEntries(WEB.map((n) => {
  const v = lock.packages['node_modules/' + n]?.version;
  if (!v) throw new Error('niet in de lock van DabbleCAD: ' + n);
  return [n, v];
}));
const depsMap = path.join(path.dirname(bron), 'deps');
const stempel = JSON.stringify(deps);
const stempelPad = path.join(depsMap, 'node_modules', '.ontwerp-deps');
if (!fs.existsSync(stempelPad) || fs.readFileSync(stempelPad, 'utf8') !== stempel) {
  fs.mkdirSync(depsMap, { recursive: true });
  fs.writeFileSync(path.join(depsMap, 'package.json'), JSON.stringify({ name: 'ontwerp-deps', private: true, dependencies: deps }, null, 2));
  sh('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock'], depsMap);
  fs.writeFileSync(stempelPad, stempel);
}
const nm = path.join(bron, 'node_modules');
let koppeling = false;
try { koppeling = fs.lstatSync(nm).isSymbolicLink(); } catch { /* er is nog niets */ }
if (!koppeling) {
  fs.rmSync(nm, { recursive: true, force: true });
  fs.symlinkSync(path.join('..', 'deps', 'node_modules'), nm);
}

/*
 * Meertalig (13-12-2026, eerst tweetalig sinds 9-12): elke vertaalde tekst wordt `__T("English",["nl","de","fr","es"])`;
 * kind.js zet `window.__T` vóór de app start en kiest op `window.OntwerpTaal` (nl, en, de, fr of es). Eén bundel voor
 * alle talen. Ontbreekt bij een Nederlandse tekst de Duitse, Franse of Spaanse, dan stopt de bouw.
 */
const misTaal = [...Object.keys(NL), ...Object.keys(NL_KERN)].filter((en) => !(DE_FR_ES[en] && DE_FR_ES[en].length === 3 && DE_FR_ES[en].every(Boolean)));
if (misTaal.length) throw new Error(`talen.mjs mist ${misTaal.length} vertaling(en):\n  ` + misTaal.join('\n  '));
/** De aanroep in de bundel: `__T("English",["nl","de","fr","es"])`. */
const meertalig = (en, nl) => {
  const t = DE_FR_ES[en];
  if (!t || t.length !== 3 || !t.every(Boolean)) throw new Error('talen.mjs mist: ' + en);
  return `__T(${JSON.stringify(en)},${JSON.stringify([nl, ...t])})`;
};
/** In een vervanging (NL_PATRONEN): elke `__T("English","Nederlands")` wordt meertalig. */
const meertaligIn = (s) => s.replace(/__T\(("(?:[^"\\]|\\.)*"),("(?:[^"\\]|\\.)*")\)/g, (heel, en, nl) => meertalig(JSON.parse(en), JSON.parse(nl)));
// 2. Vite met de kinderlaag.
const req = createRequire(path.join(bron, 'package.json'));
const vite = await import(pathToFileURL(req.resolve('vite')).href);
const versie = JSON.parse(fs.readFileSync(path.join(bron, 'package.json'), 'utf8')).version;

/** Vaste naden in de bron: [bestand (vanaf src/renderer), van, naar]. Elk `van` moet precies één keer voorkomen. */
const NADEN = [
  // De vormen die een kind ziet komen uit de kinderlaag (die kan ze ook per les beperken).
  ['ui/shapespanel.js', 'const all = [...CATALOG, ...this.creations];', 'const all = window.OntwerpKind ? window.OntwerpKind.vormen(CATALOG, this.category) : [...CATALOG, ...this.creations];'],
  ['ui/shapespanel.js', "let list = this.category === 'all' ? all : all.filter((e) => e.cat === this.category);", 'let list = window.OntwerpKind ? all : this.category === \'all\' ? all : all.filter((e) => e.cat === this.category);'],
  // De categorieën in het paneel komen ook uit de kinderlaag (Nederlands, zonder Your Creations).
  ['ui/shapespanel.js', "this.select = h('select', { class: 'select', title: 'Shape category' }, CATEGORIES.map(", "this.select = h('select', { class: 'select', title: 'Shape category' }, (window.OntwerpKind ? window.OntwerpKind.categorieen() : CATEGORIES).map("],
  // Het rechtermuismenu: alleen wat een kind gebruikt (kind.js › menu).
  ['ui/dom.js', 'export function popupMenu(items, at) {', 'export function popupMenu(items, at) {\n  if (window.OntwerpKind) items = window.OntwerpKind.menu(items);'],
  // De kop boven een groep in het vormpaneel ('Group' wordt elders Samenvoegen).
  // (in backticks, zodat de tekstvervanging hieronder hem niet nog eens vertaalt)
  ['ui/inspector.js', "this.host.append(this._section('params', 'Group', rows));", `this.host.append(this._section('params', __T(\`${GROEP_KOP[0]}\`, [${GROEP_KOP.slice(1).map((t) => '`' + t + '`').join(', ')}]), rows));`],
  // Het woord op het werkvlak past altijd op zijn plaatje (in het Spaans is "Plano de trabajo" langer dan "Workplane").
  ['view/viewport.js', "ctx.fillText('Workplane', 8, 70);", "ctx.fillText('Workplane', 8, 70, 624);"],
  // De ene tekst in core/ die een kind ziet (het tipje bij een maatvakje), via NL_KERN.
  ...Object.keys(NL_KERN).map((en) => ['core/expr.js', `'${en}'`, meertalig(en, NL_KERN[en])]),
  // Laat de kinderlaag weten dat de app er staat (en wanneer er iets verandert).
  ['main.js', "import * as printtools from './core/printtools.js';", "import * as printtools from './core/printtools.js';\nimport * as printcheck from './core/printcheck.js';"],
  ['main.js', 'window.dabble = app;', 'window.dabble = app;\nif (window.OntwerpKind) window.OntwerpKind.app(app, { printcheck, io, doc, shapes, platform, geometry, THREE });'],
  ['app.js', '  _markDirty() {\n    this.dirty = true;', '  _markDirty() {\n    this.dirty = true;\n    if (window.OntwerpKind) window.OntwerpKind.gewijzigd();'],
  // Het vormpaneel: alleen de instellingen die een kind snapt (kind.js › params), zonder randen en exacte plek.
  ['ui/inspector.js', 'const defs = KINDS[first.kind].params;', 'const defs = window.OntwerpKind ? window.OntwerpKind.params(first.kind, KINDS[first.kind].params) : KINDS[first.kind].params;'],
  ['ui/inspector.js', '    this.host.append(this._edgesSection(nodes));\n    this.host.append(this._transformSection());', '    if (!window.OntwerpKind || window.OntwerpKind.gevorderd()) {\n      this.host.append(this._edgesSection(nodes));\n      this.host.append(this._transformSection());\n    }'],
  // Kleuren (13-12-2026): het palet bij "Vast" is dat van de klas (de filamenten van de leerkracht, kind.js › kleuren),
  // met namen en zonder eigen kleur of doorzichtig; een nieuwe vorm krijgt een kleur uit dat palet; Samenvoegen houdt
  // per deel zijn kleur (multicolor, zoals DabbleCAD bij een bundel doet); het printbestand (kind.js › maak3MF) heeft de
  // zip van io.js nodig.
  ['ui/inspector.js', "    for (const c of PALETTE) {\n      const cell = h('button', { class: 'color-cell', type: 'button', style: { background: c }, title: c });\n      cell.addEventListener('click', () => { ed.setColor(c); close(); });\n      grid.append(cell);\n    }", "    const kindKleuren = window.OntwerpKind ? window.OntwerpKind.kleuren() : null;\n    for (const k of kindKleuren || PALETTE.map((c) => ({ kleur: c, naam: c }))) {\n      const c = k.kleur;\n      const cell = h('button', { class: 'color-cell' + (kindKleuren ? ' kind-kleur' : '') + (kindKleuren && nodes.every((n) => String(n.color || '').toLowerCase() === c.toLowerCase()) ? ' picked' : ''), type: 'button', style: { background: c }, title: k.naam, 'aria-label': k.naam });\n      cell.addEventListener('click', () => { ed.setColor(c); close(); });\n      if (kindKleuren) cell.append(h('span', { class: 'kind-kleurnaam' }, k.naam));\n      grid.append(cell);\n    }"],
  ['ui/inspector.js', "    pop.append(grid, h('div', { class: 'color-custom' }, custom, h('span', {}, 'Custom colour')), h('label', { class: 'check' }, transparent, 'Transparent (T)'));", "    if (kindKleuren) { pop.classList.add('kind-kleurpalet'); pop.append(h('div', { class: 'kind-kleurkop' }, window.OntwerpKind.kleurKop()), grid); }\n    else pop.append(grid, h('div', { class: 'color-custom' }, custom, h('span', {}, 'Custom colour')), h('label', { class: 'check' }, transparent, 'Transparent (T)'));"],
  ['core/shapes.js', 'export function nodeFromCatalog(entry) {', "export function nodeFromCatalog(entry) {\n  const n = nodeFromCatalogDabble(entry);\n  return typeof window !== 'undefined' && window.OntwerpKind && window.OntwerpKind.kleurNieuw ? window.OntwerpKind.kleurNieuw(n) : n;\n}\nfunction nodeFromCatalogDabble(entry) {"],
  ['core/doc.js', "    multicolor: mode === 'bundle', hole:", "    multicolor: mode === 'bundle' || (typeof window !== 'undefined' && !!window.OntwerpKind), hole:"],
  ['core/io.js', "import { zipSync, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';", "import { zipSync, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';\nexport { zipSync as kindZip, strToU8 as kindTekst };"],
  // Namen van vormen (paneel, statusbalk) en van een nieuw ontwerp in het Nederlands.
  ['core/shapes.js', 'export function kindName(node) {', 'export function kindName(node) {\n  if (typeof window !== \'undefined\' && window.OntwerpKind) { const k = window.OntwerpKind.soortNaam(node); if (k) return k; }'],
  ['core/doc.js', 'export function randomName() {', 'export function randomName() {\n  if (typeof window !== \'undefined\' && window.OntwerpKind) return window.OntwerpKind.ontwerpNaam();'],
];
const DIEPTE_LEEG = `export const available = () => false;
export const status = async () => ({ known: false });
export const remove = async () => false;
export const cancelDownload = () => null;
export async function download() { throw new Error('Niet in deze versie'); }
export function prepare() { return null; }
export function normalise(v) { return v; }
export function resample(src) { return src; }
export async function estimateDepth() { throw new Error('Niet in deze versie'); }
export const _test = { hooks: {} };
`;

const renderer = path.join(bron, 'src', 'renderer');
const nadenGebruikt = new Set();
const nlGebruikt = new Set();
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const kindlaag = {
  name: 'ontwerp-kindlaag',
  enforce: 'pre',
  load(id) {
    if (id.replace(/\\/g, '/').endsWith('/src/renderer/core/depthai.js')) return DIEPTE_LEEG;
    return null;
  },
  transform(code, id) {
    const f = id.replace(/\\/g, '/');
    if (!f.startsWith(renderer.replace(/\\/g, '/') + '/') || !f.endsWith('.js')) return null;
    const rel = f.slice(renderer.length + 1);
    let uit = code;
    // In core/, laser/ en cnc/ staan ook waarden ('left', 'Group' als XML-naam): daar geen vertaling. Die delen ziet
    // een kind niet; de namen van vormen komen via de naad in kindName.
    const teksten = !/^(core|laser|cnc)\//.test(rel);
    NADEN.forEach(([bestand, van, naar], i) => {
      if (bestand !== rel) return;
      const n = uit.split(van).length - 1;
      if (n !== 1) throw new Error(`naad ${i} (${bestand}) past ${n} keer, verwacht 1: ${van.slice(0, 60)}`);
      uit = uit.replace(van, () => naar);
      nadenGebruikt.add(i);
    });
    // Teksten: alleen hele tekenreeksen tussen '…' of "…", zodat code met dezelfde woorden niet verandert.
    if (teksten) {
      /* Eén doorgang over alle tekenreeksen tussen '…' of "…": een vertaalde wordt `__T("English",["nl","de","fr","es"])`. */
      uit = uit.replace(/(['"])((?:\\.|(?!\1)[^\\\n])*)\1/g, (heel, q, inhoud) => {
        const en = q === "'" ? inhoud.replace(/\\'/g, "'") : inhoud.replace(/\\"/g, '"');
        if (!Object.prototype.hasOwnProperty.call(NL, en)) return heel;
        nlGebruikt.add(en);
        return meertalig(en, NL[en]);
      });
    }
    // Teksten met een stukje code erin (`Step ${n} of ${m}`): als patroon.
    for (const [re, naar] of teksten ? NL_PATRONEN : []) {
      const r = new RegExp(re, 'g');
      if (r.test(uit)) {
        const vervang = meertaligIn(naar);
        uit = uit.replace(new RegExp(re, 'g'), () => vervang);
        nlGebruikt.add(re);
      }
    }
    return uit === code ? null : { code: uit, map: null };
  },
};

fs.rmSync(pub, { recursive: true, force: true });
await vite.build({
  configFile: false,
  logLevel: 'warn',
  root: renderer,
  base: './',
  define: { __APP_VERSION__: JSON.stringify(versie) },
  plugins: [kindlaag],
  build: { outDir: pub, emptyOutDir: true, target: 'chrome110', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0, reportCompressedSize: false },
});

const misNaad = NADEN.map((n, i) => (nadenGebruikt.has(i) ? null : `${i} (${n[0]})`)).filter(Boolean);
if (misNaad.length) throw new Error('naden niet gebruikt: ' + misNaad.join(', '));
const misNl = [...Object.keys(NL), ...NL_PATRONEN.map((p) => p[0])].filter((k) => !nlGebruikt.has(k));
const ongebruikt = Object.keys(DE_FR_ES).filter((en) => !NL[en] && !NL_KERN[en] && !NL_PATRONEN.some((p) => p[1].includes(JSON.stringify(en))));
if (ongebruikt.length) console.warn(`let op: ${ongebruikt.length} tekst(en) in talen.mjs zonder Nederlandse tegenhanger:\n  ` + ongebruikt.join('\n  '));
if (misNl.length) console.warn(`let op: ${misNl.length} vertaling(en) niet gevonden in de bron:\n  ` + misNl.join('\n  '));

// 3. De kinderlaag en de leerbrug erbij.
for (const f of ['kind.js', 'kind.css', 'brug.js', 'bron.html', 'bron.js']) fs.copyFileSync(path.join(hier, 'src', f), path.join(pub, f));
fs.copyFileSync(brug, path.join(pub, 'leerbrug.js'));
const idx = path.join(pub, 'index.html');
let html = fs.readFileSync(idx, 'utf8');
html = html
  .replace('<html lang="en" data-theme="dark">', '<html lang="nl" data-theme="light" data-merkbalk="boven">')
  .replace('<title>DabbleCAD</title>', '<title>3D-ontwerpen</title>\n    <link rel="stylesheet" href="./kind.css" />\n    <script src="./kind.js"></script>')
  .replace('<div class="boot-logo">DabbleCAD</div><div class="boot-sub">Loading…</div>', '<div class="boot-logo">3D-ontwerpen</div><div class="boot-sub">Even laden…</div>')
  .replace('</body>', '    <script src="./leerbrug.js" defer></script>\n    <script src="./brug.js" defer></script>\n  </body>');
for (const moet of ['kind.js', 'kind.css', 'brug.js', 'leerbrug.js', 'lang="nl"']) if (!html.includes(moet)) throw new Error('index.html: ' + moet + ' ontbreekt');
fs.writeFileSync(idx, html);
fs.copyFileSync(path.join(bron, 'LICENSE'), path.join(pub, 'LICENSE-DabbleCAD.txt'));
/* Het lettertype van de site voor de merkbalk (Outfit, SIL OFL), zodat de balk eruitziet als oefenen.app. */
fs.copyFileSync(path.join(hier, 'src', 'merkbalk-outfit.woff2'), path.join(pub, 'merkbalk-outfit.woff2'));
fs.copyFileSync(path.join(hier, 'src', 'Outfit-OFL.txt'), path.join(pub, 'Outfit-OFL.txt'));
/* De officiële logo's van de sites in Digitaal-paars, voor de merkbalk (universal-bridge/merk/). */
fs.cpSync(path.resolve(hier, '..', 'universal-bridge', 'merk'), path.join(pub, 'merk'), { recursive: true });
fs.copyFileSync(path.join(bron, 'NOTICE'), path.join(pub, 'NOTICE-DabbleCAD.txt'));
fs.copyFileSync(path.join(bron, 'THIRD_PARTY_NOTICES.md'), path.join(pub, 'THIRD_PARTY_NOTICES-DabbleCAD.txt'));

let totaal = 0;
for (const f of fs.readdirSync(pub, { recursive: true })) {
  const p = path.join(pub, f);
  if (fs.statSync(p).isFile()) totaal += fs.statSync(p).size;
}
console.log(`3D-ontwerpen in ${pub}: ${(totaal / 1e6).toFixed(1)} MB (DabbleCAD ${versie}, ${pkg.commit.slice(0, 7)})`);
