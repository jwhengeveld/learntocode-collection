// Bouwt public/vendor/: CodeMirror 6 (src/cm.js, gebundeld met esbuild) en Skulpt uit node_modules, plus de licenties.
// Niets komt van internet behalve `npm install` zelf. Gebruik: npm run bouw
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const wortel = path.join(hier, '..');
const nm = path.join(wortel, 'node_modules');
const vendor = path.join(wortel, 'public', 'vendor');
fs.rmSync(vendor, { recursive: true, force: true });
fs.mkdirSync(path.join(vendor, 'skulpt'), { recursive: true });
fs.mkdirSync(path.join(wortel, 'public', 'licenties'), { recursive: true });

// Leerbrug v1 (het gedeelde brugprotocol, universal-bridge/leerbrug.js) naast brug.js.
fs.copyFileSync(path.join(wortel, '..', 'universal-bridge', 'leerbrug.js'), path.join(path.join(wortel, 'public'), 'leerbrug.js'));

await build({
  entryPoints: [path.join(wortel, 'src/cm.js')],
  outfile: path.join(vendor, 'cm.js'),
  bundle: true,
  format: 'iife',
  minify: true,
  target: ['es2020'],
  legalComments: 'eof',
  logLevel: 'warning',
});
for (const f of ['skulpt.min.js', 'skulpt-stdlib.js']) fs.copyFileSync(path.join(nm, 'skulpt/dist', f), path.join(vendor, 'skulpt', f));
fs.copyFileSync(path.join(nm, '@codemirror/view/LICENSE'), path.join(wortel, 'public/licenties/codemirror-MIT.txt'));
fs.copyFileSync(path.join(nm, 'skulpt/LICENSE'), path.join(wortel, 'public/licenties/skulpt-MIT.txt'));
fs.rmSync(path.join(wortel, 'public/licenties/ace-BSD-3-Clause.txt'), { force: true });
const kb = (f) => Math.round(fs.statSync(f).size / 1024) + ' kB';
console.log('vendor klaar: cm.js', kb(path.join(vendor, 'cm.js')), '· skulpt', kb(path.join(vendor, 'skulpt/skulpt.min.js')), '+', kb(path.join(vendor, 'skulpt/skulpt-stdlib.js')));
