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
 * Zet zoveel mogelijk stukken op de plaat zonder overlap, de grootste eerst. Stukken in `houd` blijven liggen.
 * Eerst rond het midden; past dan niet alles, dan ook vanuit elke hoek, rij voor rij (20-12-2026: met het grootste
 * in het midden bleef er soms geen plek over, vier blokjes van 70 mm pasten zo niet op de A1 mini). Wat het meeste
 * kwijt kan wint; een schikking vanuit een hoek schuift daarna als groep naar het midden, zover het kan.
 * Geeft {geplaatst: [stuk met x, y, rot], over: [stuk]} terug.
 */
export function schik(stukken, bed, { rand = false, stap = 2, houd = [] } = {}) {
  const begin = Date.now();
  const cx = (bed.min[0] + bed.max[0]) / 2, cy = (bed.min[1] + bed.max[1]) / 2;
  const punten = [];
  for (let x = bed.min[0]; x <= bed.max[0]; x += stap) for (let y = bed.min[1]; y <= bed.max[1]; y += stap) punten.push([x, y]);
  const opMidden = punten.map(([x, y]) => [x, y, (x - cx) ** 2 + (y - cy) ** 2]).sort((a, b) => a[2] - b[2]);
  let beste = schikLangs(stukken, bed, rand, houd, opMidden);
  if (!beste.over.length) return beste;
  const b = bed.max[0] - bed.min[0];
  for (const [hx, hy] of [[bed.min[0], bed.min[1]], [bed.max[0], bed.min[1]], [bed.min[0], bed.max[1]], [bed.max[0], bed.max[1]]]) {
    if (Date.now() - begin > 1500) break; // een volle plaat met een hele klas: niet blijven zoeken, de pagina hangt dan
    // rij voor rij vanuit de hoek: eerst langs y, dan langs x (de rij telt zwaarder dan de plek in de rij)
    const plekken = punten.map(([x, y]) => [x, y, Math.abs(y - hy) * b * 4 + Math.abs(x - hx)]).sort((p, q) => p[2] - q[2]);
    const uit = schikLangs(stukken, bed, rand, houd, plekken, beste.over.length);
    if (uit && uit.geplaatst.length > beste.geplaatst.length) {
      beste = naarMidden(uit, houd.length, bed, rand);
      if (!beste.over.length) break;
    }
  }
  return beste;
}

/**
 * Eén schikking: elk stuk (grootste eerst) op de eerste plek uit `plekken` waar het past, recht of een kwartslag.
 * Met `maxOver`: geeft null zodra er zoveel stukken over zijn (dan kan deze schikking niet meer winnen).
 */
function schikLangs(stukken, bed, rand, houd, plekken, maxOver = Infinity) {
  const { rand: r, gat } = marges(rand);
  const geplaatst = houd.map((s) => ({ ...s }));
  const over = [];
  const opp = (st) => {
    const [x0, y0, x1, y1] = grenzen(st.hull);
    return (x1 - x0) * (y1 - y0);
  };
  const volgorde = [...stukken].sort((a, b) => opp(b) - opp(a));
  // bij het schikken 2 mm van de rand blijven (klemmen, veeglijn); zelf slepen mag tot de rand
  const rr = r + 2;
  // Een stuk met dezelfde vorm als een dat al niet paste, past ook niet (er komt alleen bij): niet opnieuw zoeken.
  const pastNiet = new Set();
  const sleutel = (st) => (st.rot || 0) + ':' + st.hull.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join(' ');
  for (const st of volgorde) {
    if ((st.hoog != null && bed.hoog != null && st.hoog > bed.hoog) || pastNiet.has(sleutel(st))) {
      over.push(st);
      if (over.length >= maxOver) return null;
      continue;
    }
    let beste = null, blokker = null;
    for (const rot of [st.rot || 0, (st.rot || 0) + 90]) {
      const vorm = draai(st.hull, rot);
      const [hx0, hy0, hx1, hy1] = grenzen(vorm);
      for (const [x, y, d] of plekken) {
        if (beste && d >= beste.d) break;
        if (x + hx0 - rr < bed.min[0] || y + hy0 - rr < bed.min[1] || x + hx1 + rr > bed.max[0] || y + hy1 + rr > bed.max[1]) continue;
        const v = vorm.map(([px, py]) => [px + x, py + y]), g = [hx0 + x, hy0 + y, hx1 + x, hy1 + y];
        // wat de vorige plek blokkeerde, blokkeert de volgende meestal ook: dat eerst
        if (blokker && !pastHier(v, g, [blokker], bed, r, gat)) continue;
        if (pastHier(v, g, geplaatst, bed, r, gat, (a) => (blokker = a))) {
          beste = { d, kand: { ...st, x, y, rot } };
          break;
        }
      }
    }
    if (beste) geplaatst.push(beste.kand);
    else {
      over.push(st);
      pastNiet.add(sleutel(st));
      if (over.length >= maxOver) return null;
    }
  }
  return { geplaatst, over };
}

