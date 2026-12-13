// Maakt van de ontwerpen op de plaat een Bambu Studio-project (3MF) dat de rekenkern slicet:
//   3D/3dmodel.model                 elk ontwerp een object, op zijn plek op de plaat (transform); per kleur een
//                                    onderdeel (component met een eigen mesh)
//   Metadata/model_settings.config   namen, per object en per onderdeel het filament (extruder = slotnummer), en de
//                                    plaat met alle ontwerpen
//   Metadata/project_settings.config Bambu: alleen de presetnamen plus wat de leerkracht koos (de kern lost de rest
//                                    op); andere merken: de volledige instelling (dan slicet de kern hem zoals hij is).
//                                    Bij meer kleuren: per slot een filament (filament_settings_id, filament_colour).
//
// Meerkleurig (13-12-2026): de kern van Bambu Studio slicet zelf met meer filamenten en één spuitkop: wissel-G-code
// (Bambu: M620/M621 in change_filament_gcode; Creality CFS en Prusa MMU3: T<n> met de wisselcode uit hun profiel),
// spoelvolumes uit de kleuren (flush_volumes_matrix, zoals Bambu Studio) en een prime tower. Overlappende onderdelen
// van één object knipt de kern zelf (het latere onderdeel wint).
import { zipSync, strToU8 } from 'fflate';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const getal = (x) => (Math.abs(x) < 1e-9 ? '0' : String(Math.round(x * 1e5) / 1e5));

/*
 * De sleutels die de kern per filament leest (een lijst met per filament een of meer waarden). Gevonden door een
 * A1-project met één en met drie filamenten te slicen en het CONFIG-blok van de G-code te vergelijken (13-12-2026).
 * Een volledige instelling (andere merken) heeft er maar één waarde van: project.js herhaalt ze per slot; wat niet in
 * het profiel staat komt uit `filamentStandaard` (scripts/profielen.mjs leest het uit een slice met één filament).
 */
