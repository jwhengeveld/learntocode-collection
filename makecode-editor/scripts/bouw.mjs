// Bouwt een eigen, statische MakeCode micro:bit in public/app/ (served op /makecode/app/), met de wrapper en de brug
// in public/. Reproduceerbaar: vaste commit van pxt-microbit (package.json › makecode), vaste pxt-core en
// pxt-common-packages via de package-lock van die commit, en de Nederlandse vertalingen uit locales/ (in git).
//
//   node scripts/bouw.mjs            alles (bron ophalen als hij er niet is, npm ci, pxt staticpkg, nabewerken)
//   node scripts/bouw.mjs --na       alleen nabewerken (de staticpkg staat er al)
//
// MAKECODE_BRON=<map> gebruikt een andere checkout van pxt-microbit (standaard bron/pxt-microbit, niet in git).
// MAKECODE_CLOUD=1 haalt de gecompileerde C++-kern uit de cache van makecode.com in plaats van Docker.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { pasDoelAan } from './doel.mjs';

const hier = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(hier, 'package.json'), 'utf8')).makecode;
const bron = path.resolve(process.env.MAKECODE_BRON || path.join(hier, 'bron', 'pxt-microbit'));
const pub = path.join(hier, 'public');
const app = path.join(pub, 'app');
const ROUTE = 'makecode/app'; // waar de editor op de site staat: programmeren.oefenen.app/makecode/app/
const alleenNa = process.argv.includes('--na');

function sh(cmd, args, cwd = bron) {
  console.log(`$ ${cmd} ${args.join(' ')}`);
  // Standaard compileert pxt de C++-kern zelf (Docker). MAKECODE_CLOUD=1: de kant-en-klare kern uit de cache van
  // makecode.com (alleen tijdens het bouwen; nodig als Docker de map niet kan zien, bv. Colima met de bron op een
  // externe schijf).
  const env = { ...process.env };
  if (process.env.MAKECODE_CLOUD === '1') delete env.PXT_FORCE_LOCAL; else env.PXT_FORCE_LOCAL = '1';
  execFileSync(cmd, args, { cwd, stdio: 'inherit', env });
}

if (!alleenNa) {
  // 1. De bron op de vaste commit, schoon.
  if (!fs.existsSync(path.join(bron, '.git'))) {
    fs.mkdirSync(bron, { recursive: true });
    sh('git', ['init', '-q']);
    sh('git', ['remote', 'add', 'origin', pkg.repo]);
  }
  // Een checkout zonder commit (afgebroken eerste ophaalbeurt) heeft nog geen HEAD.
  let head = '';
  try { head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: bron, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* nog niets opgehaald */ }
  if (head !== pkg.commit) {
    sh('git', ['fetch', '-q', '--depth', '1', 'origin', pkg.commit]);
    sh('git', ['checkout', '-q', pkg.commit]);
  }
  sh('git', ['checkout', '-q', '--', '.']);
  sh('git', ['clean', '-fdq']); // ook sim/public/locales van een vorige bouw; node_modules en built blijven (ignored)

  // 2. Afhankelijkheden precies volgens de package-lock van die commit.
  // pxt-microbit heeft (op deze commit) geen package-lock in git: dan de vaste versies uit zijn package.json nemen.
  const lockPad = path.join(bron, 'package-lock.json');
  const heeftLock = fs.existsSync(lockPad);
  const lock = heeftLock ? JSON.parse(fs.readFileSync(lockPad, 'utf8')) : null;
  const deps = JSON.parse(fs.readFileSync(path.join(bron, 'package.json'), 'utf8')).dependencies || {};
  for (const n of ['pxt-core', 'pxt-common-packages']) {
    const v = lock ? lock.packages[`node_modules/${n}`].version : deps[n];
    if (v !== pkg[n]) throw new Error(`${n} is ${v} in ${heeftLock ? 'de package-lock' : 'package.json'}, verwacht ${pkg[n]}`);
  }
  const geinstalleerd = (() => { try { return JSON.parse(fs.readFileSync(path.join(bron, 'node_modules/pxt-core/package.json'), 'utf8')).version; } catch { return null; } })();
  if (geinstalleerd !== pkg['pxt-core']) sh('npm', [heeftLock ? 'ci' : 'install', '--no-audit', '--no-fund']);

  // 3. pxtarget.json aanpassen (doel.mjs).
  const doelPad = path.join(bron, 'pxtarget.json');
  fs.writeFileSync(doelPad, JSON.stringify(pasDoelAan(JSON.parse(fs.readFileSync(doelPad, 'utf8'))), null, 4));

  // 4. Het statische pakket, met de vertalingen uit locales/ (niets van crowdin of makecode.com).
  fs.rmSync(path.join(bron, 'built', 'packaged'), { recursive: true, force: true });
  sh('npx', ['pxt', 'staticpkg', '--route', ROUTE, '--locs-src', path.join(hier, 'locales'), '--no-appcache']);
}

