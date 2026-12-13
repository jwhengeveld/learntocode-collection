// Slaat de printerprofielen plat tot wat de slicer in de browser nodig heeft: public/profielen/<id>.json.
//   Bambu Lab:    alleen de presetnamen (de rekenkern lost ze zelf op uit profiles.tar); hier gecontroleerd dat ze
//                 bestaan en bij elkaar passen, plus de maat van het bed.
//   Andere merken: een volledige instelling (printer + proces + filament), platgeslagen zoals Bambu Studio en
//                 OrcaSlicer een systeempreset oplossen: eerst de ouder (inherits), dan de templates (include), dan
//                 de eigen sleutels. Voor 'standaard' en 'fijn'.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { PRINTERS } = await import(pathToFileURL(path.join(hier, 'src/printers.js')).href);
const uit = path.join(hier, 'public/profielen');
fs.mkdirSync(uit, { recursive: true });

/* ---- een map met profielen (één of meer merken) ---- */
function index(wortel, merken) {
  const idx = { machine_list: new Map(), process_list: new Map(), filament_list: new Map() };
  for (const merk of merken) {
    const v = JSON.parse(fs.readFileSync(path.join(wortel, merk + '.json'), 'utf8'));
    for (const lijst of Object.keys(idx))
      for (const it of v[lijst] || []) if (!idx[lijst].has(it.name)) idx[lijst].set(it.name, path.join(wortel, merk, it.sub_path));
  }
  return idx;
}
/* gcode_flavor: Bambu Studio 2.8 laat alleen marlin en klipper toe; Marlin 2 (Prusa, Flashforge) wordt marlin
   (het verschil: hoe de versnelling wordt gezet, M204 S; Marlin 2 en Prusa's firmware verstaan dat). */
const BAMBU_KENT_NIET = { gcode_flavor: { marlin2: 'marlin' } };
/* Wat OrcaSlicer anders schrijft dan Bambu Studio's kern leest:
   - lijnbreedtes als percentage (van de spuitkop): Bambu wil millimeters;
   - placeholders in de G-code die Bambu niet kent (filament_notes als lijst, extruded_volume). */
