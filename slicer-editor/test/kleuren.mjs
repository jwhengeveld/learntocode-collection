// Meerkleurig printen (13-12-2026), in Node met dezelfde rekenkern en projectcode als de pagina:
//   - een sleutelhanger met naam in 3 kleuren (zoals 3D-ontwerpen hem schrijft: m:colorgroup, model_settings,
//     filamenten.json) op A1 (AMS lite), P1S (AMS), K1 + CFS, K2 (CFS), MK4S + MMU3 en MK4 + MMU3: wissels in de
//     G-code (Bambu M620/T, Creality en Prusa T<n>), aantal wissels, de kleuren in de config, per laag de juiste kleur,
//     de filamentinfo in het .gcode.3mf (slice_info, plate_1.json);
//   - een samengevoegde vorm met per driehoek een kleur (verf), een heel ontwerp in één slot, spoelen in de vulling;
//   - eenkleurig blijft eenkleurig: zonder wisselaar is het project byte voor byte hetzelfde als zonder kleuren.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { unzipSync, strFromU8 } from 'fflate';
import * as M from './modellen.mjs';

const hier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(hier, p)).href);
const { leesModel, centreer, gebruikteKleuren, delenVoorSlots } = await imp('src/model.js');
const { maakProject, verfCode } = await imp('src/project.js');
const { torenPlek } = await imp('src/plaat.js');
const { leesGcode, instelling } = await imp('src/gcode.js');
const { maakGcode3mf } = await imp('src/gcode3mf.js');
const { runSlice } = await imp('bron/engine/bambu-engine-core.mjs');
const { default: createEngine } = await imp('bron/engine/engine-st.mjs');
const wasmModule = await WebAssembly.compile(fs.readFileSync(path.join(hier, 'bron/engine/engine-st.wasm')));
const profiles = fs.readFileSync(path.join(hier, 'bron/engine/profiles.tar'));
const uitMap = path.join(hier, 'test/uit');
fs.mkdirSync(uitMap, { recursive: true });
const ok = (t) => console.log('  ok  ' + t);
const profielVan = (id) => JSON.parse(fs.readFileSync(path.join(hier, 'public/profielen', id + '.json'), 'utf8'));

async function slice(profiel, project) {
  const { plates, result } = await runSlice(createEngine, { wasmModule, profiles: profiel.soort === 'bambu' ? profiles : null, input: project, plate: 1, presets: profiel.soort === 'bambu' ? 'resolve' : 'project' });
  assert.ok(plates.length, `${profiel.id}: ${result.error_string}`);
  return { info: plates[0].info, tekst: new TextDecoder().decode(plates[0].gcode) };
}

/** Zoals de pagina: elke kleur een slot (in volgorde), de toren achter links, het ontwerp in het midden. */
function plan(m, profiel, { eenSlot = null, spoelInVulling = false } = {}) {
  const kl = gebruikteKleuren(m);
  const slotVan = (idx) => kl.findIndex((k) => k.index === idx) + 1;
  const hoogste = eenSlot || kl.length;
  const filamenten = Array.from({ length: Math.max(2, hoogste) }, (_, i) => ({ kleur: eenSlot ? ['#FFFFFF', '#E53935', '#1E88E5', '#1A1A1A'][i] : kl[i]?.kleur ?? '#9E9E9E' }));
  const b = profiel.bed;
  const t = torenPlek(b, profiel.toren?.breed);
  const delen = eenSlot ? [{ tri: m.tri, slot: eenSlot }] : delenVoorSlots(m, slotVan);
  const st = [{ id: 'a', naam: 'sleutelhanger', model: m, x: (b.min[0] + b.max[0]) / 2 + 10, y: (b.min[1] + b.max[1]) / 2 - 15, rot: 0, delen }];
  return { kl, filamenten, project: maakProject(st, profiel, { kwaliteit: 'standaard', filamenten, toren: { x: t.x, y: t.y }, spoelInVulling }) };
}