// 5. Nabewerken: alleen wat de editor gebruikt naar public/app/.
const pak = path.join(bron, 'built', 'packaged', ...ROUTE.split('/')); // staticpkg --route zet alles in die submap
if (!fs.existsSync(path.join(pak, 'index.html'))) throw new Error(`geen staticpkg in ${pak}`);

const WEG = new Set([
  // documentatie en andere apps uit pxt die wij niet tonen
  'docs', 'docfiles', 'docs.html', 'kiosk', 'kiosk.html', 'skillmap', 'skillmap.html', 'multiplayer', 'multiplayer.html',
  'teachertool', 'teachertool.html', 'tutorialtool', 'tutorialtool.html', 'authcode', 'authcode.html', 'oauth-redirect.html',
  'codeembed.html', 'embed.js', 'runnerembed.js', 'pxtembed.js', 'rendertest.html', 'runnertest.html', 'run.html',
  'multi.html', 'asseteditor.html', 'pxtasseteditor.js', 'extension.html', 'blockly.html', 'controller.html',
  'siminstructions.html', 'release.manifest', 'ai.2.min.js', 'qrcode', 'pdf-lib',
  'react-common-authcode.css', 'react-common-multiplayer.css', 'react-common-skillmap.css',
  'rtlreact-common-authcode.css', 'rtlreact-common-multiplayer.css', 'rtlreact-common-skillmap.css',
]);
fs.rmSync(pub, { recursive: true, force: true });
fs.mkdirSync(app, { recursive: true });
for (const f of fs.readdirSync(pak)) if (!WEG.has(f)) fs.cpSync(path.join(pak, f), path.join(app, f), { recursive: true });