const GCODE_VERVANG = [
  [/\(filament_notes\[(\d+|initial_tool|current_extruder|next_extruder)\]=~\/[^/]*\/\)/g, 'false'],
  // Prusa MMU3: of een geharde spuitkop nodig is (is_extruder_used kent Bambu's kern niet); PLA: nee.
  [/A\{\(\(is_extruder_used\[0\][^}]*\}/g, 'A0'],
  [/\{extruded_volume\[\d+\]\}/g, '0'],
  [/\bfirst_layer_height\b/g, 'initial_layer_print_height'],
  // Prusa's gewichtsafhankelijke versnelling (M201/M74 met extruded_weight_total): regel weg, de firmware houdt zijn eigen waarden.
  [/^.*extruded_weight_total.*$\n?/gm, ''],
  // Creality (CFS): een temperatuurkeuze op layer_z in filament_start_gcode; die kent Bambu's kern daar niet. De
  // temperatuur zet de kern zelf al bij elke laag en elke wissel.
  [/\{if \(layer_z > [^}]*\}[\s\S]*?\{endif\}/g, ''],
];
/* Grenzen die Bambu's kern strenger controleert dan OrcaSlicer (anders weigert hij het hele project). */
const BEGRENS = { retraction_distances_when_cut: [10, 18] };
function naarBambu(c) {
  for (const [k, [lo, hi]] of Object.entries(BEGRENS))
    if (k in c) {
      const b = (v) => String(Math.min(hi, Math.max(lo, Number(v))));
      c[k] = Array.isArray(c[k]) ? c[k].map(b) : b(c[k]);
    }
  const spuit = Number([].concat(c.nozzle_diameter)[0]) || 0.4;
  for (const k of Object.keys(c))
    if (/(^|_)line_width$/.test(k) && typeof c[k] === 'string' && c[k].endsWith('%')) c[k] = String(Math.round((parseFloat(c[k]) / 100) * spuit * 1000) / 1000);
  // Variabelen van de MMU (Prusa) die Bambu's kern niet als placeholder kent: het getal uit het profiel invullen.
  const vast = ['parking_pos_retraction', 'extra_loading_move', 'cooling_tube_length', 'cooling_tube_retraction'].filter((k) => k in c);
  for (const k of Object.keys(c))
    if (/_gcode$/.test(k)) {
      const om = (s) => vast.reduce((t, v) => t.replace(new RegExp(`\\b${v}\\b`, 'g'), String([].concat(c[v])[0])), GCODE_VERVANG.reduce((t, [re, w]) => t.replace(re, w), s));
      c[k] = Array.isArray(c[k]) ? c[k].map(om) : typeof c[k] === 'string' ? om(c[k]) : c[k];
    }
}
const META = new Set(['inherits', 'include', 'instantiation']);
function plat(idx, lijst, naam, diep = 0) {
  if (diep > 32) throw new Error('inherits in een kring: ' + naam);
  const p = idx[lijst].get(naam);
  if (!p) throw new Error(`geen preset "${naam}" (${lijst})`);
  const preset = JSON.parse(fs.readFileSync(p, 'utf8'));
  let c = {};
  if (typeof preset.inherits === 'string' && preset.inherits) c = { ...plat(idx, lijst, preset.inherits, diep + 1) };
  const incl = preset.include == null ? [] : [].concat(preset.include);
  for (const i of incl) for (const [k, v] of Object.entries(plat(idx, lijst, i, diep + 1))) if (!['name', 'type', 'from', 'setting_id'].includes(k)) c[k] = v;
  for (const [k, v] of Object.entries(preset)) if (!META.has(k)) c[k] = v;
  return c;
}
const past = (preset, machine) => !preset.compatible_printers?.length || preset.compatible_printers.includes(machine);
const bedVan = (m) => {
  const pts = [].concat(m.printable_area).flatMap((s) => s.split(",")).map((s) => s.split('x').map(Number));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  // bed_exclude_area: punten "XxY" van een rechthoek waar niet geprint mag worden (bv. de hoek van de X1/P1).
  const uit = [].concat(m.bed_exclude_area || []).filter((s) => typeof s === 'string' && s.includes('x'));
  const uitsluiten = [];
  if (uit.length >= 3) {
    const u = uit.map((s) => s.split('x').map(Number));
    const ux = u.map((p) => p[0]), uy = u.map((p) => p[1]);
    if (Math.max(...ux) > Math.min(...ux) && Math.max(...uy) > Math.min(...uy)) uitsluiten.push([Math.min(...ux), Math.min(...uy), Math.max(...ux), Math.max(...uy)]);
  }
  return { min: [Math.min(...xs), Math.min(...ys)], max: [Math.max(...xs), Math.max(...ys)], hoog: Number(m.printable_height), uitsluiten };
};

/* De prime tower bij meer kleuren: de breedte (de plek kiest src/plaat.js › torenPlek). */
const torenVan = (c) => {
  const b = Number(c.prime_tower_width);
  return { breed: b >= 20 && b <= 60 ? b : 35 };
};

/* ---- Bambu ---- */
const bbl = path.join(hier, 'bron/bbl');
if (!fs.existsSync(path.join(bbl, 'BBL.json'))) {
  fs.mkdirSync(bbl, { recursive: true });
  execFileSync('tar', ['xf', path.join(hier, 'bron/engine/profiles.tar'), '-C', bbl]);
}
const bIdx = index(bbl, ['BBL']);

/* ---- Orca ---- */
const orcaWortel = path.join(hier, 'bron/orca/resources/profiles');
const oIdxPer = {};
const oIdx = (merk) => (oIdxPer[merk] ??= index(orcaWortel, [merk, 'OrcaFilamentLibrary']));

/*
 * Andere merken met een filamentwisselaar (CFS, MMU3): de kern verwacht bij meer filamenten elke sleutel per filament
 * (src/project.js › PER_FILAMENT). Wat niet in het profiel staat neemt de kern van zichzelf, met één waarde: die waarden
 * lezen we hier uit het CONFIG-blok van een slice met één filament (een blokje), zodat project.js ze kan herhalen.
 */
async function filamentStandaard(out) {
  const { PER_FILAMENT, maakProject } = await import(pathToFileURL(path.join(hier, 'src/project.js')).href);
  const { runSlice } = await import(pathToFileURL(path.join(hier, 'bron/engine/bambu-engine-core.mjs')).href);
  const { default: createEngine } = await import(pathToFileURL(path.join(hier, 'bron/engine/engine-st.mjs')).href);
  const wasmModule = (filamentStandaard.wasm ??= await WebAssembly.compile(fs.readFileSync(path.join(hier, 'bron/engine/engine-st.wasm'))));
  const z = 5, p = [[0, 0, 0], [z, 0, 0], [z, z, 0], [0, z, 0], [0, 0, z], [z, 0, z], [z, z, z], [0, z, z]];
  const tri = new Float32Array([[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]].flatMap((t) => t.flatMap((i) => p[i].map((v, k) => v - (k < 2 ? z / 2 : 0)))));
  const mid = [(out.bed.min[0] + out.bed.max[0]) / 2, (out.bed.min[1] + out.bed.max[1]) / 2];
  const project = maakProject([{ id: 'k', naam: 'blokje', model: { tri }, x: mid[0], y: mid[1], rot: 0 }], out, {});
  const { plates, result } = await runSlice(createEngine, { wasmModule, profiles: null, input: project, plate: 1, presets: 'project' });
  if (!plates.length) throw new Error(`${out.id}: blokje slicen lukt niet: ${result.error_string}`);
  const g = new TextDecoder().decode(plates[0].gcode);
  const std = {};
  for (const r of g.slice(g.indexOf('; CONFIG_BLOCK_START')).split('\n')) {
    const m = /^; ([a-zA-Z0-9_]+) = (.*)$/.exec(r);
    if (!m || !PER_FILAMENT.includes(m[1]) || out.instelling.standaard[m[1]] != null) continue;
    if (m[2].startsWith('"')) std[m[1]] = [...m[2].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((x) => x[1].replace(/\\(.)/g, '$1'));
    else std[m[1]] = m[2] === '' ? [''] : m[2].split(/[;,]/);
  }
  return std;
}

const samenvatting = [];
for (const pr of PRINTERS) {
  if (pr.nietInBrowser) continue;
  let out;
  if (pr.bambu) {
    const b = pr.bambu;
    const m = plat(bIdx, 'machine_list', b.machine);
    const s = plat(bIdx, 'process_list', b.standaard), f = plat(bIdx, 'process_list', b.fijn), fil = plat(bIdx, 'filament_list', b.filament);
    for (const [naam, p] of [[b.standaard, s], [b.fijn, f], [b.filament, fil]]) if (!past(p, b.machine)) throw new Error(`${naam} past niet bij ${b.machine}`);
    out = { id: pr.id, soort: 'bambu', bed: bedVan(m), presets: { machine: b.machine, standaard: b.standaard, fijn: b.fijn, filament: b.filament },
      hoogte: { standaard: Number(s.layer_height), fijn: Number(f.layer_height) }, printer_model: m.printer_model,
      toren: torenVan({ ...m, ...s }) };
  } else {
    const o = pr.orca, idx = oIdx(o.vendor);
    const m = plat(idx, 'machine_list', o.machine);
    const procNamen = [...idx.process_list.keys()];
    const kandidaten = procNamen.map((n) => [n, plat(idx, 'process_list', n)]).filter(([n, p]) => p.instantiation !== 'false' && past(p, o.machine) && !/^fdm_/.test(n));
    const fijnK = kandidaten.filter(([, p]) => Math.abs(Number(p.layer_height) - o.fijnHoogte) < 1e-6);
    const voorkeur = (n) => (/(QUALITY|Standard|Fine|Detail|Optimal)/i.test(n) ? 0 : 1) + (/SPEED|Fast|Draft/i.test(n) ? 2 : 0);
    fijnK.sort((a, b) => voorkeur(a[0]) - voorkeur(b[0]));
    // Geen eigen preset op die laaghoogte: het standaardproces met een andere laaghoogte.
    const fijnNaam = o.fijn ?? (o.standaard ? null : fijnK[0]?.[0] ?? null);
    const stdK = kandidaten.filter(([, p]) => Math.abs(Number(p.layer_height) - 0.2) < 1e-6).sort((a, b) => voorkeur(a[0]) - voorkeur(b[0]));
    const stdNaam = o.standaard ?? (idx.process_list.has(m.default_print_profile) && Math.abs(Number(plat(idx, 'process_list', m.default_print_profile).layer_height) - 0.2) < 1e-6 && voorkeur(m.default_print_profile) < 2 ? m.default_print_profile : stdK[0]?.[0]);
    if (!stdNaam) throw new Error('geen standaard proces voor ' + o.machine);
    const filNamen = [...[].concat(m.default_filament_profile || []), ...idx.filament_list.keys()];
    const filNaam = o.filament ?? (filNamen.find((n) => /PLA/.test(n) && !/(Silk|Matte|CF|HF|Tough|\+)/i.test(n) && idx.filament_list.has(n) && past(plat(idx, 'filament_list', n), o.machine) && plat(idx, 'filament_list', n).instantiation !== 'false')
      || filNamen.find((n) => /PLA/.test(n) && idx.filament_list.has(n) && past(plat(idx, 'filament_list', n), o.machine)));
    if (!filNaam) throw new Error('geen PLA voor ' + o.machine);
    const fil = plat(idx, 'filament_list', filNaam);
    const volledig = (procNaam, hoogte) => {
      const p = plat(idx, 'process_list', procNaam);
      if (hoogte) p.layer_height = String(hoogte);
      const c = { ...m, ...p, ...fil };
      for (const k of ['name', 'type', 'from', 'setting_id', 'compatible_printers', 'compatible_printers_condition', 'compatible_prints', 'compatible_prints_condition', 'version', 'filament_id', 'filament_settings_id']) delete c[k];
      // Waarden die OrcaSlicer kent en Bambu Studio's kern niet (die weigert dan het hele project).
      for (const [k, v] of Object.entries(BAMBU_KENT_NIET)) if (k in c) c[k] = Array.isArray(c[k]) ? c[k].map((x) => v[x] ?? x) : (v[c[k]] ?? c[k]);
      naarBambu(c);
      c.printer_settings_id = o.machine;
      c.print_settings_id = procNaam;
      c.filament_settings_id = [filNaam];
      return c;
    };
    out = { id: pr.id, soort: 'volledig', bed: bedVan(m), presets: { machine: o.machine, standaard: stdNaam, fijn: fijnNaam ?? `${stdNaam} (laag ${o.fijnHoogte} mm)`, filament: filNaam },
      hoogte: { standaard: Number(plat(idx, 'process_list', stdNaam).layer_height), fijn: o.fijnHoogte }, printer_model: m.printer_model,
      toren: torenVan({ ...m, ...plat(idx, 'process_list', stdNaam) }),
      instelling: { standaard: volledig(stdNaam), fijn: fijnNaam ? volledig(fijnNaam) : volledig(stdNaam, o.fijnHoogte) } };
    // Per filament (een lijst met één waarde per filament): de sleutels van het filamentprofiel. Bij meer kleuren
    // verlengt project.js die lijsten tot het aantal filamenten.
    out.filamentSleutels = Object.keys(fil).filter((k) => Array.isArray(out.instelling.standaard[k]));
  }
  if (pr.wissel && out.soort === 'volledig') out.filamentStandaard = await filamentStandaard(out);
  const bed = out.bed;
  const breed = bed.max[0] - bed.min[0], diep = bed.max[1] - bed.min[1];
  if (Math.abs(breed - pr.bed[0]) > 1 || Math.abs(diep - pr.bed[1]) > 1) console.warn(`let op: ${pr.id} bed in profiel ${breed}x${diep}, in printers.js ${pr.bed}`);
  fs.writeFileSync(path.join(uit, pr.id + '.json'), JSON.stringify(out));
  samenvatting.push(`${pr.id.padEnd(22)} ${breed}x${diep}x${bed.hoog}  ${out.presets.standaard} | ${out.presets.fijn} | ${out.presets.filament}`);
}
console.log(samenvatting.join('\n'));
