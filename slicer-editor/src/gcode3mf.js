// Een printklaar Bambu-bestand (.gcode.3mf), zoals Bambu Studio het schrijft bij "Export plate sliced file"
// (src/libslic3r/Format/bbs_3mf.cpp, v02.08.02.61: SaveStrategy::SkipModel | WithGcode). Wat erin staat:
//   [Content_Types].xml, _rels/.rels                    met de plaatjes als thumbnail-relaties
//   3D/3dmodel.model                                    zonder geometrie (SkipModel)
//   Metadata/plate_1.gcode                              de G-code
//   Metadata/plate_1.gcode.md5                          MD5 van de G-code, 32 hoofdletters-hex
//   Metadata/model_settings.config                      de plaat: gcode_file, thumbnail_file, ...
//   Metadata/_rels/model_settings.config.rels           relatie naar de G-code (type .../2021/gcode)
//   Metadata/slice_info.config                          printermodel, tijd, gewicht, filament, objecten
//   Metadata/project_settings.config                    de instellingen (JSON)
//   Metadata/plate_1.json                               grenzen per object (voor "object overslaan")
//   Metadata/plate_1.png, plate_1_small.png, plate_no_light_1.png, top_1.png, pick_1.png   (als ze er zijn)
import { zipSync, strToU8 } from 'fflate';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * @param {object} a
 *   gcode      Uint8Array
 *   info       de slice_info van de rekenkern (prediction, weight, printer_model_id, filaments, objects, ...)
 *   instellingen  object voor project_settings.config
 *   plaatjes   {plate_1.png?, plate_1_small.png?} als Uint8Array (PNG)
 *   objecten   [{id, naam, bbox: [x0,y0,x1,y1], oppervlak}] voor plate_1.json
 *   laaghoogte, spuitkop, bedType, kleur, eersteFilament (0-based: het eerste filament in de G-code)
 */
/**
 * De modelcode van een Bambu-printer (17-12-2026, op een echte P2S: "Fout 0500-4037: het vooringestelde apparaatmodel
 * in het slice-bestand is incompatibel met het huidige apparaatmodel"). De rekenkern geeft in `printer_model_id` de
 * naam ("Bambu Lab P2S"), maar Bambu Studio en de firmware gebruiken de code uit het machineprofiel (`model_id` in
 * BBL/machine/Bambu Lab <model>.json). Onbekend: wat de kern gaf.
 */
export const BAMBU_MODEL_ID = {
  'Bambu Lab A1 mini': 'N1',
  'Bambu Lab A1': 'N2S',
  'Bambu Lab P1S': 'C12',
  'Bambu Lab P1P': 'C11',
  'Bambu Lab X1 Carbon': 'BL-P001',
  'Bambu Lab P2S': 'N7',
  'Bambu Lab H2S': 'O1S',
};
export const modelIdVan = (naam) => BAMBU_MODEL_ID[naam] ?? naam ?? '';

/*
 * slice_info.config volgt Bambu Studio's `_add_slice_info_config_file_to_archive` (bbs_3mf.cpp), ook de velden voor
 * één spuitkop (18-12-2026): extruder_type en nozzle_volume_type (0 = Direct Drive, Standard, zoals in het CONFIG-blok
 * van de G-code), enable_filament_dynamic_map en has_filament_switcher, en per filament group_id, nozzle_diameter en
 * volume_type. Met de lijst filamenten kiest de leerkracht op de printer zelf ("Pas het filament aan") welke spoel of
 * welk AMS-slot elk filament krijgt.
 */