// Inline scripts uit de html naar eigen bestanden, zodat de CSP zonder 'unsafe-inline' voor scripts kan.
const pref = '/' + ROUTE + '/';
function nabewerkHtml(naam) {
  const f = path.join(app, naam);
  let html = fs.readFileSync(f, 'utf8');
  // Crowdin (alleen bij ?translate=1), Usabilla, Application Insights: weg.
  html = html.replace(/<script type="text\/javascript">\s*if\(\/\[&\?\]translate=1\/[\s\S]*?<\/script>/, '');
  html = html.replace(/<!-- begin usabilla live embed code -->[\s\S]*?<!-- end usabilla live embed code -->/, '');
  html = html.replace(/(<!-- include apptrackingweb\.html -->[\s\S]*?<\/script>)\s*<script type="text\/javascript">[\s\S]*?<\/script>/, '$1');
  html = html.replace(/<!-- include apptracking\.html -->[\s\S]*?<!-- end include apptracking\.html -->/,
    `<script type="text/javascript" src="${pref}analytics-uit.js"></script>`);
  html = html.replace(/ manifest="[^"]*"/, '');
  // Eigen stijl: de terugknop van de controllermodus "App" (wij zijn de host; er is geen terug).
  html = html.replace('</head>', `<link rel="stylesheet" href="${pref}eigen.css">\n</head>`);
  html = html.replace(/<!-- include appmeta\.html -->[\s\S]*?<!-- end include appmeta\.html -->/,
    '<title>MakeCode micro:bit</title>\n<meta name="robots" content="noindex">');
  let n = 0;
  html = html.replace(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g, (_m, attr, code) => {
    if (!code.trim()) return '';
    const uit = `${path.basename(naam, '.html')}-${++n}.js`;
    fs.writeFileSync(path.join(app, uit), code);
    return `<script${attr} src="${pref}${uit}"></script>`;
  });
  fs.writeFileSync(f, html);
}
fs.writeFileSync(path.join(app, 'eigen.css'), '.nativeback { display: none !important; }\n');
fs.writeFileSync(path.join(app, 'analytics-uit.js'),
  '// Eigen bouw: geen telemetrie. pxt vraagt window.loadAppInsights; die bestaat hier niet, dus er gaat niets weg.\npxt.initAnalyticsAsync();\n');
for (const h of fs.readdirSync(app)) if (h.endsWith('.html')) nabewerkHtml(h);

// Een achtergrondplaatje van het micro:bit-thema dat niet in het pakket zit (wortel-pad, gaf een 404): weg.
for (const f of ['target.js', 'target.json', 'targetlight.js', 'targetlight.json']) {
  const p = path.join(app, f);
  let t = fs.readFileSync(p, 'utf8').split('/static/logo_texture.png').join('data:,');
  t = t.replace(/,\s*"docMenu":\s*\[\s*\]/g, ''); // zie doel.mjs: een lege docMenu wordt een "0" in de menubalk
  fs.writeFileSync(p, t);
}

// Controle: geen verwijzing naar een tracker of telemetrie-eindpunt meer in wat we serveren.
const VERBODEN = ['usabilla.com', 'dc.services.visualstudio.com', 'js.monitor.azure.com', 'cdn.crowdin.com'];
for (const f of fs.readdirSync(app).filter((f) => f.endsWith('.html'))) {
  const t = fs.readFileSync(path.join(app, f), 'utf8');
  for (const v of VERBODEN) if (t.includes(v)) throw new Error(`${f} noemt nog ${v}`);
}

// 6. De wrapper: index.html, brug.js, flitser.js (WebUSB via dapjs, MIT) en Leerbrug.
for (const f of ['index.html', 'wrapper.css', 'wrapper.js', 'brug.js', 'bron.html']) fs.copyFileSync(path.join(hier, 'src', f), path.join(pub, f));
fs.copyFileSync(path.join(hier, '..', 'universal-bridge', 'leerbrug.js'), path.join(pub, 'leerbrug.js'));
await build({
  entryPoints: [path.join(hier, 'src', 'flitser.js')],
  outfile: path.join(pub, 'flitser.js'),
  bundle: true, format: 'iife', minify: true, target: ['es2020'], legalComments: 'eof', logLevel: 'warning',
});
// Het lege blokkenproject van de micro:bit, voor de wrapper (als de app nog niets laadde).
const doelJson = JSON.parse(fs.readFileSync(path.join(app, 'target.json'), 'utf8'));
fs.writeFileSync(path.join(pub, 'sjabloon.json'), JSON.stringify({ config: doelJson.blocksprj.config, files: doelJson.blocksprj.files }));
fs.copyFileSync(path.join(bron, 'LICENSE.txt'), path.join(pub, 'LICENSE-pxt-microbit.txt'));
fs.copyFileSync(path.join(bron, 'THIRD-PARTY-NOTICES.txt'), path.join(pub, 'THIRD-PARTY-NOTICES-pxt-microbit.txt'));
fs.copyFileSync(path.join(bron, 'node_modules', 'pxt-core', 'LICENSE'), path.join(pub, 'LICENSE-pxt.txt'));

const grootte = execFileSync('du', ['-sh', pub], { encoding: 'utf8' }).trim();
console.log(`MakeCode in ${pub} (${grootte})`);
