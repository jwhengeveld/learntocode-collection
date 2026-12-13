// De printplaat: waar elk ontwerp ligt, of het botst of buiten de plaat valt, en automatisch schikken.
// Een stuk: {id, naam, hull: [[x,y]...] (rond 0,0), hoog, x, y, rot (graden)}. Het bed: {min:[x,y], max:[x,y],
// uitsluiten: [[x0,y0,x1,y1]...]} in de coördinaten van de printer. Zonder browser-API's (ook in de test).

export function draai(hull, rot) {
  const a = (rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return hull.map(([x, y]) => [x * c - y * s, x * s + y * c]);
}
export const vormOpPlaat = (st) => draai(st.hull, st.rot || 0).map(([x, y]) => [x + st.x, y + st.y]);

function grenzen(p) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of p) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

/** Liggen twee convexe veelhoeken minstens `gat` mm uit elkaar? (scheidende-as-toets; voorzichtig bij hoeken) */
export function uitElkaar(a, b, gat) {
  for (const p of [a, b])
    for (let i = 0; i < p.length; i++) {
      const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length];
      let nx = y2 - y1, ny = x1 - x2;
      const l = Math.hypot(nx, ny);
      if (l < 1e-9) continue;
      nx /= l;
      ny /= l;
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const [x, y] of a) {
        const d = x * nx + y * ny;
        if (d < amin) amin = d;
        if (d > amax) amax = d;
      }
      for (const [x, y] of b) {
        const d = x * nx + y * ny;
        if (d < bmin) bmin = d;
        if (d > bmax) bmax = d;
      }
      if (amax + gat <= bmin || bmax + gat <= amin) return true;
    }
  return false;
}

/** Rand die een ontwerp nodig heeft rondom (brim) en de afstand tussen ontwerpen. */
export const marges = (rand) => ({ rand: rand ? 5 : 0, gat: rand ? 4 : 3 });

/**
 * Kijkt elk stuk na. Uitkomst per id: {buiten: bool, botst: [ids], ok: bool}.
 * `rand`: brim aan (5 mm rondom moet ook op de plaat passen, en tussen twee ontwerpen moet ruimte zijn).
 */
export function controleer(stukken, bed, { rand = false } = {}) {
  const { rand: r, gat } = marges(rand);
  const vormen = stukken.map(vormOpPlaat);
  const uit = {};
  stukken.forEach((st, i) => {
    const [x0, y0, x1, y1] = grenzen(vormen[i]);
    let buiten = x0 - r < bed.min[0] - 1e-6 || y0 - r < bed.min[1] - 1e-6 || x1 + r > bed.max[0] + 1e-6 || y1 + r > bed.max[1] + 1e-6;
    for (const [ux0, uy0, ux1, uy1] of bed.uitsluiten || []) {
      const rect = [[ux0, uy0], [ux1, uy0], [ux1, uy1], [ux0, uy1]];
      if (!uitElkaar(vormen[i], rect, r)) buiten = true;
    }
    if (st.hoog != null && bed.hoog != null && st.hoog > bed.hoog) buiten = true;
    uit[st.id] = { buiten, botst: [], ok: true };
  });
  for (let i = 0; i < stukken.length; i++)
    for (let j = i + 1; j < stukken.length; j++)
      if (!uitElkaar(vormen[i], vormen[j], gat + 2 * r)) {
        uit[stukken[i].id].botst.push(stukken[j].id);
        uit[stukken[j].id].botst.push(stukken[i].id);
      }
  for (const id in uit) uit[id].ok = !uit[id].buiten && !uit[id].botst.length;
  return uit;
}

/**
 * Zet zoveel mogelijk stukken op de plaat, rond het midden, zonder overlap. De grootste eerst. Stukken die vast
 * liggen (`vast: true`, of al geplaatst en goed) blijven staan als `houd` waar is.
 * Geeft {geplaatst: [stuk met x, y, rot], over: [stuk]} terug.
 */
export function schik(stukken, bed, { rand = false, stap = 2, houd = [] } = {}) {
  const { rand: r, gat } = marges(rand);
  const cx = (bed.min[0] + bed.max[0]) / 2, cy = (bed.min[1] + bed.max[1]) / 2;
  const geplaatst = houd.map((s) => ({ ...s }));
  const over = [];
  const opp = (st) => {
    const [x0, y0, x1, y1] = grenzen(st.hull);
    return (x1 - x0) * (y1 - y0);
  };
  const volgorde = [...stukken].sort((a, b) => opp(b) - opp(a));
  // Kandidaten: een raster over de plaat, dichtst bij het midden eerst.
  const plekken = [];
  for (let x = bed.min[0]; x <= bed.max[0]; x += stap) for (let y = bed.min[1]; y <= bed.max[1]; y += stap) plekken.push([x, y, (x - cx) ** 2 + (y - cy) ** 2]);
  plekken.sort((a, b) => a[2] - b[2]);
  for (const st of volgorde) {
    if (st.hoog != null && bed.hoog != null && st.hoog > bed.hoog) {
      over.push(st);
      continue;
    }
    let beste = null;
    for (const rot of [st.rot || 0, (st.rot || 0) + 90]) {
      const vorm = draai(st.hull, rot);
      const [hx0, hy0, hx1, hy1] = grenzen(vorm);
      for (const [x, y, d] of plekken) {
        if (beste && d >= beste.d) break;
        // bij het schikken 2 mm van de rand blijven (klemmen, veeglijn); zelf slepen mag tot de rand
        const rr = r + 2;
        if (x + hx0 - rr < bed.min[0] || y + hy0 - rr < bed.min[1] || x + hx1 + rr > bed.max[0] || y + hy1 + rr > bed.max[1]) continue;
        const kand = { ...st, x, y, rot };
        if (controleerEen(kand, geplaatst, bed, r, gat)) {
          beste = { d, kand };
          break;
        }
      }
    }
    if (beste) geplaatst.push(beste.kand);
    else over.push(st);
  }
  return { geplaatst, over };
}

function controleerEen(kand, anderen, bed, r, gat) {
  const v = vormOpPlaat(kand);
  for (const [ux0, uy0, ux1, uy1] of bed.uitsluiten || []) if (!uitElkaar(v, [[ux0, uy0], [ux1, uy0], [ux1, uy1], [ux0, uy1]], r)) return false;
  for (const a of anderen) if (!uitElkaar(v, vormOpPlaat(a), gat + 2 * r)) return false;
  return true;
}

/**
 * De plek van de prime tower bij meer kleuren: achteraan links, zoals Bambu Studio hem zet (de uitgesloten hoek van
 * X1/P1 ligt vooraan links). Geeft {x, y} (linksonder van de toren, voor wipe_tower_x/y) en `vak`: wat de plaat ervoor
 * vrijhoudt [x0, y0, x1, y1], met de rand van de toren (3 mm) en wat speling, want de toren wordt dieper bij meer spoelen.
 */
export function torenPlek(bed, breed = 35) {
  const diep = breed + 10;
  const x = bed.min[0] + 15, y = bed.max[1] - 12 - diep;
  return { x, y, breed, vak: [x - 5, y - 5, x + breed + 5, y + diep + 5] };
}
