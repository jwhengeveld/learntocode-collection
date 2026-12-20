// De slicerpagina: ontwerpen links, de printplaat in het midden, printer en printen rechts.
// Alles blijft in de browser: de rekenkern (Bambu Studio's, als WebAssembly) draait in een worker, er gaat niets naar
// een server. Eigen code, AGPL-3.0 (zie bron.html).
import { leesModel, centreer, omhullende, volume, gebruikteKleuren, delenVoorSlots, geschaald } from './model.js';
import { controleer, schik, vormOpPlaat, draai, marges, torenPlek } from './plaat.js';
import { maakProject, projectInstellingen } from './project.js';
import { leesGcode } from './gcode.js';
import { maakGcode3mf } from './gcode3mf.js';
import { nabewerk } from './nabewerk.js';
import { PRINTERS, printerVan } from './printers.js';
import { bambuddyPaneel } from './bambuddy.js';

const $ = (id) => document.getElementById(id);
const OPSLAG = 'slicer.instellingen.v1';

const staat = {
  ontwerpen: [], // {id, naam, titel, model, hull, hoog, silhouet, opPlaat, x, y, rot, mm3, kleuren, koppel, eenSlot}
  // Meerkleurig: hoeveel sloten de filamentwisselaar heeft (0 = geen wisselaar: alles in één kleur) en wat erin zit.
  wisselSloten: 0,
  sloten: [], // [{kleur: '#RRGGBB', naam}] slot 1..n (index 0 = slot 1)
  printer: null, // uit printers.js
  profiel: null, // public/profielen/<id>.json
  gekozen: null,
  uitkomst: null, // {gcode, info, analyse, naam, soort}
  weergave: 'plaat',
  lagenIn3d: true, // het tabblad Lagen: in 3D (standaard) of van boven
  bezig: false,
};
let volgendId = 1;

/* ------------------------------------------------------------------ instellingen */
function leesOpslag() {
  try {
    return JSON.parse(localStorage.getItem(OPSLAG) || '{}');
  } catch {
    return {};
  }
}
function bewaarOpslag() {
  try {
    const oud = leesOpslag();
    const wissel = { ...(oud.wissel || {}) };
    if (staat.printer) wissel[staat.printer.id] = staat.wisselSloten;
    localStorage.setItem(OPSLAG, JSON.stringify({ printer: staat.printer?.id, ...opties(), wissel, sloten: staat.sloten }));
  } catch {}
}
function opties() {
  return {
    kwaliteit: document.querySelector('input[name=kwaliteit]:checked')?.value || 'standaard',
    steun: $('steun').checked,
    rand: $('rand').checked,
    spoelInVulling: $('spoel-vulling').checked,
    eenKleur: $('een-kleur').checked,
  };
}
function zetOpties(o = {}) {
  if (o.kwaliteit) for (const r of document.querySelectorAll('input[name=kwaliteit]')) r.checked = r.value === o.kwaliteit;
  if (o.steun != null) $('steun').checked = !!o.steun;
  if (o.rand != null) $('rand').checked = !!o.rand;
  if (o.spoelInVulling != null) $('spoel-vulling').checked = !!o.spoelInVulling;
  if (o.eenKleur != null) $('een-kleur').checked = !!o.eenKleur;
}

/* ------------------------------------------------------------------ printer */
function vulPrinters() {
  const sel = $('printer');
  const merken = [...new Set(PRINTERS.map((p) => p.merk))];
  for (const m of merken) {
    const g = document.createElement('optgroup');
    g.label = m;
    for (const p of PRINTERS.filter((x) => x.merk === m)) {
      const o = document.createElement('option');
      o.value = p.id;
      o.textContent = p.naam;
      g.appendChild(o);
    }
    sel.appendChild(g);
  }
}

async function kiesPrinter(id) {
  const p = printerVan(id) || PRINTERS[0];
  staat.printer = p;
  $('printer').value = p.id;
  $('printer-hulp').textContent = p.nietInBrowser || '';
  $('slice').disabled = !!p.nietInBrowser;
  if (p.nietInBrowser) {
    staat.profiel = { bed: { min: [0, 0], max: p.bed, hoog: p.hoog, uitsluiten: [] }, soort: 'geen' };
  } else {
    const r = await fetch(`profielen/${p.id}.json`);
    if (!r.ok) throw new Error('Het printerprofiel ontbreekt: ' + p.id);
    staat.profiel = await r.json();
  }
  zetWisselaar(leesOpslag().wissel?.[p.id]);
  const b = staat.profiel.bed;
  $('plaatmaat').textContent = `${p.naam}: plaat ${Math.round(b.max[0] - b.min[0])} × ${Math.round(b.max[1] - b.min[1])} mm, hoogte ${b.hoog} mm`;
  // Wat op de plaat lag: opnieuw schikken op de nieuwe plaat (de maat kan anders zijn).
  const op = staat.ontwerpen.filter((o) => o.opPlaat);
  if (op.length) zetAllesErop(op.map((o) => o.id), { stil: true });
  vervalUitkomst();
  bewaarOpslag();
  teken();
}

/** Het bed, met bij meer kleuren het vak van de prime tower erbij als plek waar geen ontwerp mag liggen. */
const bed = () => {
  const b = { ...staat.profiel.bed, uitsluiten: [...(staat.profiel.bed.uitsluiten || [])] };
  const t = toren();
  if (t) b.uitsluiten.push(t.vak);
  return b;
};
/** De prime tower: alleen als er echt in meer kleuren geprint wordt. */
function toren() {
  if (!staat.profiel || staat.profiel.soort === 'geen' || !meerKleuren()) return null;
  return torenPlek(staat.profiel.bed, staat.profiel.toren?.breed ?? 35);
}

/* ------------------------------------------------------------------ kleuren (filamentwisselaar) */
const wisselVan = (p = staat.printer) => p?.wissel || null;
/** De filamentwisselaar: aantal sloten (0 = geen). Standaard: aan voor printers die hem altijd hebben (CFS, MMU3). */
function zetWisselaar(sloten) {
  const w = wisselVan();
  const mag = w ? Array.from({ length: w.units }, (_, i) => (i + 1) * w.sloten) : [];
  let n = sloten == null ? (w?.aan ? w.sloten : 0) : Number(sloten);
  if (!mag.includes(n)) n = n > 0 && mag.length ? mag.filter((m) => m <= n).pop() || mag[0] : 0;
  staat.wisselSloten = n;
  const sel = $('wisselaar');
  sel.textContent = '';
  const optie = (v, t) => {
    const o = document.createElement('option');
    o.value = String(v);
    o.textContent = t;
    sel.appendChild(o);
  };
  optie(0, w ? 'Geen (één kleur)' : 'Geen (deze printer print in één kleur)');
  for (const m of mag) optie(m, m === w.sloten ? `${w.naam} (${m} sloten)` : `${m / w.sloten} × ${w.naam} (${m} sloten)`);
  sel.value = String(n);
  sel.disabled = !w;
  koppelAlles();
}
/** Hoe ver twee kleuren uit elkaar liggen (eenvoudig, gewogen RGB). */
function kleurAfstand(a, b) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r1, g1, b1] = p(a), [r2, g2, b2] = p(b);
  const r = (r1 + r2) / 2;
  return Math.sqrt((2 + r / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - r) / 256) * (b1 - b2) ** 2);
}
/**
 * Elke kleur van elk ontwerp een slot geven (wat de leerkracht zelf koos blijft). Dezelfde kleur = hetzelfde slot
 * (twee ontwerpen met hetzelfde rood delen een slot). Een nieuwe kleur gaat in een leeg slot, en als alle sloten vol
 * zijn in het slot met de kleur die er het dichtst bij ligt.
 */
