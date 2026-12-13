// Testmodellen, zelf gemaakt: een kubus en een sleutelhanger met gat (binaire STL), en een 3MF met twee delen
// zoals de 3D-editor (DabbleCAD) die schrijft: losse objecten zonder transform.
import { zipSync, strToU8 } from 'fflate';

export function stl(driehoeken) {
  const b = Buffer.alloc(84 + driehoeken.length * 50);
  b.write('testmodel', 0);
  b.writeUInt32LE(driehoeken.length, 80);
  driehoeken.forEach((t, i) => {
    const o = 84 + i * 50;
    const [a, c, d] = t;
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    [n[0] / l, n[1] / l, n[2] / l, ...a, ...c, ...d].forEach((x, k) => b.writeFloatLE(x, o + k * 4));
  });
  return b;
}

/** Een balk van x0..x1, y0..y1, z0..z1 als 12 driehoeken (naar buiten gericht). */
export function balk(x0, y0, z0, x1, y1, z1) {
  const p = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return f.map((t) => t.map((i) => p[i]));
}

export const kubus = (z = 20) => stl(balk(0, 0, 0, z, z, z));

/**
 * Sleutelhanger: een stadionvorm (lengte L, breedte B, dikte D) met een rond gat (straal r) in de ene ronde kant.
 * Ring-triangulatie vanuit het midden van het gat (de buitenvorm is convex, dus elke straal snijdt hem één keer).
 */
export function sleutelhanger(o = {}) {
  return stl(sleutelhangerDriehoeken(o));
}
export function sleutelhangerDriehoeken({ L = 60, B = 40, D = 10, r = 4, n = 96 } = {}) {
  const R = B / 2;
  const gx = R, gy = R; // midden van het gat = midden van de linker halve cirkel
  const binnen = [], buiten = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, dx = Math.cos(a), dy = Math.sin(a);
    binnen.push([gx + r * dx, gy + r * dy]);
    buiten.push(straal(gx, gy, dx, dy, L, B));
  }
  const t = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [bi, bj, ui, uj] = [binnen[i], binnen[j], buiten[i], buiten[j]];
    // boven (z = D) en onder (z = 0)
    t.push([[...bi, D], [...ui, D], [...uj, D]], [[...bi, D], [...uj, D], [...bj, D]]);
    t.push([[...bi, 0], [...uj, 0], [...ui, 0]], [[...bi, 0], [...bj, 0], [...uj, 0]]);
    // buitenwand en gatwand
    t.push([[...ui, 0], [...uj, 0], [...uj, D]], [[...ui, 0], [...uj, D], [...ui, D]]);
    t.push([[...bi, 0], [...bi, D], [...bj, D]], [[...bi, 0], [...bj, D], [...bj, 0]]);
  }
  return t;
}

// Snijpunt van een straal vanuit (gx, gy) met de stadionvorm: rechthoek R..L-R met halve cirkels (straal R) links en rechts.
function straal(gx, gy, dx, dy, L, B) {
  const R = B / 2;
  let tmax = Infinity;
  // de rechte kanten y = 0 en y = B, alleen tussen x = R en x = L - R
  for (const yk of [0, B]) {
    if (Math.abs(dy) < 1e-12) continue;
    const t = (yk - gy) / dy;
    const x = gx + t * dx;
    if (t > 0 && x >= R - 1e-9 && x <= L - R + 1e-9) tmax = Math.min(tmax, t);
  }
  for (const [cx, kant] of [[R, -1], [L - R, 1]]) {
    // |p + t d - c|^2 = R^2
    const ox = gx - cx, oy = gy - R;
    const b = ox * dx + oy * dy, c = ox * ox + oy * oy - R * R;
    const disc = b * b - c;
    if (disc < 0) continue;
    const t = -b + Math.sqrt(disc);
    const x = gx + t * dx;
    if (t > 0 && (kant < 0 ? x <= R + 1e-9 : x >= L - R - 1e-9)) tmax = Math.min(tmax, t);
  }
  return [gx + tmax * dx, gy + tmax * dy];
}