export const PER_FILAMENT = [
  'activate_air_filtration', 'additional_cooling_fan_speed', 'additional_fan_full_speed_layer',
  'chamber_temperatures', 'circle_compensation_speed', 'close_additional_fan_first_x_layers',
  'close_fan_the_first_x_layers', 'complete_print_exhaust_fan_speed', 'cool_plate_temp',
  'cool_plate_temp_initial_layer', 'cooling_perimeter_transition_distance', 'cooling_slowdown_logic',
  'counter_coef_1', 'counter_coef_2', 'counter_coef_3', 'counter_limit_max', 'counter_limit_min', 'diameter_limit',
  'during_print_exhaust_fan_speed', 'eng_plate_temp', 'eng_plate_temp_initial_layer', 'fan_cooling_layer_time',
  'fan_max_speed', 'fan_min_speed', 'filament_adaptive_volumetric_speed', 'filament_adhesiveness_category',
  'filament_bridge_speed', 'filament_change_length', 'filament_colour', 'filament_cooling_before_tower',
  'filament_cost', 'filament_density', 'filament_dev_ams_drying_ams_limitations',
  'filament_dev_ams_drying_heat_distortion_temperature', 'filament_dev_ams_drying_temperature',
  'filament_dev_ams_drying_time', 'filament_dev_chamber_drying_bed_temperature', 'filament_dev_chamber_drying_time',
  'filament_dev_drying_cooling_temperature', 'filament_dev_drying_softening_temperature', 'filament_diameter',
  'filament_enable_overhang_speed', 'filament_end_gcode', 'filament_extruder_compatibility',
  'filament_extruder_variant', 'filament_flow_ratio', 'filament_flush_temp', 'filament_flush_temp_fast',
  'filament_flush_volumetric_speed', 'filament_ids', 'filament_is_support', 'filament_long_retractions_when_cut',
  'filament_map', 'filament_map_2', 'filament_max_volumetric_speed', 'filament_metal_stickiness',
  'filament_minimal_purge_on_wipe_tower', 'filament_nozzle_map', 'filament_overhang_1_4_speed',
  'filament_overhang_2_4_speed', 'filament_overhang_3_4_speed', 'filament_overhang_4_4_speed',
  'filament_overhang_totally_speed', 'filament_pre_cooling_temperature', 'filament_pre_cooling_temperature_nc',
  'filament_preheat_temperature_delta', 'filament_prime_volume', 'filament_prime_volume_nc', 'filament_printable',
  'filament_ramming_travel_time', 'filament_ramming_travel_time_nc', 'filament_ramming_volumetric_speed',
  'filament_ramming_volumetric_speed_nc', 'filament_retract_length_nc', 'filament_retraction_distances_when_cut',
  'filament_scarf_gap', 'filament_scarf_height', 'filament_scarf_length', 'filament_scarf_seam_type',
  'filament_self_index', 'filament_settings_id', 'filament_shrink', 'filament_soluble', 'filament_start_gcode',
  'filament_tower_interface_pre_extrusion_dist', 'filament_tower_interface_pre_extrusion_length',
  'filament_tower_interface_print_temp', 'filament_tower_interface_purge_volume', 'filament_tower_ironing_area',
  'filament_type', 'filament_velocity_adaptation_factor', 'filament_vendor', 'filament_volume_map',
  'full_fan_speed_layer', 'hole_coef_1', 'hole_coef_2', 'hole_coef_3', 'hole_limit_max', 'hole_limit_min',
  'hot_plate_temp', 'hot_plate_temp_initial_layer', 'impact_strength_z', 'long_retractions_when_ec',
  'no_slow_down_for_cooling_on_outwalls', 'nozzle_temperature', 'nozzle_temperature_initial_layer',
  'nozzle_temperature_range_high', 'nozzle_temperature_range_low', 'overhang_fan_speed', 'overhang_fan_threshold',
  'override_process_overhang_speed', 'pre_start_fan_time', 'reduce_fan_stop_start_freq', 'required_nozzle_HRC',
  'retraction_distances_when_ec', 'slow_down_for_layer_cooling', 'slow_down_layer_time', 'slow_down_min_speed',
  'supertack_plate_temp', 'supertack_plate_temp_initial_layer', 'temperature_vitrification', 'textured_plate_temp',
  'textured_plate_temp_initial_layer', 'volumetric_speed_coefficients',
];

/** De keuzes van de leerkracht als instellingen. */
export function keuzes(profiel, { kwaliteit = 'standaard', steun = false, rand = false }) {
  const k = {
    enable_support: steun ? '1' : '0',
    support_type: 'tree(auto)',
    brim_type: rand ? 'outer_only' : 'no_brim',
    brim_width: '5',
  };
  // De plaat bepaalt de bedtemperatuur. Bambu: de structuurplaat (PEI) die bij A1, A1 mini, P1S en P2S hoort.
  // Andere merken: 'High Temp Plate' = hot_plate_temp, de PLA-temperatuur voor een gewone PEI- of glasplaat
  // (zonder deze keuze nemen de kern en OrcaSlicer de koude plaat: 35 °C, te koud voor PLA).
  k.curr_bed_type = profiel.soort === 'bambu' ? 'Textured PEI Plate' : 'High Temp Plate';
  return k;
}

/**
 * De filamenten van het project (slots 1..n). Zonder `filamenten` of met één: één filament zoals altijd.
 * filamenten: [{kleur: '#RRGGBB', type?: 'PLA'}]
 */
const slots = (opties) => (Array.isArray(opties.filamenten) && opties.filamenten.length > 1 ? opties.filamenten : null);

/** Instellingen voor meer kleuren (alleen als er meer dan één slot is). */
function meerKleur(opties) {
  const k = {};
  if (opties.spoelInVulling) k.flush_into_infill = '1';
  // De positie van de prime tower: wat de plaat ervoor vrijhoudt (src/plaat.js › toren).
  if (opties.toren) {
    k.wipe_tower_x = [getal(opties.toren.x)];
    k.wipe_tower_y = [getal(opties.toren.y)];
  }
  return k;
}