function koppelAlles() {
  const n = staat.wisselSloten;
  if (!n) return;
  while (staat.sloten.length < n) staat.sloten.push(null);
  for (const o of staat.ontwerpen) {
    o.koppel ||= {};
    for (const k of o.kleuren || []) {
      const nu = o.koppel[k.index];
      if (nu && nu <= n) continue;
      let i = staat.sloten.findIndex((s, j) => j < n && s && s.kleur === k.kleur);
      if (i < 0) i = staat.sloten.findIndex((s, j) => j < n && !s);
      if (i < 0) {
        let best = Infinity;
        staat.sloten.slice(0, n).forEach((s, j) => {
          const d = kleurAfstand(s.kleur, k.kleur);
          if (d < best) {
            best = d;
            i = j;
          }
        });
      }
      if (!staat.sloten[i]) staat.sloten[i] = { kleur: k.kleur, naam: k.naam || '' };
      o.koppel[k.index] = i + 1;
    }
    if (o.eenSlot && o.eenSlot > n) o.eenSlot = null;
  }
}
/** Per ontwerp: welke sloten het gebruikt. */
/*
 * Print alles in één kleur (18-12-2026, de eigenaar): ook met een filamentwisselaar en ontwerpen in meer kleuren één
 * filament, zonder wissels en zonder prime tower. Op een Bambu kies je bij "Pas het filament aan" welke spoel.
 */
const eenKleur = () => Boolean(staat.wisselSloten) && $('een-kleur').checked;
function slotenVan(o) {
  if (!staat.wisselSloten || eenKleur()) return [1];
  if (o.eenSlot) return [o.eenSlot];
  if (!o.kleuren?.length) return [1];
  return [...new Set(o.kleuren.map((k) => o.koppel?.[k.index] || 1))];
}
/** Wordt er in meer dan één filament geprint (of in één ander slot dan 1)? */
function meerKleuren() {
  if (!staat.wisselSloten || eenKleur()) return false;
  const s = new Set(staat.ontwerpen.filter((o) => o.opPlaat).flatMap(slotenVan));
  return s.size > 1 || (s.size === 1 && !s.has(1));
}
const slotKleur = (i) => staat.sloten[i - 1]?.kleur || '#9E9E9E';
const slotNaam = (i) => staat.sloten[i - 1]?.naam || '';

function tekenKleuren() {
  const w = wisselVan(), n = staat.wisselSloten;
  const op = staat.ontwerpen.filter((o) => o.opPlaat);
  const metKleur = op.filter((o) => o.kleuren?.length > 1);
  const hulp = $('kleuren-hulp');
  if (!n) {
    hulp.textContent = metKleur.length
      ? `${metKleur.length === 1 ? 'Eén ontwerp heeft' : metKleur.length + ' ontwerpen hebben'} meer kleuren. ${w ? `Zonder ${w.naam} wordt` : 'Deze printer heeft geen filamentwisselaar: dan wordt'} alles in één kleur geprint (het filament dat erin zit).`
      : w ? `Heeft de printer een ${w.naam}? Kies hem hier, dan print hij de kleuren van de ontwerpen.` : 'Deze printer print in één kleur.';
  } else if (eenKleur()) {
    hulp.textContent = `Alles wordt in één kleur geprint: geen wissels en geen prime tower.${isBambu() ? ' Op de printer kies je bij "Pas het filament aan" welke spoel.' : ''}`;
  } else {
    hulp.textContent = `Wat zit er in elk slot? Klik op een kleur om hem te veranderen. Ontwerpen met dezelfde kleur delen een slot.${meerKleuren() ? ' Achter op de plaat komt een prime tower (om te spoelen bij elke wissel).' : ''}`;
  }
  $('een-kleur-rij').hidden = !n;
  // de sloten
  const ol = $('sloten');
  ol.textContent = '';
  ol.hidden = !n || eenKleur();
  const gebruikt = new Set(op.flatMap(slotenVan));
  for (let i = 1; i <= n; i++) {
    const li = document.createElement('li');
    li.className = gebruikt.has(i) ? 'gebruikt' : '';
    const nr = document.createElement('span');
    nr.className = 'nr';
    nr.textContent = w && w.sloten < n ? `${Math.ceil(i / w.sloten)}-${((i - 1) % w.sloten) + 1}` : String(i);
    nr.title = `Slot ${i}`;
    const kl = document.createElement('input');
    kl.type = 'color';
    kl.value = staat.sloten[i - 1]?.kleur?.toLowerCase() || '#9e9e9e';
    kl.setAttribute('aria-label', `Kleur van slot ${i}`);
    kl.addEventListener('change', () => {
      staat.sloten[i - 1] = { kleur: kl.value.toUpperCase(), naam: naam.value };
      vervalUitkomst();
      bewaarOpslag();
      teken();
    });
    const naam = document.createElement('input');
    naam.type = 'text';
    naam.placeholder = staat.sloten[i - 1] ? 'naam (bv. rood)' : 'leeg';
    naam.value = slotNaam(i);
    naam.maxLength = 24;
    naam.setAttribute('aria-label', `Naam van slot ${i}`);
    naam.addEventListener('change', () => {
      staat.sloten[i - 1] = { kleur: kl.value.toUpperCase(), naam: naam.value.trim() };
      bewaarOpslag();
      tekenKleuren();
    });
    li.append(nr, kl, naam);
    ol.appendChild(li);
  }
  // per ontwerp: kleur -> slot, of het hele ontwerp in één slot
  const div = $('kleur-ontwerpen');
  div.textContent = '';
  div.hidden = !n || !op.length || eenKleur();
  for (const o of op) {
    const blok = document.createElement('div');
    blok.className = 'kleur-ontwerp';
    const kop = document.createElement('div');
    kop.className = 'kop';
    kop.textContent = o.naam;
    const heel = document.createElement('select');
    heel.setAttribute('aria-label', `Hoe ${o.naam} printen`);
    const opt = (v, t) => {
      const x = document.createElement('option');
      x.value = v;
      x.textContent = t;
      heel.appendChild(x);
    };
    if (o.kleuren?.length) opt('', o.kleuren.length > 1 ? 'in zijn kleuren' : 'in zijn kleur');
    for (let i = 1; i <= n; i++) opt(String(i), `alles in slot ${i}${slotNaam(i) ? ` (${slotNaam(i)})` : ''}`);
    heel.value = o.eenSlot ? String(o.eenSlot) : o.kleuren?.length ? '' : '1';
    heel.addEventListener('change', () => {
      o.eenSlot = heel.value ? Number(heel.value) : null;
      vervalUitkomst();
      teken();
    });
    kop.appendChild(heel);
    blok.appendChild(kop);
    if (!o.eenSlot)
      for (const k of o.kleuren || []) {
        const rij = document.createElement('label');
        rij.className = 'kleur-rij';
        const vak = document.createElement('span');
        vak.className = 'vakje';
        vak.style.background = k.kleur;
        const t = document.createElement('span');
        t.textContent = k.naam || k.kleur;
        const sel = document.createElement('select');
        sel.setAttribute('aria-label', `Slot voor ${k.naam || k.kleur} in ${o.naam}`);
        for (let i = 1; i <= n; i++) {
          const x = document.createElement('option');
          x.value = String(i);
          x.textContent = `slot ${i}${slotNaam(i) ? ` (${slotNaam(i)})` : ''}`;
          sel.appendChild(x);
        }
        sel.value = String(o.koppel?.[k.index] || 1);
        sel.addEventListener('change', () => {
          o.koppel[k.index] = Number(sel.value);
          vervalUitkomst();
          teken();
        });
        rij.append(vak, t, sel);
        blok.appendChild(rij);
      }
    div.appendChild(blok);
  }
  $('vulling-rij').hidden = !meerKleuren();
}

/* ------------------------------------------------------------------ ontwerpen */
function voegToe({ id, naam, titel, data, soort }) {
  const bestandsnaam = /\.(stl|3mf)$/i.test(naam || '') ? naam : `${naam || 'ontwerp'}.${soort === 'stl' ? 'stl' : '3mf'}`;
  const model = centreer(leesModel(data, bestandsnaam));
  const o = {
    id: String(id ?? 'o' + volgendId++),
    naam: naam ? String(naam).replace(/\.(stl|3mf)$/i, '') : model.naam,
    titel: titel ? String(titel) : '',
    model,
    /* Het ontwerp zoals het binnenkwam, en de maat (1 = 100 %): `zetSchaal` maakt er een geschaald model van. */
    basis: model,
    schaal: 1,
    hull: omhullende(model.tri),
    hoog: model.max[2],
    mm3: volume(model.tri),
    kleuren: gebruikteKleuren(model),
    koppel: {},
    eenSlot: null,
    opPlaat: false,
    x: 0,
    y: 0,
    rot: 0,
  };
  o.silhouet = maakSilhouet(o.model);
  staat.ontwerpen = staat.ontwerpen.filter((x) => x.id !== o.id).concat(o);
  koppelAlles();
  return o;
}

