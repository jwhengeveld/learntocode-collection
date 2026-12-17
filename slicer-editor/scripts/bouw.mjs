// Bouwt public/: haalt de bron op (scripts/haal.mjs), slaat de printerprofielen plat (scripts/profielen.mjs), bundelt
// src/ naar public/slicer.js en zet de rekenkern (alleen de variant met één thread) en Leerbrug ernaast.
// Wat hier gebouwd of gekopieerd wordt staat niet in git (zie .gitignore).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(hier, 'public');
const node = (s) => execFileSync(process.execPath, [path.join(hier, 'scripts', s)], { stdio: 'inherit' });
node('haal.mjs');
node('profielen.mjs');

const engine = path.join(pub, 'engine');
fs.rmSync(engine, { recursive: true, force: true });
fs.mkdirSync(engine, { recursive: true });
for (const f of ['bambu-engine.mjs', 'bambu-engine-worker.mjs', 'bambu-engine-core.mjs', 'engine-st.mjs', 'engine-st.wasm', 'profiles.tar', 'manifest.json', 'SHA256SUMS'])
  fs.copyFileSync(path.join(hier, 'bron/engine', f), path.join(engine, f));
fs.copyFileSync(path.join(hier, '..', 'universal-bridge', 'leerbrug.js'), path.join(pub, 'leerbrug.js'));

await esbuild.build({
  entryPoints: [path.join(hier, 'src/app.js')],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2020', 'safari15'],
  outfile: path.join(pub, 'slicer.js'),
  legalComments: 'none',
  banner: { js: '/* Slicer van programmeren.oefenen.app. AGPL-3.0-only. Bron: slicer-editor/ in learntocode-collection; zie bron.html. */' },
  logLevel: 'warning',
});
/* De 3D-weergave apart (17-12-2026): three.js laadt pas als de leerkracht het tabblad 3D opent (`import('./drie.js')`). */
await esbuild.build({
  entryPoints: [path.join(hier, 'src/drie.js')],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2020', 'safari15'],
  outfile: path.join(pub, 'drie.js'),
  legalComments: 'none',
  banner: { js: '/* 3D-weergave van de slicer. AGPL-3.0-only; three.js (MIT). Zie bron.html. */' },
  logLevel: 'warning',
});
const grootte = (p) => fs.statSync(p).size;
let totaal = 0;
for (const f of fs.readdirSync(pub, { recursive: true })) {
  const p = path.join(pub, f);
  if (fs.statSync(p).isFile()) totaal += grootte(p);
}
console.log(`gebouwd in public/ (${(totaal / 1e6).toFixed(1)} MB; slicer.js ${(grootte(path.join(pub, 'slicer.js')) / 1e3).toFixed(0)} kB)`);