export function projectInstellingen(profiel, opties) {
  const kw = opties.kwaliteit === 'fijn' ? 'fijn' : 'standaard';
  const fs = slots(opties);
  if (profiel.soort === 'bambu') {
    const p = profiel.presets;
    if (!fs)
      return {
        printer_settings_id: p.machine,
        print_settings_id: p[kw],
        filament_settings_id: [p.filament],
        filament_colour: ['#F2F2F2'],
        filament_type: ['PLA'],
        ...keuzes(profiel, opties),
      };
    return {
      printer_settings_id: p.machine,
      print_settings_id: p[kw],
      filament_settings_id: fs.map(() => p.filament),
      filament_colour: fs.map((f) => f.kleur.toUpperCase()),
      filament_type: fs.map((f) => f.type || 'PLA'),
      ...keuzes(profiel, opties),
      ...meerKleur(opties),
    };
  }
  const c = {
    ...profiel.instelling[kw],
    ...keuzes(profiel, opties),
    // Zo herkent de kern een volledige instelling (zoals Bambu Studio die in elk project schrijft).
    inherits_group: ['', '', ''],
    different_settings_to_system: ['', '', ''],
  };
  if (!fs) return c;
  // Elke lijst per filament herhalen voor elk slot (alle slots hetzelfde PLA, met hun eigen kleur).
  const std = profiel.filamentStandaard || {};
  for (const s of new Set([...PER_FILAMENT, ...(profiel.filamentSleutels || [])])) {
    const een = Array.isArray(c[s]) ? c[s] : c[s] == null ? std[s] : [c[s]];
    if (een?.length) c[s] = fs.flatMap(() => een);
  }
  // OrcaSlicer's prime_volume (één getal) vertaalt de kern naar filament_prime_volume: dan klopt de lengte niet meer.
  delete c.prime_volume;
  // OrcaSlicer zet wanden en vulling vast op filament 1; 0 = het filament van het onderdeel (zoals Bambu Studio).
  for (const k of ['wall_filament', 'sparse_infill_filament', 'solid_infill_filament']) c[k] = '0';
  // Bambu Studio schrijft deze twee met printer + proces + één per filament.
  c.inherits_group = ['', ...fs.map(() => ''), ''];
  c.different_settings_to_system = ['', ...fs.map(() => ''), ''];
  c.filament_self_index = fs.map((_, i) => String(i + 1));
  c.filament_map = fs.map(() => '1');
  c.filament_colour = fs.map((f) => f.kleur.toUpperCase());
  c.filament_type = fs.map((f) => f.type || 'PLA');
  Object.assign(c, meerKleur(opties));
  return c;
}

/** Het paint_color van Bambu Studio voor een hele driehoek in filament n (TriangleSelector::serialize). */
export function verfCode(n) {
  if (!n) return '';
  if (n === 1) return '4';
  if (n === 2) return '8';
  return (n - 3).toString(16).toUpperCase() + 'C';
}

/** Een mesh als 3MF-object: hoekpunten samenvoegen (een gesloten mesh is nodig voor een goede slice). */
function meshXml(id, t, verf) {
  const v = [], tr = [];
  const kaart = new Map();
  const idx = new Uint32Array(t.length / 3);
  for (let j = 0; j < t.length; j += 3) {
    const k = `${Math.round(t[j] * 1e4)},${Math.round(t[j + 1] * 1e4)},${Math.round(t[j + 2] * 1e4)}`;
    let n = kaart.get(k);
    if (n === undefined) {
      n = kaart.size;
      kaart.set(k, n);
      v.push(`<vertex x="${getal(t[j])}" y="${getal(t[j + 1])}" z="${getal(t[j + 2])}"/>`);
    }
    idx[j / 3] = n;
  }
  for (let j = 0; j < idx.length; j += 3) {
    const [a, b, c] = [idx[j], idx[j + 1], idx[j + 2]];
    if (a === b || b === c || a === c) continue;
    const p = verf ? verfCode(verf[j / 3]) : '';
    tr.push(`<triangle v1="${a}" v2="${b}" v3="${c}"${p ? ` paint_color="${p}"` : ''}/>`);
  }
  return `<object id="${id}" type="model"><mesh><vertices>${v.join('')}</vertices><triangles>${tr.join('')}</triangles></mesh></object>`;
}

