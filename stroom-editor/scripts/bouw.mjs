// Bouwt public/: bundelt src/ (editor.ts + kring.ts) met esbuild naar public/editor.js en zet Leerbrug ernaast.
// Wat hier gebouwd of gekopieerd wordt (editor.js, leerbrug.js) staat niet in git.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(hier, 'public');
fs.copyFileSync(path.join(hier, '..', 'universal-bridge', 'leerbrug.js'), path.join(pub, 'leerbrug.js'));
await esbuild.build({
  entryPoints: [path.join(hier, 'src/editor.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2019', 'safari15'],
  outfile: path.join(pub, 'editor.js'),
  legalComments: 'none',
  banner: { js: '/* Stroomkring-editor. MIT. Bron: stroom-editor/src in learntocode-collection. */' },
  logLevel: 'warning',
});
console.log('gebouwd in public/');
