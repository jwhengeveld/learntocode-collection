// Modellen inlezen (STL binair en tekst, 3MF) en de vorm op de plaat bepalen. Zonder browser-API's: draait ook in
// een worker en in Node (de test). Eigen code, AGPL-3.0 zoals de rest van deze map.
import { unzipSync, strFromU8 } from 'fflate';

/** Een model: {naam, tri: Float32Array (9 getallen per driehoek), min: [x,y,z], max: [x,y,z]}. */
export function leesModel(data, naam = 'model') {
  const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
  const soort = /\.3mf$/i.test(naam) || (u8[0] === 0x50 && u8[1] === 0x4b) ? '3mf' : 'stl';
  const tri = soort === '3mf' ? lees3MF(u8) : leesSTL(u8);
  if (!tri.length) throw new Error(`${naam}: er staat geen vorm in dit bestand`);
  return metGrenzen({ naam: naam.replace(/\.(stl|3mf)$/i, ''), tri });
}

export function metGrenzen(m) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const t = m.tri;
  for (let i = 0; i < t.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const v = t[i + k];
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  m.min = min;
  m.max = max;
  return m;
}

function leesSTL(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length >= 84) {
    const n = dv.getUint32(80, true);
    if (84 + n * 50 === u8.length) {
      const tri = new Float32Array(n * 9);
      for (let i = 0; i < n; i++) {
        const o = 84 + i * 50 + 12;
        for (let k = 0; k < 9; k++) tri[i * 9 + k] = dv.getFloat32(o + k * 4, true);
      }
      return tri;
    }
  }
  const tekst = strFromU8(u8);
  const getallen = [];
  const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;
  let m;
  while ((m = re.exec(tekst))) getallen.push(+m[1], +m[2], +m[3]);
  return new Float32Array(getallen.length - (getallen.length % 9)).map((_, i) => getallen[i]);
}

