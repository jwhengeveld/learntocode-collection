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
export function sleutelhanger({ L = 60, B = 40, D = 10, r = 4, n = 96 } = {}) {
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
  return stl(t);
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