const sh = centreer(leesModel(M.sleutelhangerNaam3MF(), 'sleutelhanger-naam.3mf'));
fs.writeFileSync(path.join(uitMap, 'sleutelhanger-naam.3mf'), M.sleutelhangerNaam3MF());

console.log('kleuren lezen');
{
  const kl = gebruikteKleuren(sh);
  assert.deepEqual(kl.map((k) => [k.nr, k.naam, k.kleur]), [[1, 'wit', '#FFFFFF'], [3, 'rood', '#E53935'], [4, 'blauw', '#1E88E5']]);
  ok('3MF van 3D-ontwerpen: wit (filament 1), rood (3), blauw (4), met namen');
  const zonder = leesModel(M.sleutelhangerNaam3MF({ metKleur: false }), 'x.3mf');
  assert.equal(zonder.kleur, undefined);
  assert.equal(zonder.tri.length, sh.tri.length);
  ok('dezelfde 3MF zonder kleuren: geen kleuren, dezelfde vorm');
  assert.deepEqual([1, 2, 3, 4, 5, 16].map(verfCode), ['4', '8', '0C', '1C', '2C', 'DC']);
  ok('paint_color zoals TriangleSelector::serialize (4, 8, 0C, 1C, ...)');
}

console.log('eenkleurig blijft eenkleurig');
for (const id of ['bambu-a1', 'prusa-mk4', 'creality-k2']) {
  const profiel = profielVan(id);
  const zonder = centreer(leesModel(M.sleutelhangerNaam3MF({ metKleur: false }), 'x.3mf'));
  const st = (m) => [{ id: 'a', naam: 'x', model: m, x: 100, y: 100, rot: 0 }];
  const a = unzipSync(maakProject(st(sh), profiel, { kwaliteit: 'standaard', spoelInVulling: true }));
  const b = unzipSync(maakProject(st(zonder), profiel, { kwaliteit: 'standaard' }));
  assert.deepEqual(Object.keys(a), Object.keys(b));
  for (const k of Object.keys(a)) assert.equal(strFromU8(a[k]), strFromU8(b[k]), `${id} ${k}`);
  // ook met één slot (geen echte meerkleur): hetzelfde
  const c = unzipSync(maakProject(st(sh), profiel, { kwaliteit: 'standaard', filamenten: [{ kleur: '#FFFFFF' }] }));
  for (const k of Object.keys(a)) assert.equal(strFromU8(c[k]), strFromU8(b[k]), `${id} ${k} (één slot)`);
}
ok('zonder wisselaar (of met één filament) is het project byte voor byte gelijk aan dat zonder kleuren (A1, MK4, K2)');