/* ------------------------------------------------------------------ maat */
/*
 * Schalen (17-12-2026, de eigenaar: "dat je in de slicer ook kunt schalen zodat een ontwerp op de plaat past"): het
 * hele ontwerp groter of kleiner, in verhouding, om het midden en met de onderkant op de plaat. Alles daarna (de plaat,
 * het project, de kern) werkt met het geschaalde model.
 */
function zetSchaal(o, s) {
  s = Math.min(10, Math.max(0.05, Math.round(s * 100) / 100));
  if (s === o.schaal) return;
  o.schaal = s;
  o.model = geschaald(o.basis, s);
  o.hull = omhullende(o.model.tri);
  o.hoog = o.model.max[2];
  o.mm3 = volume(o.model.tri);
  o.silhouet = maakSilhouet(o.model);
  o.pastNiet = false;
  vervalUitkomst();
}
/** De grootste maat waarop het ontwerp op een lege plaat past (liggend of een kwartslag gedraaid), met wat ruimte. */
function grootstePassend(o) {
  const b = bed();
  const r = opties().rand ? 14 : 6;
  const bw = b.max[0] - b.min[0] - r, bh = b.max[1] - b.min[1] - r;
  const w = Math.max(1e-6, o.basis.max[0] - o.basis.min[0]), d = Math.max(1e-6, o.basis.max[1] - o.basis.min[1]), h = Math.max(1e-6, o.basis.max[2]);
  const vlak = Math.max(Math.min(bw / w, bh / d), Math.min(bw / d, bh / w));
  return Math.floor(Math.min(vlak, (b.hoog || Infinity) / h) * 0.97 * 100) / 100;
}
/* Zonder gekozen printer is er nog geen plaat om tegen te meten. */
const teGroot = (o) => Boolean(staat.profiel) && grootstePassend(o) < o.schaal;
/** Laat passen: kleiner tot het past; wat al past blijft zoals het is. */
function laatPassen(o) {
  zetSchaal(o, Math.min(o.schaal, grootstePassend(o)));
}

/** Het ontwerp van boven, eenmaal getekend (4 px per mm), zodat slepen vlot blijft. */
function maakSilhouet(m) {
  const S = 4;
  const w = Math.max(2, Math.ceil((m.max[0] - m.min[0]) * S) + 4), h = Math.max(2, Math.ceil((m.max[1] - m.min[1]) * S) + 4);
  const c = document.createElement('canvas');
  c.width = Math.min(w, 2400);
  c.height = Math.min(h, 2400);
  const k = Math.min(S, (c.width - 4) / Math.max(1e-6, m.max[0] - m.min[0]), (c.height - 4) / Math.max(1e-6, m.max[1] - m.min[1]));
  const g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2);
  g.scale(k, -k);
  // Boven- en onderkanten (normaal naar z) vullen: zo blijft een gat zichtbaar. Met kleuren: per kleur, van laag naar
  // hoog (wat hoger ligt, zoals een naam op een plaatje, komt erbovenop).
  const t = m.tri;
  const vlakken = [];
  for (let i = 0; i < t.length; i += 9) {
    const ux = t[i + 3] - t[i], uy = t[i + 4] - t[i + 1], vx = t[i + 6] - t[i], vy = t[i + 7] - t[i + 1];
    const nz = ux * vy - uy * vx;
    if (nz <= 0) continue; // alleen naar boven gerichte vlakken (van boven gezien)
    vlakken.push(i);
  }
  const kleurVan = (i) => {
    const k = m.kleur?.[i / 9];
    return k == null || k === 255 ? '#9fb3e0' : m.kleuren[k].kleur;
  };
  if (m.kleur) vlakken.sort((a, b) => t[a + 2] + t[a + 5] + t[a + 8] - (t[b + 2] + t[b + 5] + t[b + 8]));
  let kleur = null;
  for (const i of vlakken) {
    const kl = m.kleur ? kleurVan(i) : '#9fb3e0';
    if (kl !== kleur) {
      if (kleur) g.fill();
      kleur = kl;
      g.fillStyle = kl;
      g.strokeStyle = kl;
      g.beginPath();
    }
    g.moveTo(t[i], t[i + 1]);
    g.lineTo(t[i + 3], t[i + 4]);
    g.lineTo(t[i + 6], t[i + 7]);
    g.closePath();
  }
  if (kleur) g.fill();
  return { canvas: c, schaal: k };
}

function tekenLijst() {
  const ul = $('ontwerpen');
  ul.textContent = '';
  const uit = staat.controle || {};
  for (const o of staat.ontwerpen) {
    const li = document.createElement('li');
    li.dataset.id = o.id;
    li.className = (o.opPlaat ? 'op-plaat' : '') + (o.opPlaat && uit[o.id] && !uit[o.id].ok ? ' past-niet' : '') + (o.pastNiet ? ' past-niet' : '');
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const g = c.getContext('2d');
    const s = o.silhouet.canvas, k = Math.min(88 / s.width, 88 / s.height);
    g.drawImage(s, (96 - s.width * k) / 2, (96 - s.height * k) / 2, s.width * k, s.height * k);
    const tekst = document.createElement('div');
    const n = document.createElement('div');
    n.className = 'naam';
    n.textContent = o.naam;
    tekst.appendChild(n);
    if (o.titel) {
      const t = document.createElement('div');
      t.className = 'titel';
      t.textContent = o.titel;
      tekst.appendChild(t);
    }
    const st = document.createElement('div');
    st.className = 'stand';
    const maat = `${Math.round(o.model.max[0] - o.model.min[0])} × ${Math.round(o.model.max[1] - o.model.min[1])} × ${Math.round(o.hoog)} mm`;
    st.textContent = (o.opPlaat ? (uit[o.id] && !uit[o.id].ok ? waaromNiet(uit[o.id]) : 'op de plaat') : o.pastNiet ? 'past niet meer' : maat) + (o.schaal !== 1 ? ` · ${Math.round(o.schaal * 100)} %` : '');
    tekst.appendChild(st);
    /* Te groot voor de plaat: één knop die hem verkleint en erop zet. */
    if (!o.opPlaat && teGroot(o)) {
      const k = document.createElement('button');
      k.type = 'button';
      k.className = 'knop klein verklein';
      k.textContent = `Verklein tot ${Math.round(grootstePassend(o) * 100)} % zodat het past`;
      k.addEventListener('pointerdown', (e) => e.stopPropagation());
      k.addEventListener('click', (e) => {
        e.stopPropagation();
        laatPassen(o);
        zetOpPlaatVrij(o);
        /* Geen plek naast wat er al ligt: de hele plaat opnieuw schikken. Past het samen nog niet, dan zegt de melding dat. */
        if (!o.opPlaat) {
          const ids = staat.ontwerpen.filter((x) => x.opPlaat || x === o).map((x) => x.id);
          zetAllesErop(ids);
          if (!o.opPlaat) {
            staat.pastNietMeer = `${o.naam} past nu op een lege plaat, maar niet samen met de andere ontwerpen. Haal er een van de plaat, of maak voor ${o.naam} nog een printopdracht.`;
            teken();
          }
        }
      });
      tekst.appendChild(k);
    }
    li.append(c, tekst);
    li.addEventListener('pointerdown', (e) => startSleepUitLijst(e, o));
    li.addEventListener('dblclick', () => {
      if (!o.opPlaat) zetOpPlaatVrij(o);
    });
    ul.appendChild(li);
  }
  $('hulp-links').hidden = staat.ontwerpen.length > 0 && !staat.inApp ? false : false;
}
const waaromNiet = (c) => (c.buiten ? 'ligt (deels) buiten de plaat' : 'botst met een ander ontwerp');

