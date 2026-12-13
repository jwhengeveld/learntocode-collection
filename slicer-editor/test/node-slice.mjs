// Slicet in Node (zonder browser) met dezelfde rekenkern en dezelfde projectcode als de pagina:
//   node test/node-slice.mjs <printer-id> [kubus|sleutelhanger|vier] [standaard|fijn] [steun] [rand]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as M from './modellen.mjs';
const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(hier, p)).href);
const { leesModel, centreer, omhullende } = await imp('src/model.js');
const { schik } = await imp('src/plaat.js');
const { maakProject } = await imp('src/project.js');
const { runSlice } = await imp('bron/engine/bambu-engine-core.mjs');
const [id = 'bambu-a1-mini', wat = 'kubus', kw = 'standaard', ...rest] = process.argv.slice(2);
const profiel = JSON.parse(fs.readFileSync(path.join(hier, 'public/profielen', id + '.json'), 'utf8'));
const bron = wat === 'kubus' ? [['kubus', M.kubus()]] : wat === 'vier' ? [1, 2, 3, 4].map((i) => ['sleutelhanger ' + i, M.sleutelhanger()]) : [['sleutelhanger', M.sleutelhanger()]];
const stukken = bron.map(([naam, b], i) => { const m = centreer(leesModel(b, naam + '.stl')); return { id: 'n' + i, naam, model: m, hull: omhullende(m.tri), hoog: m.max[2], rot: 0 }; });
const bed = { min: profiel.bed.min, max: profiel.bed.max, hoog: profiel.bed.hoog, uitsluiten: [] };
const opties = { kwaliteit: kw, steun: rest.includes('steun'), rand: rest.includes('rand') };
const { geplaatst, over } = schik(stukken, bed, { rand: opties.rand });
if (over.length) console.log('past niet:', over.map((s) => s.naam));
const project = maakProject(geplaatst, profiel, opties);
fs.mkdirSync(path.join(hier, 'test/uit'), { recursive: true });
fs.writeFileSync(path.join(hier, 'test/uit', `${id}-${wat}.3mf`), project);
const { default: createEngine } = await imp('bron/engine/engine-st.mjs');
const wasmModule = await WebAssembly.compile(fs.readFileSync(path.join(hier, 'bron/engine/engine-st.wasm')));
const t0 = performance.now();
const { plates, result, log } = await runSlice(createEngine, { wasmModule, profiles: fs.readFileSync(path.join(hier, 'bron/engine/profiles.tar')), input: project, plate: 1, presets: profiel.soort === 'bambu' ? 'resolve' : 'project' });
const ms = performance.now() - t0;
if (!plates.length) { console.log(JSON.stringify(result, null, 1).slice(0, 2000)); console.log(log.slice(-20).join('\n')); process.exit(1); }
const g = Buffer.from(plates[0].gcode).toString('utf8');
fs.writeFileSync(path.join(hier, 'test/uit', `${id}-${wat}.gcode`), g);
fs.writeFileSync(path.join(hier, 'test/uit', `${id}-${wat}.info.json`), JSON.stringify({ info: plates[0].info, result }, null, 1));
console.log(id, wat, kw, Math.round(ms) + ' ms', (g.length / 1e6).toFixed(2) + ' MB', 'tijd', plates[0].info.slice_info?.prediction, 's gram', plates[0].info.slice_info?.weight, 'notes', JSON.stringify(result.notes));
