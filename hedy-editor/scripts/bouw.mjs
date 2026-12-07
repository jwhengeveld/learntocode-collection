// Bouwt public/ uit bron/ en src/: de editorbundel (esbuild), Pyodide (uit npm), Skulpt en het Python-pakket.
// Niets komt van internet tijdens het bouwen behalve `npm install` zelf. Gebruik: npm run bouw
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const hier = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(hier, 'public');
const bron = path.join(hier, 'bron');
const tmp = path.join(hier, 'node_modules', '.hedy-bouw');

// Leerbrug v1 (het gedeelde brugprotocol, universal-bridge/leerbrug.js) naast brug.js.
fs.copyFileSync(path.join(hier, '..', 'universal-bridge', 'leerbrug.js'), path.join(pub, 'leerbrug.js'));

// 1. De editor (CodeMirror 6 + Hedy's Lezer-parsers) en de loper (Skulpt aansturen), elk één bestand.
for (const [ingang, uit] of [['src/editor.ts', 'editor.js'], ['src/loper.ts', 'loper.js']]) {
  await build({
    entryPoints: [path.join(hier, ingang)],
    outfile: path.join(pub, uit),
    bundle: true,
    format: 'iife',
    minify: true,
    target: ['es2020'],
    legalComments: 'eof',
    sourcemap: 'linked', // de leesbare bron (EUPL) gaat mee: editor.js.map, loper.js.map
    logLevel: 'warning',
  });
}

// 2. Pyodide: alleen wat nodig is (de kern, de standaardbibliotheek, het slot en de regex-wheel).
const pyo = path.join(hier, 'node_modules', 'pyodide');
const pyoUit = path.join(pub, 'pyodide');
fs.rmSync(pyoUit, { recursive: true, force: true });
fs.mkdirSync(pyoUit, { recursive: true });
for (const f of ['pyodide.js', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
  fs.copyFileSync(path.join(pyo, f), path.join(pyoUit, f));
}
const regexWheel = fs.readdirSync(path.join(bron, 'wheels')).find((f) => f.startsWith('regex-'));
fs.copyFileSync(path.join(bron, 'wheels', regexWheel), path.join(pyoUit, regexWheel));
const pyoVersie = JSON.parse(fs.readFileSync(path.join(pyo, 'package.json'), 'utf8')).version;

// 3. Skulpt (zoals Hedy het meelevert).
fs.mkdirSync(path.join(pub, 'skulpt'), { recursive: true });
for (const f of ['skulpt.min.js', 'skulpt-stdlib.js']) fs.copyFileSync(path.join(bron, 'skulpt', f), path.join(pub, 'skulpt', f));

// 4. Het Python-pakket: hedy + hedy_brug + lark + ruamel.yaml in één zip, uitgepakt in de worker.
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
fs.cpSync(path.join(bron, 'python'), tmp, { recursive: true });
// Hedy schrijft zijn samengestelde grammatica's tijdens het draaien in data/grammars-Total/. Die map is leeg en
// staat daarom niet in git: hier maken we hem aan.
fs.mkdirSync(path.join(tmp, 'hedy', 'data', 'grammars-Total'), { recursive: true });
for (const w of fs.readdirSync(path.join(bron, 'wheels'))) {
  if (w.startsWith('lark-') || w.startsWith('ruamel')) execFileSync('unzip', ['-q', '-o', path.join(bron, 'wheels', w), '-d', tmp]);
}
for (const weg of fs.readdirSync(tmp)) if (weg.endsWith('.dist-info')) fs.rmSync(path.join(tmp, weg), { recursive: true });
execFileSync('find', [tmp, '-name', '__pycache__', '-prune', '-exec', 'rm', '-rf', '{}', ';']);
const zip = path.join(pub, 'hedy-pakket.zip');
fs.rmSync(zip, { force: true });
execFileSync('zip', ['-q', '-r', '-X', '-9', zip, '.', '-x', '*.DS_Store'], { cwd: tmp });
fs.rmSync(tmp, { recursive: true, force: true });

// 5. De service worker krijgt de versie van Pyodide mee, zodat een nieuwe versie de oude cache opruimt.
const sw = path.join(pub, 'sw.js');
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/hedy-pyodide-[0-9.]+-/, `hedy-pyodide-${pyoVersie}-`));

console.log('Gebouwd in', pub);
execFileSync('du', ['-sh', pub], { stdio: 'inherit' });
