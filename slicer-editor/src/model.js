// Modellen inlezen (STL binair en tekst, 3MF) en de vorm op de plaat bepalen. Zonder browser-API's: draait ook in
// een worker en in Node (de test). Eigen code, AGPL-3.0 zoals de rest van deze map.
import { unzipSync, strFromU8 } from 'fflate';
import { t as tekst } from './talen.js';

/**
 * Een model: {naam, tri: Float32Array (9 getallen per driehoek), min: [x,y,z], max: [x,y,z]}, en uit een 3MF met
 * kleuren ook: kleuren: [{kleur: '#RRGGBB', naam?, nr?}], kleur: Uint8Array (per driehoek een index in kleuren, 255 =
 * geen kleur), deel: Uint16Array (per driehoek het onderdeel: elk mesh-object in de build telt als een deel).
 */
export function leesModel(data, naam = 'model') {
  const u8 = data instanceof Uint8Array ? data : new Uint8Array(data);
  const soort = /\.3mf$/i.test(naam) || (u8[0] === 0x50 && u8[1] === 0x4b) ? '3mf' : 'stl';
  const m = soort === '3mf' ? lees3MF(u8) : { tri: leesSTL(u8) };
  if (!m.tri.length) throw new Error(tekst('geenVorm', { naam }));
  return metGrenzen({ ...m, naam: naam.replace(/\.(stl|3mf)$/i, '') });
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

/* Kleuren: '#RGB', '#RRGGBB' of '#RRGGBBAA' -> '#RRGGBB' (hoofdletters). */
const hex = (c) => {
  let h = String(c || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3,4}$/i.test(h)) h = h.slice(0, 3).replace(/./g, (x) => x + x);
  return /^[0-9a-f]{6}/i.test(h) ? '#' + h.slice(0, 6).toUpperCase() : null;
};
/* paint_color van Bambu Studio voor een hele (niet opgedeelde) driehoek: '4' = 1, '8' = 2, 'xC' = x + 3. */
const verf = (s) => {
  if (!s) return 0;
  if (s === '4') return 1;
  if (s === '8') return 2;
  const m = /^([0-9A-F])C$/i.exec(s);
  return m ? parseInt(m[1], 16) + 3 : 0;
};