/**
 * stukken: [{id, naam, model: {tri (rond 0,0, onderkant z=0)}, x, y, rot, delen?}]
 *   delen (meerkleurig): [{tri, slot (1..n), verf?: Uint8Array met per driehoek een slot (0 = slot van het deel)}]
 *   zonder delen: het hele model in `slot` (standaard 1).
 * Geeft de 3MF als Uint8Array.
 */
export function maakProject(stukken, profiel, opties = {}) {
  const objecten = [], items = [], instellingen = [];
  const meer = !!slots(opties);
  let id = 1;
  stukken.forEach((st) => {
    const delen = meer && st.delen?.length ? st.delen : [{ tri: st.model.tri, slot: meer ? st.slot || 1 : 1 }];
    const onderdelen = delen.map((d, i) => {
      const meshId = id++;
      objecten.push(meshXml(meshId, d.tri, meer ? d.verf : null));
      return { meshId, slot: d.slot || 1, naam: delen.length > 1 ? `${st.naam} ${i + 1}` : st.naam };
    });
    const objId = id++;
    objecten.push(`<object id="${objId}" name="${esc(st.naam)}" type="model"><components>${onderdelen.map((o) => `<component objectid="${o.meshId}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>`).join('')}</components></object>`);
    const a = ((st.rot || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    items.push(`<item objectid="${objId}" transform="${[c, s, 0, -s, c, 0, 0, 0, 1, st.x, st.y, 0].map(getal).join(' ')}" printable="1"/>`);
    instellingen.push({ objId, naam: st.naam, onderdelen, slot: onderdelen[0].slot });
  });
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">
 <metadata name="Application">BambuStudio-02.08.02.61</metadata>
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <metadata name="Title">${esc(opties.titel || 'Printopdracht')}</metadata>
 <resources>${objecten.join('')}</resources>
 <build>${items.join('')}</build>
</model>`;
  const ms = `<?xml version="1.0" encoding="UTF-8"?>
<config>
${instellingen.map((o) => ` <object id="${o.objId}">
  <metadata key="name" value="${esc(o.naam)}"/>
  <metadata key="extruder" value="${o.slot}"/>
${o.onderdelen.map((d) => `  <part id="${d.meshId}" subtype="normal_part">
   <metadata key="name" value="${esc(d.naam)}"/>
   <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>${meer && o.onderdelen.length > 1 ? `
   <metadata key="extruder" value="${d.slot}"/>` : ''}
  </part>`).join('\n')}
 </object>`).join('\n')}
 <plate>
  <metadata key="plater_id" value="1"/>
  <metadata key="plater_name" value=""/>
  <metadata key="locked" value="false"/>
${instellingen.map((o) => `  <model_instance>
   <metadata key="object_id" value="${o.objId}"/>
   <metadata key="instance_id" value="0"/>
  </model_instance>`).join('\n')}
 </plate>
</config>`;
  const bestanden = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
 <Default Extension="png" ContentType="image/png"/>
 <Default Extension="config" ContentType="text/xml"/>
</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`),
    '3D/3dmodel.model': strToU8(model),
    'Metadata/model_settings.config': strToU8(ms),
    'Metadata/project_settings.config': strToU8(JSON.stringify(projectInstellingen(profiel, opties), null, 2)),
  };
  return zipSync(bestanden, { level: 6 });
}