console.log('drie kleuren per printer');
const tabel = [];
for (const id of ['bambu-a1', 'bambu-p1s', 'creality-k1-cfs', 'creality-k2', 'prusa-mk4s-mmu3', 'prusa-mk4-mmu3']) {
  const profiel = profielVan(id);
  const { filamenten, project } = plan(sh, profiel);
  // het project: per onderdeel het slot, de kleuren per slot
  const z = unzipSync(project);
  const ms = strFromU8(z['Metadata/model_settings.config']);
  assert.deepEqual([...ms.matchAll(/<part [^>]*>[\s\S]*?key="extruder" value="(\d+)"/g)].map((x) => +x[1]).sort(), [1, 2, 3]);
  const ps = JSON.parse(strFromU8(z['Metadata/project_settings.config']));
  assert.deepEqual(ps.filament_colour, ['#FFFFFF', '#E53935', '#1E88E5']);
  const t0 = Date.now();
  const { info, tekst } = await slice(profiel, project);
  fs.writeFileSync(path.join(uitMap, `kleur-${id}.gcode`), tekst);
  const a = leesGcode(tekst, { lagen: true });
  assert.equal(instelling(tekst, 'filament_colour'), '#FFFFFF;#E53935;#1E88E5');
  assert.deepEqual([...a.filamenten].sort(), [0, 1, 2], `${id}: filamenten in de G-code`);
  assert.ok(a.wissels >= 4, `${id}: te weinig wissels (${a.wissels})`);
  assert.equal(a.wissels, info.filament_changes, `${id}: wissels G-code ${a.wissels}, kern ${info.filament_changes}`);
  const T = (n) => (tekst.match(new RegExp(`^T${n}\\s*$`, 'gm')) || []).length;
  if (profiel.soort === 'bambu') {
    assert.ok(/^M620 S1A/m.test(tekst) && /^M620 S2A/m.test(tekst) && /^M621 S1A/m.test(tekst), `${id}: M620/M621 voor de AMS`);
    assert.ok(T(1) && T(2), `${id}: T1/T2`);
  } else {
    assert.ok(T(1) && T(2), `${id}: T1 en T2 (toolchange van ${profiel.presets.machine})`);
    assert.ok(!/^M620 /m.test(tekst), `${id}: geen Bambu-AMS-code`);
  }
  // per laag: onder z = 3 mm alleen wit (het plaatje), daarboven ook rood en blauw (naam en stip)
  const lagen = a.lagen.filter((l) => l.stukken.length);
  const kleurenOp = (l) => new Set(l.filament);
  assert.deepEqual([...kleurenOp(lagen[0])], [0], `${id}: eerste laag wit`);
  const hoog = lagen.filter((l) => l.z > 3.3 && l.z < 5);
  assert.ok(hoog.length && hoog.every((l) => kleurenOp(l).has(1) && kleurenOp(l).has(2)), `${id}: naam (rood) en stip (blauw) boven 3 mm`);
  // toren en spoelen
  const toren_g = info.filaments.reduce((s, f) => s + (f.tower_g ?? 0), 0);
  assert.ok(toren_g > 0, `${id}: prime tower`);
  // binnen de plaat
  const b = profiel.bed;
  assert.ok(a.grenzen[0] >= b.min[0] - 1 && a.grenzen[2] <= b.max[0] + 1 && a.grenzen[1] >= b.min[1] - 1 && a.grenzen[3] <= b.max[1] + 1, `${id}: buiten de plaat ${a.grenzen}`);
  // Bambu: het .gcode.3mf met de filamenten zoals Bambu Studio ze schrijft
  if (profiel.soort === 'bambu') {
    const g3 = unzipSync(maakGcode3mf({ gcode: new TextEncoder().encode(tekst), info: info.slice_info, instellingen: ps, objecten: [{ id: 'a', naam: 'sleutelhanger', bbox: [0, 0, 10, 10] }], eersteFilament: a.eersteFilament }));
    /* De modelcode, niet de naam: anders weigert de printer het bestand (17-12-2026, P2S fout 0500-4037). */
    const modelId = new TextDecoder().decode(g3['Metadata/slice_info.config']).match(/printer_model_id" value="([^"]*)"/)?.[1];
    if (modelId && / /.test(modelId)) throw new Error(`${id}: printer_model_id is een naam (${modelId}), geen code`);
    const si = strFromU8(g3['Metadata/slice_info.config']);
    const fl = [...si.matchAll(/<filament id="(\d+)" tray_info_idx="([^"]*)" type="PLA" color="([^"]+)" used_m="([\d.]+)" used_g="([\d.]+)"/g)].map((x) => ({ id: +x[1], idx: x[2], kleur: x[3], g: +x[5] }));
    assert.deepEqual(fl.map((f) => [f.id, f.kleur]), [[1, '#FFFFFF'], [2, '#E53935'], [3, '#1E88E5']]);
    assert.ok(fl.every((f) => f.g > 0 && f.idx === 'GFA00'), `${id}: gewicht en filament-id per slot`);
    assert.match(si, /key="filament_maps" value="1 1 1"/);
    const pj = JSON.parse(strFromU8(g3['Metadata/plate_1.json']));
    assert.deepEqual(pj.filament_ids, [0, 1, 2]);
    assert.deepEqual(pj.filament_colors, ['#FFFFFF', '#E53935', '#1E88E5']);
    assert.equal(pj.first_extruder, 0);
    fs.writeFileSync(path.join(uitMap, `kleur-${id}.gcode.3mf`), maakGcode3mf({ gcode: new TextEncoder().encode(tekst), info: info.slice_info, instellingen: ps, objecten: [{ id: 'a', naam: 'sleutelhanger', bbox: [0, 0, 10, 10] }], eersteFilament: a.eersteFilament }));
  }
  const ft = info.feature_times_s || {};
  tabel.push({ id, s: ((Date.now() - t0) / 1000).toFixed(1), wissels: a.wissels, min: Math.round(info.time_s / 60), gram: info.total_g.toFixed(1), spoel: (info.flush_g + toren_g).toFixed(1), spoelMin: Math.round(((ft.Flush ?? 0) + (ft['Prime tower'] ?? 0)) / 60) });
  ok(`${id}: ${a.wissels} wissels, ${Math.round(info.time_s / 60)} min, ${info.total_g.toFixed(1)} g waarvan ${(info.flush_g + toren_g).toFixed(1)} g spoelen/toren (${filamenten.length} filamenten)`);
}

console.log('varianten op de A1');
{
  const profiel = profielVan('bambu-a1');
  // een samengevoegde vorm (DabbleCAD "Multicolor"): één mesh, per driehoek een kleur: bovenkant rood
  const tris = M.sleutelhangerDriehoeken({ L: 60, B: 30, D: 4, r: 3, n: 48 });
  const per = tris.map((t) => (t.every((p) => p[2] === 4) ? 3 : 1));
  const m = centreer(leesModel(M.ontwerp3MF([{ tris, filament: 1, perDriehoek: per }]), 'groep.3mf'));
  assert.deepEqual(gebruikteKleuren(m).map((k) => k.naam), ['wit', 'rood']);
  const { project } = plan(m, profiel);
  assert.match(strFromU8(unzipSync(project)['3D/3dmodel.model']), /paint_color="8"/);
  const { info, tekst } = await slice(profiel, project);
  const a = leesGcode(tekst, { lagen: true });
  assert.deepEqual([...a.filamenten].sort(), [0, 1]);
  assert.ok(a.wissels >= 1);
  const boven = a.lagen.filter((l) => l.stukken.length).pop();
  assert.ok(new Set(boven.filament).has(1), 'bovenste laag rood');
  ok(`samengevoegde vorm met per driehoek een kleur (paint_color): ${a.wissels} wissels, bovenkant rood, ${info.total_g.toFixed(1)} g`);

  // het hele ontwerp in slot 3 (eenkleurig ontwerp op een AMS-printer)
  const e = plan(sh, profiel, { eenSlot: 3 });
  const r = await slice(profiel, e.project);
  const b = leesGcode(r.tekst, { lagen: true });
  assert.deepEqual(b.filamenten, [2]);
  assert.equal(b.wissels, 0);
  assert.equal(r.info.slice_info.filaments.length, 1);
  assert.equal(r.info.slice_info.filaments[0].id, 3);
  ok(`heel ontwerp in slot 3: alleen T2, geen wissels, slice_info noemt filament 3 (${r.info.slice_info.filaments[0].color})`);

  // spoelen in de vulling
  const v = plan(sh, profiel, { spoelInVulling: true });
  const rv = await slice(profiel, v.project);
  assert.equal(instelling(rv.tekst, 'flush_into_infill'), '1');
  const gewoon = await slice(profiel, plan(sh, profiel).project);
  ok(`spoelen in de vulling: flush_into_infill = 1, spoelen ${gewoon.info.flush_g.toFixed(2)} → ${rv.info.flush_g.toFixed(2)} g`);
}

console.log('\nPrinter | slice (s) | wissels | tijd (min) | gram | spoelen + toren (g) | spoelen + toren (min)');
for (const r of tabel) console.log(`${r.id} | ${r.s} | ${r.wissels} | ${r.min} | ${r.gram} | ${r.spoel} | ${r.spoelMin}`);