/* ---- 3MF: alle build-items met hun transformaties (ook componenten en losse modelbestanden) ---- */
const attrs = (s) => {
  const o = {};
  for (const m of s.matchAll(/([\w:]+)="([^"]*)"/g)) o[m[1]] = m[2];
  return o;
};
const EENHEID = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };
const matrix = (s) => {
  if (!s) return [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  const a = s.trim().split(/\s+/).map(Number);
  return a.length === 12 ? a : [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
};
// 3MF-matrix (rijvector): x' = x*m0 + y*m3 + z*m6 + m9
const keer = (a, b) => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  a[9] * b[0] + a[10] * b[3] + a[11] * b[6] + b[9], a[9] * b[1] + a[10] * b[4] + a[11] * b[7] + b[10], a[9] * b[2] + a[10] * b[5] + a[11] * b[8] + b[11],
];

function lees3MF(u8) {
  const zip = unzipSync(u8, { filter: (f) => /\.model$/i.test(f.name) || /\.rels$/i.test(f.name) });
  const modellen = {};
  for (const [pad, b] of Object.entries(zip)) if (/\.model$/i.test(pad)) modellen['/' + pad.replace(/^\//, '')] = strFromU8(b);
  const hoofd = Object.keys(modellen).find((p) => /^\/3D\/3dmodel\.model$/i.test(p)) || Object.keys(modellen)[0];
  if (!hoofd) throw new Error('geen 3D-model in dit 3MF-bestand');
  const objecten = {}; // pad -> id -> {mesh?: {v, t}, comps: [{pad, id, m}]}
  const eenheid = {};
  for (const [pad, xml] of Object.entries(modellen)) {
    const u = /<model\b[^>]*\bunit="(\w+)"/.exec(xml);
    eenheid[pad] = EENHEID[u?.[1] ?? 'millimeter'] ?? 1;
    const per = (objecten[pad] = {});
    for (const om of xml.matchAll(/<object\b([^>]*)>([\s\S]*?)<\/object>/g)) {
      const a = attrs(om[1]);
      const o = { comps: [] };
      const mesh = /<mesh>([\s\S]*?)<\/mesh>/.exec(om[2]);
      if (mesh) {
        const v = [], t = [];
        for (const vm of mesh[1].matchAll(/<vertex\b([^>]*)\/?>/g)) {
          const va = attrs(vm[1]);
          v.push(+va.x, +va.y, +va.z);
        }
        for (const tm of mesh[1].matchAll(/<triangle\b([^>]*)\/?>/g)) {
          const ta = attrs(tm[1]);
          t.push(+ta.v1, +ta.v2, +ta.v3);
        }
        o.mesh = { v, t };
      }
      for (const cm of om[2].matchAll(/<component\b([^>]*)\/?>/g)) {
        const ca = attrs(cm[1]);
        o.comps.push({ pad: ca['p:path'] || pad, id: ca.objectid, m: matrix(ca.transform) });
      }
      per[a.id] = o;
    }
  }
  const uit = [];
  const voegToe = (pad, id, m, diep) => {
    if (diep > 16) return;
    const o = objecten[pad]?.[id];
    if (!o) return;
    const s = eenheid[pad];
    if (o.mesh) {
      const { v, t } = o.mesh;
      for (let i = 0; i < t.length; i++) {
        const j = t[i] * 3;
        const x = v[j] * s, y = v[j + 1] * s, z = v[j + 2] * s;
        uit.push(x * m[0] + y * m[3] + z * m[6] + m[9], x * m[1] + y * m[4] + z * m[7] + m[10], x * m[2] + y * m[5] + z * m[8] + m[11]);
      }
    }
    for (const c of o.comps) voegToe(c.pad, c.id, keer(c.m, m), diep + 1);
  };
  const build = /<build\b[^>]*>([\s\S]*?)<\/build>/.exec(modellen[hoofd]);
  for (const im of (build?.[1] ?? '').matchAll(/<item\b([^>]*)\/?>/g)) {
    const a = attrs(im[1]);
    if (a.printable === '0') continue;
    voegToe(hoofd, a.objectid, matrix(a.transform), 0);
  }
  return new Float32Array(uit);
}

/* ---- de vorm van boven: de convexe omhullende van alle punten (genoeg om te schikken en botsingen te zien) ---- */
export function omhullende(tri) {
  const pts = [];
  const gezien = new Set();
  for (let i = 0; i < tri.length; i += 3) {
    const x = Math.round(tri[i] * 10) / 10, y = Math.round(tri[i + 1] * 10) / 10;
    const k = x + ',' + y;
    if (!gezien.has(k)) {
      gezien.add(k);
      pts.push([x, y]);
    }
  }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const kruis = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const onder = [], boven = [];
  for (const p of pts) {
    while (onder.length >= 2 && kruis(onder[onder.length - 2], onder[onder.length - 1], p) <= 0) onder.pop();
    onder.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (boven.length >= 2 && kruis(boven[boven.length - 2], boven[boven.length - 1], p) <= 0) boven.pop();
    boven.push(p);
  }
  return onder.slice(0, -1).concat(boven.slice(0, -1));
}

/** Het model zo verschoven dat het midden van de grenzen op (0,0) ligt en de onderkant op z = 0. */
export function centreer(m) {
  const cx = (m.min[0] + m.max[0]) / 2, cy = (m.min[1] + m.max[1]) / 2, cz = m.min[2];
  const t = new Float32Array(m.tri.length);
  for (let i = 0; i < t.length; i += 3) {
    t[i] = m.tri[i] - cx;
    t[i + 1] = m.tri[i + 1] - cy;
    t[i + 2] = m.tri[i + 2] - cz;
  }
  return metGrenzen({ naam: m.naam, tri: t });
}

/** Volume in mm³ (gesloten vorm). */
export function volume(tri) {
  let v = 0;
  for (let i = 0; i < tri.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = tri.subarray(i, i + 9);
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return Math.abs(v / 6);
}