/* ------------------------------------------------------------------ de plaat tekenen */
const doek = () => $('plaat');
function maatDoek() {
  const c = doek(), r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) {
    c.width = Math.round(r.width * d);
    c.height = Math.round(r.height * d);
  }
  return { w: c.width, h: c.height, d };
}
/** mm (printer) -> px op het doek, en terug. */
function omzetting() {
  const { w, h } = maatDoek();
  const b = bed();
  const bw = b.max[0] - b.min[0], bh = b.max[1] - b.min[1];
  const k = Math.min((w - 40) / bw, (h - 40) / bh);
  const ox = (w - bw * k) / 2, oy = (h - bh * k) / 2;
  return {
    k,
    naarPx: (x, y) => [ox + (x - b.min[0]) * k, oy + (b.max[1] - y) * k],
    naarMm: (px, py) => [(px - ox) / k + b.min[0], b.max[1] - (py - oy) / k],
  };
}

function teken() {
  if (!staat.profiel) return;
  if (staat.weergave === 'lagen' && staat.uitkomst?.analyse) {
    tekenLagen();
    $('gereedschap').hidden = true;
    $('slice').disabled = staat.bezig;
    return;
  }
  const c = doek(), g = c.getContext('2d');
  const { w, h, d } = maatDoek();
  const b = bed();
  const { k, naarPx } = omzetting();
  staat.controle = controleer(staat.ontwerpen.filter((o) => o.opPlaat), b, { rand: opties().rand });
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  // de plaat met een raster van 10 mm
  const [x0, y0] = naarPx(b.min[0], b.max[1]);
  const [x1, y1] = naarPx(b.max[0], b.min[1]);
  g.fillStyle = '#eef0f4';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.strokeStyle = '#dde1e9';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = Math.ceil(b.min[0] / 10) * 10; x <= b.max[0]; x += 10) {
    const [px] = naarPx(x, 0);
    g.moveTo(px, y0);
    g.lineTo(px, y1);
  }
  for (let y = Math.ceil(b.min[1] / 10) * 10; y <= b.max[1]; y += 10) {
    const [, py] = naarPx(0, y);
    g.moveTo(x0, py);
    g.lineTo(x1, py);
  }
  g.stroke();
  g.strokeStyle = '#8a93a6';
  g.lineWidth = 2 * d;
  g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  const t = toren();
  for (const [ux0, uy0, ux1, uy1] of b.uitsluiten) {
    if (t && t.vak[0] === ux0 && t.vak[1] === uy0) continue;
    const [a, bb] = naarPx(ux0, uy1), [cc, dd] = naarPx(ux1, uy0);
    g.fillStyle = 'rgba(120,120,120,.35)';
    g.fillRect(a, bb, cc - a, dd - bb);
  }
  if (t) {
    // de prime tower (meer kleuren): gestreept vak met de toren erin
    const [a, bb] = naarPx(t.vak[0], t.vak[3]), [cc, dd] = naarPx(t.vak[2], t.vak[1]);
    g.save();
    g.setLineDash([4 * d, 3 * d]);
    g.strokeStyle = '#8a93a6';
    g.lineWidth = 1 * d;
    g.strokeRect(a, bb, cc - a, dd - bb);
    g.restore();
    const [ta, tb] = naarPx(t.x, t.y + t.breed), [tc, td] = naarPx(t.x + t.breed, t.y);
    g.fillStyle = 'rgba(88,115,184,.18)';
    g.fillRect(ta, tb, tc - ta, td - tb);
    g.font = `${11 * d}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#4a5468';
    g.fillText('toren', (ta + tc) / 2, (tb + td) / 2);
  }
  // de ontwerpen
  const { rand } = marges(opties().rand);
  for (const o of staat.ontwerpen.filter((o) => o.opPlaat)) {
    const fout = staat.controle[o.id] && !staat.controle[o.id].ok;
    const [px, py] = naarPx(o.x, o.y);
    const s = o.silhouet;
    g.save();
    g.translate(px, py);
    g.rotate((-o.rot * Math.PI) / 180);
    const sk = k / s.schaal;
    g.globalAlpha = 0.95;
    g.drawImage(s.canvas, (-s.canvas.width / 2) * sk, (-s.canvas.height / 2) * sk, s.canvas.width * sk, s.canvas.height * sk);
    g.restore();
    // omtrek (met rand als die aan staat)
    const v = vormOpPlaat(o);
    g.beginPath();
    v.forEach(([x, y], i) => {
      const [a, bb] = naarPx(x, y);
      i ? g.lineTo(a, bb) : g.moveTo(a, bb);
    });
    g.closePath();
    g.lineWidth = (o.id === staat.gekozen ? 3 : 1.5) * d;
    g.strokeStyle = fout ? '#c62828' : o.id === staat.gekozen ? '#1d2b4f' : '#5873b8';
    if (fout) {
      g.fillStyle = 'rgba(198,40,40,.25)';
      g.fill();
    }
    g.stroke();
    if (rand) {
      g.setLineDash([4 * d, 4 * d]);
      g.lineWidth = 1 * d;
      g.strokeStyle = fout ? '#c62828' : '#9aa6c4';
      const gr = draai(o.hull, o.rot).map(([x, y]) => {
        const l = Math.hypot(x, y) || 1;
        return [o.x + x + (x / l) * rand, o.y + y + (y / l) * rand];
      });
      g.beginPath();
      gr.forEach(([x, y], i) => {
        const [a, bb] = naarPx(x, y);
        i ? g.lineTo(a, bb) : g.moveTo(a, bb);
      });
      g.closePath();
      g.stroke();
      g.setLineDash([]);
    }
    // naam
    g.font = `${12 * d}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const tw = g.measureText(o.naam).width;
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(px - tw / 2 - 4 * d, py - 9 * d, tw + 8 * d, 18 * d);
    g.fillStyle = fout ? '#c62828' : '#1f2533';
    g.fillText(o.naam, px, py);
  }
  const fouten = Object.values(staat.controle).filter((c) => !c.ok).length;
  const op = staat.ontwerpen.filter((o) => o.opPlaat).length;
  if (!staat.bezig) {
    if (fouten) meld(`${fouten === 1 ? 'Eén ontwerp ligt' : fouten + ' ontwerpen liggen'} niet goed: rood = botst of valt buiten de plaat. Versleep of draai ${fouten === 1 ? 'het' : 'ze'}.`, true);
    else if (staat.pastNietMeer) meld(staat.pastNietMeer, true);
    else meld(op ? `${op} ${op === 1 ? 'ontwerp' : 'ontwerpen'} op de plaat.` : staat.ontwerpen.length ? 'Sleep een ontwerp naar de plaat, of kies "Zet alles erop".' : 'Nog geen ontwerpen.');
  }
  $('slice').disabled = !!staat.printer?.nietInBrowser || !op || fouten > 0 || staat.bezig;
  const gk = staat.ontwerpen.find((o) => o.id === staat.gekozen && o.opPlaat);
  $('gereedschap').hidden = !gk;
  if (gk) {
    $('gekozen-naam').textContent = gk.naam;
    if (document.activeElement !== $('schaal')) $('schaal').value = String(Math.round(gk.schaal * 100));
    $('pas').hidden = !teGroot(gk);
  }
  if (staat.weergave === 'drie') {
    $('gereedschap').hidden = true;
    void toonDrie();
  }
  tekenLijst();
  tekenKleuren();
}

function meld(t, fout = false) {
  $('melding').textContent = t;
  $('melding').classList.toggle('fout', !!fout);
}

/* ------------------------------------------------------------------ schikken en verplaatsen */
function zetAllesErop(ids = null, { stil = false } = {}) {
  const kies = ids ? staat.ontwerpen.filter((o) => ids.includes(o.id)) : staat.ontwerpen;
  for (const o of staat.ontwerpen) o.pastNiet = false;
  const houd = ids ? [] : [];
  const { geplaatst, over } = schik(kies.map((o) => ({ ...o, rot: 0 })), bed(), { rand: opties().rand, houd });
  for (const o of staat.ontwerpen) if (kies.includes(o)) o.opPlaat = false;
  for (const p of geplaatst) {
    const o = staat.ontwerpen.find((x) => x.id === p.id);
    Object.assign(o, { opPlaat: true, x: p.x, y: p.y, rot: p.rot });
  }
  for (const p of over) staat.ontwerpen.find((x) => x.id === p.id).pastNiet = true;
  staat.pastNietMeer = over.length
    ? `Past niet meer: ${over.length} ${over.length === 1 ? 'ontwerp' : 'ontwerpen'} (${over.map((o) => o.naam).join(', ')}). ${over.some((p) => teGroot(staat.ontwerpen.find((x) => x.id === p.id))) ? 'Te groot voor deze plaat? Kies links "Verklein". ' : ''}Maak voor de rest nog een printopdracht.`
    : '';
  vervalUitkomst();
  if (!stil) teken();
  return { geplaatst: geplaatst.map((p) => p.id), over: over.map((p) => p.id) };
}