/** Schuift de nieuw geplaatste stukken samen naar het midden van de plaat, zo ver als kan (heel, ¾, ½ of ¼ van de weg). */
function naarMidden({ geplaatst, over }, nVast, bed, rand) {
  const { rand: r, gat } = marges(rand);
  const vast = geplaatst.slice(0, nVast), nieuw = geplaatst.slice(nVast);
  if (!nieuw.length) return { geplaatst, over };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const st of nieuw) {
    const [a, b, c, d] = grenzen(vormOpPlaat(st));
    x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d);
  }
  const dx = (bed.min[0] + bed.max[0]) / 2 - (x0 + x1) / 2, dy = (bed.min[1] + bed.max[1]) / 2 - (y0 + y1) / 2;
  const rr = r + 2;
  for (const f of [1, 0.75, 0.5, 0.25]) {
    const sx = Math.round(dx * f), sy = Math.round(dy * f);
    if (x0 + sx - rr < bed.min[0] || y0 + sy - rr < bed.min[1] || x1 + sx + rr > bed.max[0] || y1 + sy + rr > bed.max[1]) continue;
    const verschoven = nieuw.map((st) => ({ ...st, x: st.x + sx, y: st.y + sy }));
    if (verschoven.every((st) => controleerEen(st, vast, bed, r, gat))) return { geplaatst: [...vast, ...verschoven], over };
  }
  return { geplaatst, over };
}

// De vorm op de plaat en zijn grenzen per geplaatst stuk onthouden: controleerEen draait duizenden keren per schikking.
const vormCache = new WeakMap();
function vormEnGrenzen(st) {
  let v = vormCache.get(st);
  if (!v || v.x !== st.x || v.y !== st.y || v.rot !== st.rot) {
    const vorm = vormOpPlaat(st);
    v = { x: st.x, y: st.y, rot: st.rot, vorm, g: grenzen(vorm) };
    vormCache.set(st, v);
  }
  return v;
}

function controleerEen(kand, anderen, bed, r, gat) {
  const v = vormOpPlaat(kand);
  return pastHier(v, grenzen(v), anderen, bed, r, gat);
}

/** Past vorm `v` (al op de plaat, met grenzen `g`) naast `anderen` en buiten de uitgesloten vakken? */
function pastHier(v, [x0, y0, x1, y1], anderen, bed, r, gat, botsMet = null) {
  for (const [ux0, uy0, ux1, uy1] of bed.uitsluiten || []) if (!uitElkaar(v, [[ux0, uy0], [ux1, uy0], [ux1, uy1], [ux0, uy1]], r)) return false;
  const afstand = gat + 2 * r;
  for (const a of anderen) {
    const { vorm, g } = vormEnGrenzen(a);
    // ver genoeg uit elkaar volgens de rechthoeken eromheen: dan zeker ook de vormen zelf
    if (x1 + afstand <= g[0] || g[2] + afstand <= x0 || y1 + afstand <= g[1] || g[3] + afstand <= y0) continue;
    if (!uitElkaar(v, vorm, afstand)) {
      if (botsMet) botsMet(a);
      return false;
    }
  }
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
