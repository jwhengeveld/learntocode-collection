// Bouwt public/: bundelt src/ + bron/edublocks met esbuild naar public/editor.js en kopieert Blockly (EduBlocks'
// aangepaste pxt-blockly), de Blockly-teksten (en, nl, de, fr, es), Skulpt en de pictogrammen. Alles wat hier gekopieerd of
// gebouwd wordt staat niet in git.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(hier, 'public');
const nm = path.join(hier, 'node_modules');

// Leerbrug v1 (het gedeelde brugprotocol, universal-bridge/leerbrug.js) naast brug.js.
fs.copyFileSync(path.join(hier, '..', 'universal-bridge', 'leerbrug.js'), path.join(pub, 'leerbrug.js'));
const kopie = (van, naar) => {
  fs.mkdirSync(path.dirname(naar), { recursive: true });
  fs.cpSync(van, naar, { recursive: true });
};

// '@/…' = EduBlocks' eigen paden; EditorUtilities vervangen we door een kleine shim.
const alias = {
  name: 'edublocks-alias',
  setup(b) {
    b.onResolve({ filter: /^@\/utilities\/editor-utilities$/ }, () => ({ path: path.join(hier, 'src/shim/editor-utilities.ts') }));
    b.onResolve({ filter: /^@\// }, (a) => {
      const p = path.join(hier, 'bron/edublocks', a.path.slice(2));
      for (const ext of ['', '.ts']) if (fs.existsSync(p + ext) && fs.statSync(p + ext).isFile()) return { path: p + ext };
      return { errors: [{ text: 'niet gevonden: ' + a.path }] };
    });
  },
};

const bundel = await esbuild.build({
  metafile: true,
  entryPoints: [path.join(hier, 'src/editor.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2019', 'safari14'],
  outfile: path.join(pub, 'editor.js'),
  loader: { '.xml': 'text' },
  plugins: [alias],
  legalComments: 'none',
  banner: { js: '/* EduBlocks-editor. Bevat EduBlocks-blokken (AGPL-3.0) en pretty/js-beautify (MIT). Bron: ./bron.html */' },
  logLevel: 'warning',
});

kopie(path.join(hier, 'bron/blockly/blockly_compressed.js'), path.join(pub, 'blockly/blockly_compressed.js'));
kopie(path.join(hier, 'bron/blockly/python_compressed.js'), path.join(pub, 'blockly/python_compressed.js'));
kopie(path.join(hier, 'bron/blockly/media'), path.join(pub, 'blockly/media'));
// Blockly's eigen teksten (menu's, 'Nieuwe variabele' …) voor elke taal van de editor; laad.js kiest er één.
for (const t of ['en', 'nl', 'de', 'fr', 'es']) kopie(path.join(nm, `pxt-blockly/msg/js/${t}.js`), path.join(pub, `blockly/msg/${t}.js`));
kopie(path.join(nm, 'skulpt/dist/skulpt.min.js'), path.join(pub, 'skulpt/skulpt.min.js'));
kopie(path.join(nm, 'skulpt/dist/skulpt-stdlib.js'), path.join(pub, 'skulpt/skulpt-stdlib.js'));
kopie(path.join(hier, 'bron/beeld'), path.join(pub, 'beeld'));
// Licenties
const lic = path.join(pub, 'licenties');
fs.rmSync(lic, { recursive: true, force: true });
fs.mkdirSync(lic, { recursive: true });
kopie(path.join(hier, 'bron/edublocks/LICENSE'), path.join(lic, 'edublocks-AGPL-3.0.txt'));
kopie(path.join(nm, 'pxt-blockly/LICENSE'), path.join(lic, 'pxt-blockly-MIT.txt'));
kopie(path.join(nm, 'skulpt/LICENSE'), path.join(lic, 'skulpt-MIT.txt'));
kopie(path.join(nm, 'js-beautify/LICENSE'), path.join(lic, 'js-beautify-MIT.txt'));
// Elk npm-pakket dat in editor.js zit (pretty en wat het meebrengt): zijn licentie erbij.
const pakketten = new Set(Object.keys(bundel.metafile.inputs).map((f) => /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(f)?.[1]).filter(Boolean));
for (const p of pakketten) {
  const map = path.join(nm, p);
  const l = fs.readdirSync(map).find((f) => /^licen[cs]e/i.test(f));
  const pj = JSON.parse(fs.readFileSync(path.join(map, 'package.json'), 'utf8'));
  const soort = String(pj.license?.type ?? pj.license ?? 'onbekend');
  if (l) kopie(path.join(map, l), path.join(lic, `${p.replace('/', '-')}-${soort}.txt`));
  else console.warn('geen licentiebestand in', p);
}
for (const f of fs.readdirSync(path.join(hier, 'bron/licenties'))) kopie(path.join(hier, 'bron/licenties', f), path.join(lic, f));
console.log('gebouwd in public/');