/** Eén ontwerp op de eerste vrije plek (dubbelklik in de lijst). */
function zetOpPlaatVrij(o) {
  const op = staat.ontwerpen.filter((x) => x.opPlaat);
  const { geplaatst, over } = schik([{ ...o, rot: 0 }], bed(), { rand: opties().rand, houd: op });
  const p = geplaatst.find((x) => x.id === o.id);
  if (p) Object.assign(o, { opPlaat: true, x: p.x, y: p.y, rot: p.rot, pastNiet: false });
  else o.pastNiet = true;
  staat.pastNietMeer = over.length ? `${o.naam} past niet meer op deze plaat. Maak daarvoor nog een printopdracht.` : '';
  staat.gekozen = p ? o.id : staat.gekozen;
  vervalUitkomst();
  teken();
}

function opOntwerp(mmX, mmY) {
  const op = staat.ontwerpen.filter((o) => o.opPlaat);
  for (let i = op.length - 1; i >= 0; i--) {
    const v = vormOpPlaat(op[i]);
    if (binnen(v, mmX, mmY)) return op[i];
  }
  return null;
}
function binnen(poly, x, y) {
  let in_ = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) in_ = !in_;
  }
  return in_;
}

let sleep = null;
function pxVan(e) {
  const r = doek().getBoundingClientRect(), d = window.devicePixelRatio || 1;
  return [(e.clientX - r.left) * d, (e.clientY - r.top) * d];
}
function opDoek(e) {
  const r = doek().getBoundingClientRect();
  return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
}

function startSleepUitLijst(e, o) {
  if (e.button !== 0 || staat.bezig) return;
  e.preventDefault();
  const beeld = document.createElement('div');
  beeld.className = 'sleepbeeld';
  beeld.textContent = o.naam;
  beeld.style.left = e.clientX + 'px';
  beeld.style.top = e.clientY + 'px';
  document.body.appendChild(beeld);
  sleep = { soort: 'lijst', o, beeld, startX: e.clientX, startY: e.clientY };
}

function startSleepOpDoek(e) {
  if (staat.weergave !== 'plaat' || staat.bezig) return;
  const [px, py] = pxVan(e);
  const { naarMm } = omzetting();
  const [x, y] = naarMm(px, py);
  const o = opOntwerp(x, y);
  staat.gekozen = o ? o.id : null;
  if (o) {
    sleep = { soort: 'plaat', o, dx: o.x - x, dy: o.y - y };
    doek().setPointerCapture?.(e.pointerId);
  }
  teken();
}

window.addEventListener('pointermove', (e) => {
  if (!sleep) return;
  if (sleep.soort === 'lijst') {
    sleep.beeld.style.left = e.clientX + 'px';
    sleep.beeld.style.top = e.clientY + 'px';
    $('doek-houder').classList.toggle('sleep-over', opDoek(e));
  } else {
    const { naarMm } = omzetting();
    const [x, y] = naarMm(...pxVan(e));
    sleep.o.x = Math.round((x + sleep.dx) * 2) / 2;
    sleep.o.y = Math.round((y + sleep.dy) * 2) / 2;
    vervalUitkomst();
    teken();
  }
});
window.addEventListener('pointerup', (e) => {
  if (!sleep) return;
  const s = sleep;
  sleep = null;
  if (s.soort === 'lijst') {
    s.beeld.remove();
    $('doek-houder').classList.remove('sleep-over');
    if (opDoek(e) && staat.weergave === 'plaat') {
      const { naarMm } = omzetting();
      const [x, y] = naarMm(...pxVan(e));
      Object.assign(s.o, { opPlaat: true, x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, pastNiet: false });
      staat.gekozen = s.o.id;
      staat.pastNietMeer = '';
      vervalUitkomst();
      teken();
    } else if (Math.hypot(e.clientX - s.startX, e.clientY - s.startY) < 4) {
      staat.gekozen = s.o.opPlaat ? s.o.id : staat.gekozen;
      teken();
    }
  }
});

function draaiGekozen(stap = 90) {
  const o = staat.ontwerpen.find((x) => x.id === staat.gekozen && x.opPlaat);
  if (!o) return;
  o.rot = (o.rot + stap) % 360;
  vervalUitkomst();
  teken();
}
function erafGekozen() {
  const o = staat.ontwerpen.find((x) => x.id === staat.gekozen);
  if (!o) return;
  o.opPlaat = false;
  staat.gekozen = null;
  vervalUitkomst();
  teken();
}

/* ------------------------------------------------------------------ slicen */
let motor = null;
async function laadMotor() {
  if (!motor) {
    motor = import(new URL('./engine/bambu-engine.mjs', location.href).href).then(async (m) => {
      await m.init({ variant: 'st', baseUrl: new URL('./engine/', location.href) });
      return m;
    });
    motor.catch(() => (motor = null));
  }
  return motor;
}

function vervalUitkomst() {
  if (!staat.uitkomst) return;
  staat.uitkomst = null;
  $('uitkomst').hidden = true;
  $('tab-lagen').disabled = true;
  $('lagenbalk').hidden = true;
  if (staat.weergave === 'lagen') wissel('plaat');
}

function voortgang(p, tekst) {
  $('voortgang').hidden = false;
  $('voortgang-balk').style.width = Math.max(0, Math.min(100, p)) + '%';
  $('voortgang-tekst').textContent = tekst;
}

const STAPPEN = { 'Slicing mesh': 'lagen maken', 'Generating perimeters': 'wanden', 'Generating infill': 'vulling', 'Generating support material': 'ondersteuning', 'Generating G-code': 'G-code schrijven', 'Exporting G-code': 'G-code schrijven' };

async function slice() {
  const op = staat.ontwerpen.filter((o) => o.opPlaat);
  if (!op.length) throw new Error('Er ligt nog niets op de plaat.');
  const fout = Object.values(controleer(op, bed(), { rand: opties().rand })).some((c) => !c.ok);
  if (fout) throw new Error('Niet alles ligt goed op de plaat (rood). Versleep of draai het eerst.');
  if (staat.printer.nietInBrowser) throw new Error(staat.printer.nietInBrowser);
  staat.bezig = true;
  teken();
  const o = opties();
  const t0 = performance.now();
  try {
    voortgang(2, 'De slicer laden…');
    const m = await laadMotor();
    const kleur = kleurPlan(op);
    const project = maakProject(
      op.map((x) => ({ id: x.id, naam: x.naam, model: x.model, x: x.x, y: x.y, rot: x.rot, delen: kleur?.delen[x.id] })),
      staat.profiel,
      { ...o, titel: op.map((x) => x.naam).join(', '), ...(kleur ? { filamenten: kleur.filamenten, toren: kleur.toren } : {}) },
    );
    voortgang(5, 'Rekenen…');
    const { plates } = await m.slice({
      input: project,
      plate: 1,
      presets: staat.profiel.soort === 'bambu' ? 'resolve' : 'project',
      onProgress: (p, stap) => voortgang(5 + p * 0.9, `${STAPPEN[stap] || stap || 'Rekenen'}… ${p}%`),
    });
    const plaat = plates[0];
    if (!plaat) throw new Error('De slicer gaf geen uitkomst.');
    let tekst = new TextDecoder().decode(plaat.gcode);
    const analyse = leesGcode(tekst, { lagen: true });
    const f = plaat.info.filaments?.[0] || {};
    if (tekst.includes('\n;START_OF_HEADER')) tekst = nabewerk(tekst, { time_s: plaat.info.time_s, used_m: f.total_m ?? 0, zMax: analyse.zMax });
    const gcode = new TextEncoder().encode(tekst);
    const ft = plaat.info.feature_times_s || {};
    const extra = kleur
      ? {
          wissels: plaat.info.filament_changes ?? analyse.wissels,
          spoelGram: Math.round(((plaat.info.flush_g ?? 0) + (plaat.info.filaments || []).reduce((a, f) => a + (f.tower_g ?? 0), 0)) * 10) / 10,
          spoelTijd: Math.round((ft.Flush ?? 0) + (ft['Prime tower'] ?? 0)),
          perSlot: (plaat.info.filaments || []).map((f) => ({ slot: f.id, kleur: slotKleur(f.id), naam: slotNaam(f.id), gram: Math.round((f.total_g ?? 0) * 10) / 10 })),
        }
      : null;
    staat.uitkomst = {
      gcode, info: plaat.info, analyse, opties: o, printer: staat.printer.id, kleur: kleur ? { ...extra, filamenten: kleur.filamenten } : null, ontwerpen: op.map((x) => ({ id: x.id, naam: x.naam, x: x.x, y: x.y, rot: x.rot, hull: x.hull })),
      ms: Math.round(performance.now() - t0),
      tijd_s: Math.round(plaat.info.time_s ?? Number(plaat.info.slice_info?.prediction) ?? 0),
      gram: Math.round((plaat.info.total_g ?? Number(plaat.info.slice_info?.weight) ?? 0) * 10) / 10,
    };
    toonUitkomst();
    brug?.meld('gesliced', { tijd_s: staat.uitkomst.tijd_s, gram: staat.uitkomst.gram, printer: staat.printer.id });
    return staat.uitkomst;
  } finally {
    staat.bezig = false;
    $('voortgang').hidden = true;
    teken();
  }
}

