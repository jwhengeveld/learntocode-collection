// Haalt de bron op die niet in git staat, op vaste versies (en controleert de rekenkern met SHA-256):
//   bron/engine/   de release v0.2.0 van slicer-engine-wasm (Bambu Studio's rekenkern als WebAssembly, AGPL-3.0)
//   bron/orca/     de printerprofielen van OrcaSlicer op een vaste tag (AGPL-3.0), alleen de merken die we gebruiken
// Twee keer draaien kan geen kwaad: wat er al (goed) staat, blijft staan.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bron = path.join(hier, 'bron');

export const ENGINE = {
  repo: 'https://github.com/gantry3d/slicer-engine-wasm',
  versie: 'v0.2.0',
  bestanden: {
    'bambu-engine-core.mjs': null,
    'bambu-engine-worker.mjs': null,
    'bambu-engine.mjs': null,
    'engine-st.mjs': null,
    'engine-st.wasm': null,
    'engine-mt.mjs': null,
    'engine-mt.wasm': null,
    'profiles.tar': null,
    'manifest.json': null,
  },
};
export const ORCA = {
  repo: 'https://github.com/OrcaSlicer/OrcaSlicer.git',
  tag: 'v2.5.3',
  commit: '40c05129f566f3aef354ef4f9a6b3761fc678365',
  merken: ['Prusa', 'Creality', 'Flashforge', 'UltiMaker', 'OrcaFilamentLibrary'],
};

async function haalBestand(url) {
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

async function engine() {
  const map = path.join(bron, 'engine');
  fs.mkdirSync(map, { recursive: true });
  const basis = `${ENGINE.repo}/releases/download/${ENGINE.versie}/`;
  const sums = (await haalBestand(basis + 'SHA256SUMS')).toString('utf8');
  const verwacht = Object.fromEntries(sums.trim().split('\n').map((r) => r.trim().split(/\s+/).reverse()));
  for (const naam of Object.keys(ENGINE.bestanden)) {
    const doel = path.join(map, naam);
    if (fs.existsSync(doel) && sha(fs.readFileSync(doel)) === verwacht[naam]) continue;
    const b = await haalBestand(basis + naam);
    if (sha(b) !== verwacht[naam]) throw new Error(`SHA-256 klopt niet voor ${naam}`);
    fs.writeFileSync(doel, b);
    console.log('engine:', naam, (b.length / 1e6).toFixed(1), 'MB');
  }
  fs.writeFileSync(path.join(map, 'SHA256SUMS'), sums);
}

function orca() {
  const map = path.join(bron, 'orca');
  const git = (...a) => execFileSync('git', a, { cwd: map, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
  if (!fs.existsSync(path.join(map, '.git'))) {
    fs.mkdirSync(bron, { recursive: true });
    execFileSync('git', ['clone', '--depth', '1', '--branch', ORCA.tag, '--filter=blob:none', '--sparse', ORCA.repo, map], { stdio: 'inherit' });
  }
  const paden = ORCA.merken.flatMap((m) => [`/resources/profiles/${m}.json`, `/resources/profiles/${m}/`]);
  git('sparse-checkout', 'set', '--no-cone', ...paden);
  const commit = git('rev-parse', 'HEAD');
  if (commit !== ORCA.commit) throw new Error(`OrcaSlicer ${ORCA.tag} is ${commit}, verwacht ${ORCA.commit}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await engine();
  orca();
  console.log('bron/ is compleet');
}