export function maakGcode3mf(a) {
  const si = a.info || {};
  const md5 = md5hex(a.gcode).toUpperCase();
  const png = a.plaatjes || {};
  const heeftPng = !!png['plate_1.png'];
  const f = (si.filaments && si.filaments[0]) || {};
  const sliceInfo = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <header>
    <header_item key="X-BBL-Client-Type" value="slicer"/>
    <header_item key="X-BBL-Client-Version" value="02.08.02.61"/>
  </header>
  <plate>
    <metadata key="index" value="1"/>
    <metadata key="extruder_type" value="0"/>
    <metadata key="nozzle_volume_type" value="0"/>
    <metadata key="printer_model_id" value="${esc(modelIdVan(si.printer_model_id))}"/>
    <metadata key="nozzle_diameters" value="${esc(si.nozzle_diameters ?? a.spuitkop ?? '0.4')}"/>
    <metadata key="timelapse_type" value="0"/>
    <metadata key="prediction" value="${esc(si.prediction ?? '0')}"/>
    <metadata key="weight" value="${esc(si.weight ?? '0')}"/>
    <metadata key="pause_count" value="0"/>
    <metadata key="first_layer_time" value="${esc(si.first_layer_time ?? '0')}"/>
    <metadata key="outside" value="${si.outside ? 'true' : 'false'}"/>
    <metadata key="support_used" value="${si.support_used ? 'true' : 'false'}"/>
    <metadata key="label_object_enabled" value="${si.label_object_enabled ? 'true' : 'false'}"/>
    <metadata key="support_material_on_wipe_tower" value="false"/>
    <metadata key="enable_filament_dynamic_map" value="false"/>
    <metadata key="has_filament_switcher" value="false"/>
    <metadata key="filament_maps" value="${esc((si.filament_maps || [1]).join(' '))}"/>
${(si.objects || []).map((o) => `    <object identify_id="${esc(o.identify_id)}" name="${esc(o.name)}" skipped="${o.skipped ? 'true' : 'false'}" />`).join('\n')}
${(si.filaments || []).map((x) => `    <filament id="${esc(x.id)}" tray_info_idx="${esc(x.tray_info_idx ?? '')}" type="${esc(x.type ?? 'PLA')}" color="${esc(x.color ?? '#FFFFFF')}" used_m="${Number(x.used_m ?? 0).toFixed(2)}" used_g="${Number(x.used_g ?? 0).toFixed(2)}" group_id="0" nozzle_diameter="${Number(si.nozzle_diameters ?? a.spuitkop ?? 0.4).toFixed(2)}" volume_type="Standard" used_for_object="${x.used_for_object === false ? 'false' : 'true'}" used_for_support="${x.used_for_support ? 'true' : 'false'}" total_load_time="${Number(x.total_load_time ?? 0)}" total_unload_time="${Number(x.total_unload_time ?? 0)}" />`).join('\n')}
${(si.warnings || []).map((w) => `    <warning msg="${esc(w.msg)}" level="${esc(w.level)}" error_code ="${esc(w.error_code)}"  />`).join('\n')}
  </plate>
</config>
`;
  const plaatMeta = [
    ['plater_id', '1'], ['plater_name', ''], ['locked', 'false'], ['gcode_file', 'Metadata/plate_1.gcode'],
    ...(heeftPng ? [['thumbnail_file', 'Metadata/plate_1.png'], ['thumbnail_no_light_file', 'Metadata/plate_no_light_1.png'], ['top_file', 'Metadata/top_1.png'], ['pick_file', 'Metadata/pick_1.png']] : []),
    ['pattern_bbox_file', 'Metadata/plate_1.json'],
  ];
  const modelSettings = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <plate>
${plaatMeta.map(([k, v]) => `    <metadata key="${k}" value="${esc(v)}"/>`).join('\n')}
  </plate>
</config>
`;
  const objecten = a.objecten || [];
  const alles = objecten.reduce((b, o) => (b ? [Math.min(b[0], o.bbox[0]), Math.min(b[1], o.bbox[1]), Math.max(b[2], o.bbox[2]), Math.max(b[3], o.bbox[3])] : o.bbox.slice()), null) || [0, 0, 0, 0];
  const plateJson = {
    bbox_all: alles,
    bbox_objects: objecten.map((o, i) => ({ area: o.oppervlak ?? 0, bbox: o.bbox, id: (si.objects?.[i]?.identify_id) ?? i + 1, layer_height: a.laaghoogte ?? 0.2, name: o.naam })),
    bed_type: a.bedType ?? 'textured_plate',
    // zoals Bambu Studio: de gebruikte filamenten (id vanaf 0) met hun kleur, en het eerste filament
    filament_colors: si.filaments?.length ? si.filaments.map((x) => x.color ?? '#FFFFFF') : [f.color ?? a.kleur ?? '#F2F2F2'],
    filament_ids: si.filaments?.length ? si.filaments.map((x) => Number(x.id) - 1) : [0],
    first_extruder: a.eersteFilament ?? (si.filaments?.length ? Number(si.filaments[0].id) - 1 : 0),
    is_seq_print: false,
    nozzle_diameter: Number(si.nozzle_diameters ?? a.spuitkop ?? 0.4),
    version: 2,
  };
  const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
${heeftPng ? ` <Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>
 <Relationship Target="/Metadata/plate_1.png" Id="rel-4" Type="http://schemas.bambulab.com/package/2021/cover-thumbnail-middle"/>
 <Relationship Target="/Metadata/plate_1_small.png" Id="rel-5" Type="http://schemas.bambulab.com/package/2021/cover-thumbnail-small"/>
` : ''}</Relationships>
`;
  const nu = new Date().toISOString().slice(0, 10);
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">
 <metadata name="Application">BambuStudio-02.08.02.61</metadata>
 <metadata name="BambuStudio:3mfVersion">1</metadata>
 <metadata name="CreationDate">${nu}</metadata>
 <metadata name="ModificationDate">${nu}</metadata>
 <metadata name="Title">${esc(a.titel ?? '')}</metadata>
 <resources>
 </resources>
 <build/>
</model>
`;
  const bestanden = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
 <Default Extension="png" ContentType="image/png"/>
 <Default Extension="gcode" ContentType="text/x.gcode"/>
</Types>
`),
    '_rels/.rels': strToU8(rels),
    '3D/3dmodel.model': strToU8(model),
    'Metadata/plate_1.gcode': [a.gcode, { level: 6 }],
    'Metadata/plate_1.gcode.md5': strToU8(md5),
    'Metadata/model_settings.config': strToU8(modelSettings),
    'Metadata/_rels/model_settings.config.rels': strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Target="/Metadata/plate_1.gcode" Id="rel-1" Type="http://schemas.bambulab.com/package/2021/gcode"/>
</Relationships>
`),
    'Metadata/slice_info.config': strToU8(sliceInfo),
    'Metadata/project_settings.config': strToU8(JSON.stringify(a.instellingen || {}, null, 4)),
    'Metadata/plate_1.json': strToU8(JSON.stringify(plateJson)),
  };
  if (heeftPng) {
    bestanden['Metadata/plate_1.png'] = [png['plate_1.png'], { level: 0 }];
    bestanden['Metadata/plate_no_light_1.png'] = [png['plate_1.png'], { level: 0 }];
    bestanden['Metadata/top_1.png'] = [png['top_1.png'] || png['plate_1.png'], { level: 0 }];
    bestanden['Metadata/pick_1.png'] = [png['pick_1.png'] || png['plate_1.png'], { level: 0 }];
    bestanden['Metadata/plate_1_small.png'] = [png['plate_1_small.png'] || png['plate_1.png'], { level: 0 }];
  }
  return zipSync(bestanden, { level: 6 });
}

