// Maakt van de ontwerpen op de plaat een Bambu Studio-project (3MF) dat de rekenkern slicet:
//   3D/3dmodel.model                 elk ontwerp een object, op zijn plek op de plaat (transform)
//   Metadata/model_settings.config   namen en de plaat met alle ontwerpen
//   Metadata/project_settings.config Bambu: alleen de presetnamen plus wat de leerkracht koos (de kern lost de rest
//                                    op); andere merken: de volledige instelling (dan slicet de kern hem zoals hij is).
import { zipSync, strToU8 } from 'fflate';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const getal = (x) => (Math.abs(x) < 1e-9 ? '0' : String(Math.round(x * 1e5) / 1e5));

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

export function projectInstellingen(profiel, opties) {
  const kw = opties.kwaliteit === 'fijn' ? 'fijn' : 'standaard';
  if (profiel.soort === 'bambu') {
    const p = profiel.presets;
    return {
      printer_settings_id: p.machine,
      print_settings_id: p[kw],
      filament_settings_id: [p.filament],
      filament_colour: ['#F2F2F2'],
      filament_type: ['PLA'],
      ...keuzes(profiel, opties),
    };
  }
  return {
    ...profiel.instelling[kw],
    ...keuzes(profiel, opties),
    // Zo herkent de kern een volledige instelling (zoals Bambu Studio die in elk project schrijft).
    inherits_group: ['', '', ''],
    different_settings_to_system: ['', '', ''],
  };
}

/**
 * stukken: [{id, naam, model: {tri (rond 0,0, onderkant z=0)}, x, y, rot}]
 * Geeft de 3MF als Uint8Array.
 */
export function maakProject(stukken, profiel, opties = {}) {
  const objecten = [], items = [], instellingen = [];
  stukken.forEach((st, i) => {
    const meshId = 2 * i + 1, objId = 2 * i + 2;
    const t = st.model.tri;
    const v = [], tr = [];
    // Hoekpunten samenvoegen (een gesloten mesh is nodig voor een goede slice).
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
      tr.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
    }
    objecten.push(`<object id="${meshId}" type="model"><mesh><vertices>${v.join('')}</vertices><triangles>${tr.join('')}</triangles></mesh></object>`);
    objecten.push(`<object id="${objId}" name="${esc(st.naam)}" type="model"><components><component objectid="${meshId}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/></components></object>`);
    const a = ((st.rot || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    items.push(`<item objectid="${objId}" transform="${[c, s, 0, -s, c, 0, 0, 0, 1, st.x, st.y, 0].map(getal).join(' ')}" printable="1"/>`);
    instellingen.push({ objId, meshId, naam: st.naam });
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
  <metadata key="extruder" value="1"/>
  <part id="${o.meshId}" subtype="normal_part">
   <metadata key="name" value="${esc(o.naam)}"/>
   <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>
  </part>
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