/**
 * Het kleurenplan voor de ontwerpen op de plaat, of null (één kleur, zoals altijd): per slot een filament (tot het
 * hoogste slot dat gebruikt wordt, want de printer nummert ze zo) en per ontwerp de delen met hun slot.
 */
function kleurPlan(op) {
  if (!meerKleuren()) return null;
  const hoogste = Math.max(...op.flatMap(slotenVan));
  const filamenten = Array.from({ length: Math.max(2, hoogste) }, (_, i) => ({ kleur: slotKleur(i + 1), type: 'PLA' }));
  const delen = {};
  for (const o of op) {
    if (o.eenSlot || !o.kleuren?.length) delen[o.id] = [{ tri: o.model.tri, slot: o.eenSlot || 1 }];
    else delen[o.id] = delenVoorSlots(o.model, (k) => o.koppel[k], o.koppel[o.kleuren[0].index] || 1);
  }
  const t = toren();
  return { filamenten, delen, toren: t ? { x: t.x, y: t.y } : null };
}

const tijdTekst = (s) => {
  const u = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return u ? `${u} uur ${m} min` : `${m} min`;
};
const isBambu = () => staat.profiel?.soort === 'bambu';

function toonUitkomst() {
  const u = staat.uitkomst;
  $('uitkomst').hidden = false;
  $('tijd').textContent = tijdTekst(u.tijd_s);
  $('gram').textContent = `${String(u.gram).replace('.', ',')} gram`;
  const k = u.kleur;
  $('kleur-uitkomst').hidden = !k && !(staat.ontwerpen.some((o) => o.opPlaat && o.kleuren?.length > 1));
  if (k) {
    $('kleur-uitkomst').textContent = '';
    const p1 = document.createElement('p');
    p1.textContent = `${k.perSlot.length} ${k.perSlot.length === 1 ? 'kleur' : 'kleuren'}, ${k.wissels} ${k.wissels === 1 ? 'wissel' : 'wissels'}. Extra voor het wisselen: ${String(k.spoelGram).replace('.', ',')} gram (spoelen en toren)${k.spoelTijd ? `, ongeveer ${tijdTekst(k.spoelTijd)}` : ''}.`;
    const ul = document.createElement('ul');
    ul.className = 'per-slot';
    for (const f of k.perSlot) {
      const li = document.createElement('li');
      const v = document.createElement('span');
      v.className = 'vakje';
      v.style.background = f.kleur;
      li.append(v, document.createTextNode(`slot ${f.slot}${f.naam ? ` (${f.naam})` : ''}: ${String(f.gram).replace('.', ',')} g`));
      ul.appendChild(li);
    }
    $('kleur-uitkomst').append(p1, ul);
  } else if (!$('kleur-uitkomst').hidden) {
    $('kleur-uitkomst').textContent = eenKleur() ? 'In één kleur geprint (zo gekozen).' : staat.wisselSloten ? 'Alles in één slot geprint.' : 'In één kleur geprint (geen filamentwisselaar gekozen).';
  }
  $('bewaar').textContent = isBambu() ? 'Bewaar printbestand (.gcode.3mf)' : 'Bewaar G-code';
  $('bewaar-gcode').hidden = !isBambu();
  $('uitkomst-hulp').textContent = isBambu()
    ? 'Zet het bestand op de microSD-kaart of USB-stick van de printer en kies het op het scherm: bij "Pas het filament aan" kies je welke spoel of welk AMS-slot elk filament krijgt. Of open het in Bambu Studio en druk op Print.'
    : `Zet het bestand op de SD-kaart of USB-stick van de ${staat.printer.naam}, of open het in het eigen printprogramma.`;
  $('bambuddy').hidden = !isBambu();
  $('tab-lagen').disabled = false;
  $('laag').max = String(u.analyse.lagen.length);
  $('laag').value = String(u.analyse.lagen.length);
  wissel('lagen');
}

function bestandsnaam() {
  const u = staat.uitkomst;
  const basis = u.ontwerpen.length === 1 ? u.ontwerpen[0].naam : `printopdracht-${u.ontwerpen.length}-ontwerpen`;
  const veilig = basis.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'printopdracht';
  return `${veilig}-${staat.printer.id}`;
}

async function printbestand(soort) {
  const u = staat.uitkomst;
  if (!u) throw new Error('Maak het eerst printklaar.');
  const naam = bestandsnaam();
  if (soort === 'gcode' || !isBambu()) return { naam: naam + '.gcode', data: u.gcode, soort: 'gcode', mime: 'text/x.gcode' };
  const png = await plaatjes();
  const objecten = u.ontwerpen.map((o) => {
    const v = vormOpPlaat(o);
    const xs = v.map((p) => p[0]), ys = v.map((p) => p[1]);
    return { id: o.id, naam: o.naam, bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], oppervlak: 0 };
  });
  const data = maakGcode3mf({
    gcode: u.gcode,
    info: u.info.slice_info,
    instellingen: projectInstellingen(staat.profiel, { ...u.opties, ...(u.kleur ? { filamenten: u.kleur.filamenten } : {}) }),
    plaatjes: png,
    objecten,
    laaghoogte: staat.profiel.hoogte?.[u.opties.kwaliteit],
    eersteFilament: u.analyse.eersteFilament ?? 0,
    titel: u.ontwerpen.map((o) => o.naam).join(', '),
  });
  return { naam: naam + '.gcode.3mf', data, soort: 'gcode.3mf', mime: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml' };
}

/** Plaatjes voor het printerscherm: de bovenste lagen van boven, 512 en 128 px. */
async function plaatjes() {
  const maak = async (px) => {
    const c = document.createElement('canvas');
    c.width = c.height = px;
    tekenLagenOp(c, Infinity, { achtergrond: false });
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  };
  const groot = await maak(512), klein = await maak(128);
  return groot ? { 'plate_1.png': groot, 'plate_1_small.png': klein } : {};
}

function bewaarBestand(b) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([b.data], { type: b.mime }));
  a.download = b.naam;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  brug?.meld('bewaard', { naam: b.naam });
}

/* ------------------------------------------------------------------ lagen */
/* ------------------------------------------------------------------ 3D */
let drie = null;
let drieLaden = null;
/** De 3D-weergave (`src/drie.js`, apart gebouwd): pas bij de eerste keer geladen. Geeft false als dat niet lukte. */
async function laadDrie() {
  try {
    if (!drie) {
      drieLaden ??= import(new URL('./drie.js', import.meta.url).href).then((m) => (drie = m.maakDrie($('drie'))));
      await drieLaden;
    }
    return true;
  } catch {
    meld('De 3D-weergave kon niet laden. Herlaad de pagina en probeer het opnieuw.', true);
    return false;
  }
}