/* ---- MD5 (RFC 1321), voor plate_1.gcode.md5 ---- */
const K = new Uint32Array(64).map((_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);
const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
export function md5hex(data) {
  const u8 = data instanceof Uint8Array ? data : strToU8(String(data));
  const n = u8.length;
  const blokken = ((n + 8) >>> 6) + 1;
  const w = new Uint32Array(blokken * 16);
  const volle = n >>> 2;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  for (let i = 0; i < volle; i++) w[i] = dv.getUint32(i * 4, true);
  for (let i = volle * 4; i < n; i++) w[i >> 2] |= u8[i] << ((i % 4) * 8);
  w[n >> 2] |= 0x80 << ((n % 4) * 8);
  w[blokken * 16 - 2] = (n * 8) >>> 0;
  w[blokken * 16 - 1] = Math.floor(n / 0x20000000);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let o = 0; o < w.length; o += 16) {
    let a = a0, b = b0, c = c0, d = d0;
    for (let i = 0; i < 64; i++) {
      let f, g;
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const t = d;
      d = c;
      c = b;
      const x = (a + f + K[i] + w[o + g]) >>> 0;
      b = (b + ((x << S[i]) | (x >>> (32 - S[i])))) >>> 0;
      a = t;
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  return [a0, b0, c0, d0].map((v) => [0, 8, 16, 24].map((s) => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
}