function lees3MF(u8) {
  const zip = unzipSync(u8, { filter: (f) => /\.model$/i.test(f.name) || /\.rels$/i.test(f.name) || /^Metadata\/(model_settings\.config|project_settings\.config|filamenten\.json)$/i.test(f.name) });
  const modellen = {};
  for (const [pad, b] of Object.entries(zip)) if (/\.model$/i.test(pad)) modellen['/' + pad.replace(/^\//, '')] = strFromU8(b);
  const hoofd = Object.keys(modellen).find((p) => /^\/3D\/3dmodel\.model$/i.test(p)) || Object.keys(modellen)[0];
  if (!hoofd) throw new Error(tekst('geen3d'));
  /* De filamenten: Metadata/filamenten.json (3D-ontwerpen: [{nr, naam, kleur}]) of filament_colour uit een
     Bambu Studio-/OrcaSlicer-project. Index = filamentnummer - 1. */
  let filamenten = [];
  try {
    if (zip['Metadata/filamenten.json']) filamenten = JSON.parse(strFromU8(zip['Metadata/filamenten.json'])).map((f, i) => ({ nr: f.nr ?? i + 1, naam: f.naam, kleur: hex(f.kleur) }));
    else if (zip['Metadata/project_settings.config']) filamenten = (JSON.parse(strFromU8(zip['Metadata/project_settings.config'])).filament_colour || []).map((k, i) => ({ nr: i + 1, kleur: hex(k) }));
  } catch {
    filamenten = [];
  }
  /* model_settings.config: per object en per onderdeel (part id = id van het mesh-object) het filamentnummer. */
  const extruderObj = {}, extruderDeel = {};
  if (zip['Metadata/model_settings.config']) {
    const ms = strFromU8(zip['Metadata/model_settings.config']);
    for (const om of ms.matchAll(/<object\b([^>]*)>([\s\S]*?)<\/object>/g)) {
      const oid = attrs(om[1]).id;
      const zonderDelen = om[2].replace(/<part\b[\s\S]*?<\/part>/g, '');
      const e = /<metadata\s+key="extruder"\s+value="(\d+)"/.exec(zonderDelen);
      if (e) extruderObj[oid] = +e[1];
      for (const pm of om[2].matchAll(/<part\b([^>]*)>([\s\S]*?)<\/part>/g)) {
        const pe = /<metadata\s+key="extruder"\s+value="(\d+)"/.exec(pm[2]);
        if (pe && +pe[1] > 0) extruderDeel[attrs(pm[1]).id] = +pe[1];
      }
    }
  }
  const objecten = {}; // pad -> id -> {mesh?: {v, t, tp}, comps: [{pad, id, m}], pid, pindex}
  const groepen = {}; // pad -> id -> [kleur] (m:colorgroup en basematerials)
  const eenheid = {};
  for (const [pad, xml] of Object.entries(modellen)) {
    const u = /<model\b[^>]*\bunit="(\w+)"/.exec(xml);
    eenheid[pad] = EENHEID[u?.[1] ?? 'millimeter'] ?? 1;
    const gr = (groepen[pad] = {});
    for (const g of xml.matchAll(/<(?:\w+:)?colorgroup\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?colorgroup>/g))
      gr[attrs(g[1]).id] = [...g[2].matchAll(/<(?:\w+:)?color\b([^>]*)\/?>/g)].map((c) => hex(attrs(c[1]).color));
    for (const g of xml.matchAll(/<basematerials\b([^>]*)>([\s\S]*?)<\/basematerials>/g))
      gr[attrs(g[1]).id] = [...g[2].matchAll(/<base\b([^>]*)\/?>/g)].map((c) => hex(attrs(c[1]).displaycolor));
    const per = (objecten[pad] = {});
    for (const om of xml.matchAll(/<object\b([^>]*)>([\s\S]*?)<\/object>/g)) {
      const a = attrs(om[1]);
      const o = { comps: [], pid: a.pid, pindex: a.pindex != null ? +a.pindex : 0 };
      const mesh = /<mesh>([\s\S]*?)<\/mesh>/.exec(om[2]);
      if (mesh) {
        const v = [], t = [], tp = [];
        for (const vm of mesh[1].matchAll(/<vertex\b([^>]*)\/?>/g)) {
          const va = attrs(vm[1]);
          v.push(+va.x, +va.y, +va.z);
        }
        for (const tm of mesh[1].matchAll(/<triangle\b([^>]*)\/?>/g)) {
          const ta = attrs(tm[1]);
          t.push(+ta.v1, +ta.v2, +ta.v3);
          // per driehoek een kleur: pid/p1 (3MF-materialen) of paint_color (Bambu Studio, niet opgedeeld)
          tp.push(ta.p1 != null ? { pid: ta.pid ?? a.pid, p: +ta.p1 } : ta.paint_color ? { verf: verf(ta.paint_color) } : null);
        }
        o.mesh = { v, t, tp: tp.some(Boolean) ? tp : null };
      }
      for (const cm of om[2].matchAll(/<component\b([^>]*)\/?>/g)) {
        const ca = attrs(cm[1]);
        o.comps.push({ pad: ca['p:path'] || pad, id: ca.objectid, m: matrix(ca.transform) });
      }
      per[a.id] = o;
    }
  }
  const kleuren = []; // [{kleur, naam?, nr?}]
  const kleurIdx = (k, extra = {}) => {
    if (!k) return 255;
    let i = kleuren.findIndex((x) => x.kleur === k && (x.nr ?? null) === (extra.nr ?? null));
    if (i < 0 && extra.nr == null) i = kleuren.findIndex((x) => x.kleur === k);
    if (i < 0) {
      if (kleuren.length >= 254) return 255;
      i = kleuren.push({ kleur: k, ...extra }) - 1;
    }
    return i;
  };
  const vanFilament = (nr) => {
    const f = filamenten[nr - 1];
    return f?.kleur ? kleurIdx(f.kleur, { nr, ...(f.naam ? { naam: f.naam } : {}) }) : 255;
  };
  // een kleur uit een kleurgroep: met naam en nummer als hij bij een filament hoort
  const vanGroep = (pad, pid, p) => {
    const k = groepen[pad]?.[pid]?.[p] ?? null;
    const f = k && filamenten.find((x) => x.kleur === k);
    return kleurIdx(k, f ? { nr: f.nr, ...(f.naam ? { naam: f.naam } : {}) } : {});
  };
  const uit = [], kl = [], dl = [];
  let deelNr = 0;
  const voegToe = (pad, id, m, diep, ouder) => {
    if (diep > 16) return;
    const o = objecten[pad]?.[id];
    if (!o) return;
    const s = eenheid[pad];
    if (o.mesh) {
      const { v, t, tp } = o.mesh;
      // de kleur van dit deel: onderdeel in model_settings, anders het object (pid of extruder), anders de ouder
      let basis = 255;
      if (extruderDeel[id]) basis = vanFilament(extruderDeel[id]);
      if (basis === 255 && o.pid != null) basis = vanGroep(pad, o.pid, o.pindex);
      if (basis === 255 && extruderObj[id]) basis = vanFilament(extruderObj[id]);
      if (basis === 255) basis = ouder;
      const nr = deelNr++;
      for (let i = 0; i < t.length; i++) {
        const j = t[i] * 3;
        const x = v[j] * s, y = v[j + 1] * s, z = v[j + 2] * s;
        uit.push(x * m[0] + y * m[3] + z * m[6] + m[9], x * m[1] + y * m[4] + z * m[7] + m[10], x * m[2] + y * m[5] + z * m[8] + m[11]);
        if (i % 3 === 0) {
          const d = tp?.[i / 3];
          kl.push(d ? (d.verf != null ? (d.verf ? vanFilament(d.verf) : basis) : vanGroep(pad, d.pid, d.p)) : basis);
          dl.push(nr);
        }
      }
    }
    let ouderKleur = ouder;
    if (o.pid != null) ouderKleur = vanGroep(pad, o.pid, o.pindex);
    else if (extruderObj[id]) ouderKleur = vanFilament(extruderObj[id]);
    for (const c of o.comps) voegToe(c.pad, c.id, keer(c.m, m), diep + 1, ouderKleur);
  };
  const build = /<build\b[^>]*>([\s\S]*?)<\/build>/.exec(modellen[hoofd]);
  for (const im of (build?.[1] ?? '').matchAll(/<item\b([^>]*)\/?>/g)) {
    const a = attrs(im[1]);
    if (a.printable === '0') continue;
    voegToe(hoofd, a.objectid, matrix(a.transform), 0, 255);
  }
  const uitkomst = { tri: new Float32Array(uit) };
  if (kleuren.length && kl.some((k) => k !== 255)) {
    uitkomst.kleuren = kleuren;
    uitkomst.kleur = Uint8Array.from(kl);
    uitkomst.deel = Uint16Array.from(dl);
  }
  return uitkomst;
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

/**
 * Het model op een andere maat (1 = zoals ontworpen), in verhouding (17-12-2026). Een gecentreerd model blijft om het
 * midden en met de onderkant op z = 0. Kleuren en delen horen per driehoek en blijven gelijk.
 */
export function geschaald(m, s) {
  if (s === 1) return m;
  const t = new Float32Array(m.tri.length);
  for (let i = 0; i < t.length; i++) t[i] = m.tri[i] * s;
  return metGrenzen({ ...m, tri: t });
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
  return metGrenzen({ ...m, tri: t });
}

/**
 * De kleuren die een model gebruikt: [{index, kleur, naam?, nr?, driehoeken}], gesorteerd op filamentnummer en dan op
 * hoe vaak. Leeg als het model geen kleuren heeft.
 */
export function gebruikteKleuren(m) {
  if (!m.kleur) return [];
  const tel = new Map();
  for (const k of m.kleur) if (k !== 255) tel.set(k, (tel.get(k) || 0) + 1);
  return [...tel].map(([index, driehoeken]) => ({ index, ...m.kleuren[index], driehoeken }))
    .sort((a, b) => (a.nr ?? 99) - (b.nr ?? 99) || b.driehoeken - a.driehoeken);
}

/**
 * De delen voor een meerkleurig project (src/project.js): per deel van het model de driehoeken, met het slot van zijn
 * kleur; een deel met meer kleuren (een samengevoegde vorm) krijgt per driehoek een slot (verf).
 * slotVan: kleurindex -> slot (1..n). Zonder kleuren: één deel in `slotZonder`.
 */
export function delenVoorSlots(m, slotVan, slotZonder = 1) {
  const s = (k) => (k === 255 ? slotZonder : slotVan(k) || slotZonder);
  if (!m.kleur) return [{ tri: m.tri, slot: slotZonder }];
  const per = new Map();
  for (let i = 0; i < m.deel.length; i++) {
    const d = m.deel[i];
    if (!per.has(d)) per.set(d, []);
    per.get(d).push(i);
  }
  const delen = [];
  for (const lijst of per.values()) {
    const tri = new Float32Array(lijst.length * 9);
    const sl = new Uint8Array(lijst.length);
    const tel = new Map();
    lijst.forEach((t, j) => {
      tri.set(m.tri.subarray(t * 9, t * 9 + 9), j * 9);
      sl[j] = s(m.kleur[t]);
      tel.set(sl[j], (tel.get(sl[j]) || 0) + 1);
    });
    const hoofd = [...tel].sort((a, b) => b[1] - a[1])[0][0];
    const een = tel.size === 1;
    delen.push({ tri, slot: hoofd, ...(een ? {} : { verf: sl.map((x) => (x === hoofd ? 0 : x)) }) });
  }
  // Delen met dezelfde enkele kleur samen in één onderdeel (minder onderdelen, zelfde uitkomst). Volgorde: het
  // grootste eerst; waar onderdelen overlappen wint bij de kern het latere, dus een naam in een plaatje blijft zichtbaar.
  const samen = new Map(), uit = [], gemengd = [];
  for (const d of delen) {
    if (d.verf) {
      gemengd.push(d);
      continue;
    }
    if (!samen.has(d.slot)) samen.set(d.slot, []);
    samen.get(d.slot).push(d.tri);
  }
  for (const [slot, tris] of samen) {
    const n = tris.reduce((a, t) => a + t.length, 0), tri = new Float32Array(n);
    let o = 0;
    for (const t of tris) {
      tri.set(t, o);
      o += t.length;
    }
    uit.push({ tri, slot, mm3: volume(tri) });
  }
  uit.sort((a, b) => b.mm3 - a.mm3);
  return uit.map(({ tri, slot }) => ({ tri, slot })).concat(gemengd);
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