/** De plaat in 3D. */
async function toonDrie() {
  if (!(await laadDrie())) return;
  const fout = new Set(Object.entries(staat.controle || {}).filter(([, c]) => !c.ok).map(([id]) => id));
  drie.toon({ bed: bed(), ontwerpen: staat.ontwerpen.filter((o) => o.opPlaat), fout });
}

function wissel(w) {
  staat.weergave = w;
  $('tab-plaat').setAttribute('aria-selected', String(w === 'plaat'));
  $('tab-drie').setAttribute('aria-selected', String(w === 'drie'));
  $('tab-lagen').setAttribute('aria-selected', String(w === 'lagen'));
  $('drie').hidden = !(w === 'drie' || (w === 'lagen' && staat.lagenIn3d));
  $('lagenbalk').hidden = w !== 'lagen';
  teken();
}

/** Lagen van boven of in 3D (20-12-2026): de keuze blijft staan zolang de pagina open is. */
function lagenIn3d(ja) {
  staat.lagenIn3d = ja;
  $('lagen-boven').setAttribute('aria-pressed', String(!ja));
  $('lagen-drie').setAttribute('aria-pressed', String(ja));
  if (staat.weergave === 'lagen') wissel('lagen');
}

/** Kleuren van de filamenten voor het voorbeeld; heel licht wordt iets donkerder, anders zie je wit niet. */
function zichtbaar(h) {
  const [r, gg, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.3 * r + 0.59 * gg + 0.11 * b > 225 ? '#c4c9d4' : h;
}

function tekenLagen() {
  const l = staat.uitkomst.analyse.lagen[Number($('laag').value) - 1];
  $('laagnr').textContent = `${$('laag').value} van ${staat.uitkomst.analyse.lagen.length}${l ? ` (${l.z.toFixed(2).replace('.', ',')} mm)` : ''}`;
  if (staat.lagenIn3d) {
    const uitkomst = staat.uitkomst;
    void laadDrie().then((ok) => {
      if (!ok || staat.uitkomst !== uitkomst || staat.weergave !== 'lagen' || !staat.lagenIn3d) return;
      drie.toonLagen({ bed: bed(), lagen: uitkomst.analyse.lagen, kleuren: uitkomst.kleur?.filamenten?.map((f) => zichtbaar(f.kleur)), tot: Number($('laag').value), vak: uitkomst.analyse.grenzen });
    });
    return;
  }
  maatDoek();
  tekenLagenOp(doek(), Number($('laag').value));
}

function tekenLagenOp(c, tot, { achtergrond = true } = {}) {
  const g = c.getContext('2d');
  const w = c.width, h = c.height;
  const lagen = staat.uitkomst.analyse.lagen;
  const n = Math.min(tot, lagen.length);
  const b = bed();
  // Voor het doek: de hele plaat; voor het plaatje: ingezoomd op wat er geprint wordt.
  let gr = [b.min[0], b.min[1], b.max[0], b.max[1]];
  if (!achtergrond && staat.uitkomst.analyse.grenzen) {
    const [a0, b0, a1, b1] = staat.uitkomst.analyse.grenzen;
    const m = Math.max(a1 - a0, b1 - b0) * 0.08 + 2;
    gr = [a0 - m, b0 - m, a1 + m, b1 + m];
  }
  const bw = gr[2] - gr[0], bh = gr[3] - gr[1];
  const k = Math.min((w - (achtergrond ? 40 : 8)) / bw, (h - (achtergrond ? 40 : 8)) / bh);
  const ox = (w - bw * k) / 2, oy = (h - bh * k) / 2;
  const P = (x, y) => [ox + (x - gr[0]) * k, oy + (gr[3] - y) * k];
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  if (achtergrond) {
    const [x0, y0] = P(b.min[0], b.max[1]), [x1, y1] = P(b.max[0], b.min[1]);
    g.fillStyle = '#eef0f4';
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.strokeStyle = '#8a93a6';
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  }
  g.lineCap = 'round';
  const teken1 = (laag, kleur, dik) => {
    const s = laag.stukken;
    g.beginPath();
    for (let i = 0; i < s.length; i += 4) {
      const [a, bb] = P(s[i], s[i + 1]), [cc, dd] = P(s[i + 2], s[i + 3]);
      g.moveTo(a, bb);
      g.lineTo(cc, dd);
    }
    g.strokeStyle = kleur;
    g.lineWidth = dik;
    g.stroke();
  };
  const fil = staat.uitkomst.kleur?.filamenten;
  if (!fil) {
    for (let i = 0; i < n - 1; i++) teken1(lagen[i], achtergrond ? 'rgba(88,115,184,.12)' : '#7d93cc', Math.max(1, k * 0.42));
    if (n > 0) teken1(lagen[n - 1], achtergrond ? '#1d2b4f' : '#3c5aa8', Math.max(1, k * 0.42));
    return;
  }
  // Meerkleurig: elke baan in de kleur van zijn filament.
  const kleuren = fil.map((f) => zichtbaar(f.kleur));
  const tekenKleur = (laag, alfa) => {
    const s = laag.stukken, f = laag.filament;
    g.globalAlpha = alfa;
    for (let t = 0; t < kleuren.length; t++) {
      g.beginPath();
      let iets = false;
      for (let i = 0, j = 0; i < s.length; i += 4, j++) {
        if ((f?.[j] ?? 0) !== t) continue;
        const [a, bb] = P(s[i], s[i + 1]), [cc, dd] = P(s[i + 2], s[i + 3]);
        g.moveTo(a, bb);
        g.lineTo(cc, dd);
        iets = true;
      }
      if (!iets) continue;
      g.strokeStyle = kleuren[t];
      g.lineWidth = Math.max(1, k * 0.42);
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  for (let i = 0; i < n - 1; i++) tekenKleur(lagen[i], achtergrond ? 0.15 : 1);
  if (n > 0) tekenKleur(lagen[n - 1], 1);
}

/* ------------------------------------------------------------------ bestanden binnen */
async function leesBestanden(lijst) {
  const nieuw = [];
  for (const f of lijst) {
    if (!/\.(stl|3mf)$/i.test(f.name)) {
      meld(`${f.name}: alleen 3MF- en STL-bestanden.`, true);
      continue;
    }
    try {
      nieuw.push(voegToe({ naam: f.name, data: new Uint8Array(await f.arrayBuffer()), soort: /\.stl$/i.test(f.name) ? 'stl' : '3mf' }));
    } catch (e) {
      meld(`${f.name}: ${e.message || e}`, true);
    }
  }
  if (nieuw.length) {
    // Los geopend: wat binnenkomt meteen op de plaat, als het past.
    const op = staat.ontwerpen.filter((o) => o.opPlaat);
    const { geplaatst, over } = schik(nieuw.map((o) => ({ ...o })), bed(), { rand: opties().rand, houd: op });
    for (const p of geplaatst) if (nieuw.find((o) => o.id === p.id)) Object.assign(staat.ontwerpen.find((o) => o.id === p.id), { opPlaat: true, x: p.x, y: p.y, rot: p.rot });
    for (const p of over) staat.ontwerpen.find((o) => o.id === p.id).pastNiet = true;
    staat.pastNietMeer = over.length
    ? `Past niet meer: ${over.length} ${over.length === 1 ? 'ontwerp' : 'ontwerpen'} (${over.map((o) => o.naam).join(', ')}). ${over.some((p) => teGroot(staat.ontwerpen.find((x) => x.id === p.id))) ? 'Te groot voor deze plaat? Kies links "Verklein". ' : ''}Maak voor de rest nog een printopdracht.`
    : '';
    vervalUitkomst();
    teken();
  }
}

/** Kleurinstellingen van de app: {wisselaar: aantal sloten (0 = geen), sloten: [{kleur, naam}], koppel: {ontwerpId: {kleur: slot} | slot}}. */
function zetKleurInstellingen(i) {
  if (Array.isArray(i.sloten)) {
    staat.sloten = i.sloten.slice(0, 16).map((x) => (x && /^#[0-9a-f]{6}$/i.test(x.kleur) ? { kleur: x.kleur.toUpperCase(), naam: String(x.naam || '').slice(0, 24) } : null));
    for (const o of staat.ontwerpen) o.koppel = {};
  }
  if (i.wisselaar != null) zetWisselaar(Number(i.wisselaar) || 0);
  else koppelAlles();
  if (i.koppel && typeof i.koppel === 'object')
    for (const [id, k] of Object.entries(i.koppel)) {
      const o = staat.ontwerpen.find((x) => x.id === String(id));
      if (!o) continue;
      if (typeof k === 'number') o.eenSlot = k > 0 && k <= staat.wisselSloten ? k : null;
      else for (const [kleur, slot] of Object.entries(k)) {
        const kk = o.kleuren.find((x) => x.kleur === String(kleur).toUpperCase());
        if (kk && slot > 0 && slot <= staat.wisselSloten) o.koppel[kk.index] = slot;
      }
    }
  bewaarOpslag();
  vervalUitkomst();
  teken();
}

/* ------------------------------------------------------------------ Leerbrug */
let brug = null;
function maakBrug() {
  if (!window.Leerbrug || window.parent === window) return;
  brug = window.Leerbrug.maak({
    editor: 'slicer',
    kan: ['laad', 'slice', 'bestand'],
    opEerste: () => setTimeout(() => brug.meld('gereed', { ok: true }), 0),
    hallo: () => ({ printers: PRINTERS.map((p) => ({ id: p.id, naam: p.naam, merk: p.merk, inBrowser: !p.nietInBrowser, wisselaar: p.wissel ? { naam: p.wissel.naam, sloten: Array.from({ length: p.wissel.units }, (_, i) => (i + 1) * p.wissel.sloten) } : null })) }),
    bij: {
      async laad(b) {
        staat.inApp = true;
        if (b.instellingen) {
          zetOpties(b.instellingen);
          if (b.instellingen.printer) await kiesPrinter(b.instellingen.printer);
          zetKleurInstellingen(b.instellingen);
        }
        const lijst = Array.isArray(b.bestanden) ? b.bestanden : b.bestand ? [b.bestand] : [];
        if (!b.erbij) staat.ontwerpen = [];
        const fouten = [];
        for (const [i, f] of lijst.entries()) {
          try {
            voegToe({ id: f.id ?? 'a' + i, naam: f.naam, titel: f.titel, data: f.data, soort: f.soort });
          } catch (e) {
            fouten.push({ id: f.id ?? 'a' + i, naam: f.naam, tekst: String(e.message || e) });
          }
        }
        if (b.instellingen?.koppel) zetKleurInstellingen({ koppel: b.instellingen.koppel });
        let geplaatst = [], over = [];
        const ids = Array.isArray(b.opPlaat) ? b.opPlaat.map(String) : lijst.length === 1 || b.bestand ? staat.ontwerpen.map((o) => o.id) : [];
        if (ids.length) ({ geplaatst, over } = zetAllesErop(ids));
        vervalUitkomst();
        teken();
        return {
          ontwerpen: staat.ontwerpen.map((o) => ({ id: o.id, naam: o.naam, opPlaat: o.opPlaat, kleuren: (o.kleuren || []).map((k) => ({ kleur: k.kleur, naam: k.naam ?? null, slot: staat.wisselSloten ? o.eenSlot || o.koppel?.[k.index] || 1 : null })) })),
          opPlaat: geplaatst, over, fouten,
        };
      },
      async slice(b) {
        if (b.instellingen) {
          zetOpties(b.instellingen);
          if (b.instellingen.printer && b.instellingen.printer !== staat.printer.id) await kiesPrinter(b.instellingen.printer);
          zetKleurInstellingen(b.instellingen);
        }
        const u = await slice();
        return {
          tijd_s: u.tijd_s, gram: u.gram, printer: u.printer, lagen: u.analyse.lagen.length, ontwerpen: u.ontwerpen.map((o) => o.id),
          kleuren: u.kleur ? { wissels: u.kleur.wissels, spoelGram: u.kleur.spoelGram, spoelTijd_s: u.kleur.spoelTijd, sloten: u.kleur.perSlot } : null,
        };
      },
      async bestand(b) {
        const f = await printbestand(b.soort === 'gcode' ? 'gcode' : 'auto');
        const buf = f.data.buffer.slice(f.data.byteOffset, f.data.byteOffset + f.data.byteLength);
        return { naam: f.naam, soort: f.soort, data: buf, __overdragen: [buf] };
      },
    },
  });
}

/* ------------------------------------------------------------------ start */
async function start() {
  vulPrinters();
  const o = leesOpslag();
  const zoek = new URLSearchParams(location.search);
  zetOpties(o);
  if (Array.isArray(o.sloten)) staat.sloten = o.sloten.slice(0, 16);
  await kiesPrinter(zoek.get('printer') || o.printer || 'bambu-a1-mini');
  $('printer').addEventListener('change', (e) => kiesPrinter(e.target.value).catch((x) => meld(String(x.message || x), true)));
  $('wisselaar').addEventListener('change', (e) => {
    zetWisselaar(Number(e.target.value));
    vervalUitkomst();
    bewaarOpslag();
    teken();
  });
  for (const el of document.querySelectorAll('input[name=kwaliteit], #steun, #rand, #spoel-vulling, #een-kleur'))
    el.addEventListener('change', () => {
      vervalUitkomst();
      bewaarOpslag();
      teken();
    });
  $('schik').addEventListener('click', () => zetAllesErop());
  $('slice').addEventListener('click', () => slice().catch((e) => meld(String(e.message || e), true)));
  $('bewaar').addEventListener('click', async () => bewaarBestand(await printbestand('auto')));
  $('bewaar-gcode').addEventListener('click', async () => bewaarBestand(await printbestand('gcode')));
  $('tab-plaat').addEventListener('click', () => wissel('plaat'));
  $('tab-drie').addEventListener('click', () => wissel('drie'));
  /* Maat van het gekozen ontwerp (17-12-2026). */
  $('schaal').addEventListener('change', () => {
    const o = staat.ontwerpen.find((x) => x.id === staat.gekozen);
    const p = Number($('schaal').value);
    if (!o || !Number.isFinite(p) || p <= 0) return;
    zetSchaal(o, p / 100);
    teken();
  });
  $('pas').addEventListener('click', () => {
    const o = staat.ontwerpen.find((x) => x.id === staat.gekozen);
    if (!o) return;
    laatPassen(o);
    teken();
  });
  $('tab-lagen').addEventListener('click', () => !$('tab-lagen').disabled && wissel('lagen'));
  $('laag').addEventListener('input', () => teken());
  $('lagen-boven').addEventListener('click', () => lagenIn3d(false));
  $('lagen-drie').addEventListener('click', () => lagenIn3d(true));
  $('draai').addEventListener('click', () => draaiGekozen(90));
  $('eraf').addEventListener('click', erafGekozen);
  doek().addEventListener('pointerdown', startSleepOpDoek);
  window.addEventListener('keydown', (e) => {
    if (e.target.closest('input, select, textarea')) return;
    if (e.key === 'r' || e.key === 'R') draaiGekozen(e.shiftKey ? -15 : 90);
    if (e.key === 'Delete' || e.key === 'Backspace') erafGekozen();
  });
  $('kies').addEventListener('change', (e) => leesBestanden([...e.target.files]).finally(() => (e.target.value = '')));
  // slepen van bestanden: overal op de pagina
  window.addEventListener('dragover', (e) => {
    if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault();
  });
  window.addEventListener('drop', (e) => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    leesBestanden([...e.dataTransfer.files]);
  });
  new ResizeObserver(() => teken()).observe($('doek-houder'));
  bambuddyPaneel($('bambuddy-inhoud'), { bestand: () => printbestand('auto'), meld });
  maakBrug();
  teken();
  // De rekenkern alvast laden (10 MB, eenmalig; daarna uit de cache van de browser).
  laadMotor().catch(() => {});
  // Voor de test: de staat van buiten te lezen.
  window.__slicer = { staat, slice, printbestand, zetAllesErop, kiesPrinter, voegToe, teken, omzetting };
}

start().catch((e) => meld(String(e.message || e), true));