/** Een 3MF met twee delen (voet en toren), zoals DabbleCAD: twee objecten, twee items zonder transform. */
export function tweeDelen3MF() {
  const obj = (id, naam, tris) => {
    const v = [], t = [];
    for (const tri of tris) {
      t.push(`<triangle v1="${v.length}" v2="${v.length + 1}" v3="${v.length + 2}"/>`);
      for (const p of tri) v.push(`<vertex x="${p[0]}" y="${p[1]}" z="${p[2]}"/>`);
    }
    return `<object id="${id}" name="${naam}" type="model"><mesh><vertices>${v.join('')}</vertices><triangles>${t.join('')}</triangles></mesh></object>`;
  };
  const model = `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>${obj(2, 'voet', balk(40, 40, 0, 70, 60, 4))}${obj(3, 'toren', balk(50, 45, 4, 60, 55, 24))}</resources><build><item objectid="2"/><item objectid="3"/></build></model>`;
  return Buffer.from(zipSync({
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model': strToU8(model),
  }));
}

/* De klaskleuren van 3D-ontwerpen (standaard): wit, zwart, rood, blauw. */
export const KLASKLEUREN = [{ naam: 'wit', kleur: '#FFFFFF' }, { naam: 'zwart', kleur: '#1A1A1A' }, { naam: 'rood', kleur: '#E53935' }, { naam: 'blauw', kleur: '#1E88E5' }];

/**
 * Een 3MF zoals 3D-ontwerpen hem met kleuren schrijft (ontwerp-editor/src/kind.js › maak3MF): één object met per vorm
 * een onderdeel, m:colorgroup met de klaskleuren (pindex = filament - 1), model_settings.config met per onderdeel het
 * filament en Metadata/filamenten.json. delen: [{tris, filament (1..n)}]; gemengd: per driehoek een filament.
 */
export function ontwerp3MF(delen, { naam = 'sleutelhanger', filamenten = KLASKLEUREN, metKleur = true } = {}) {
  const objs = [], comps = [], parts = [];
  delen.forEach((d, i) => {
    const id = i + 2, v = [], t = [];
    d.tris.forEach((tri, j) => {
      const per = d.perDriehoek ? ` p1="${d.perDriehoek[j] - 1}"` : '';
      t.push(`<triangle v1="${v.length}" v2="${v.length + 1}" v3="${v.length + 2}"${per}/>`);
      for (const p of tri) v.push(`<vertex x="${p[0]}" y="${p[1]}" z="${p[2]}"/>`);
    });
    objs.push(`<object id="${id}" name="deel ${i + 1}" type="model"${metKleur ? ` pid="1" pindex="${d.filament - 1}"` : ''}><mesh><vertices>${v.join('')}</vertices><triangles>${t.join('')}</triangles></mesh></object>`);
    comps.push(`<component objectid="${id}"/>`);
    parts.push(`<part id="${id}" subtype="normal_part"><metadata key="name" value="deel ${i + 1}"/><metadata key="extruder" value="${d.filament}"/></part>`);
  });
  const hoofd = delen.length + 2;
  const groep = metKleur ? `<m:colorgroup id="1">${filamenten.map((f) => `<m:color color="${f.kleur}FF"/>`).join('')}</m:colorgroup>` : '';
  const model = `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"><metadata name="Application">DabbleCAD</metadata><resources>${groep}${objs.join('')}<object id="${hoofd}" name="${naam}" type="model"><components>${comps.join('')}</components></object></resources><build><item objectid="${hoofd}"/></build></model>`;
  const bestanden = {
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model': strToU8(model),
  };
  if (metKleur) {
    bestanden['Metadata/model_settings.config'] = strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<config><object id="${hoofd}"><metadata key="name" value="${naam}"/><metadata key="extruder" value="${delen[0].filament}"/>${parts.join('')}</object></config>`);
    bestanden['Metadata/filamenten.json'] = strToU8(JSON.stringify(filamenten.map((f, i) => ({ nr: i + 1, ...f }))));
  }
  return Buffer.from(zipSync(bestanden));
}

/** Sleutelhanger met naam in 3 kleuren: wit plaatje met gat, rode letters ("HI" in blokjes), blauwe stip. */
export function sleutelhangerNaam3MF(o = {}) {
  const plaat = sleutelhangerDriehoeken({ L: 70, B: 30, D: 3, r: 3.5, n: 64 });
  const letters = [
    ...balk(24, 7, 3, 26.5, 23, 5), ...balk(31, 7, 3, 33.5, 23, 5), ...balk(26.5, 14, 3, 31, 16, 5), // H
    ...balk(38, 7, 3, 40.5, 23, 5), // I
  ];
  const stip = balk(52, 12, 3, 58, 18, 5.5);
  return ontwerp3MF([{ tris: plaat, filament: 1 }, { tris: letters, filament: 3 }, { tris: stip, filament: 4 }], o);
}
