/*
 * Stroomkring-editor: bouw een stroomkring op een grondplaat met drukknoppunten en probeer hem uit. Het model en de
 * oplosser staan in kring.ts; dit bestand tekent en bedient. window.StroomEditor is wat brug.js (Leerbrug) gebruikt.
 *
 * Twee standen: Bouwen (de bak is open, je legt en draait onderdelen, de stroom staat uit) en Uitproberen (de opbouw
 * staat vast, de stroom staat aan en je bedient de knoppen). Twee weergaven: de Bouwplaat (schuin van boven, met
 * blokjes zoals een echte doos) en het Schema (de symbolen). In Uitproberen vloeit de stroom als een lint van plus naar
 * min, zo breed en zo snel als de oplosser zegt.
 *
 * Licentie: MIT (zie LICENSE in de wortel van deze repository).
 */
import {
  BAK_SOORTEN,
  CATEGORIEEN,
  categorieNaam,
  categorieVan,
  type CategorieId,
  GEWOON,
  MET_KANT,
  RUST,
  alleToestanden,
  bakNaam,
  bakSoort,
  bordTekst,
  doelGehaald,
  doelTekst,
  draaiDeel,
  isDicht,
  isLed,
  kanErbij,
  knoppenVan,
  legDeel,
  leesDoel,
  leesKring,
  pastDeel,
  plekVan,
  puntenVan,
  simuleer,
  symbool,
  telBak,
  waaromNietErbij,
  type BakSoort,
  type Deel,
  type Kring,
  type Punt,
  type Soort,
  type Taal,
  type Toestand,
  type Uitkomst,
  type Vorm,
  isVastStuk,
} from './kring';
import { VOORBEELDEN, vakVan, zoekMee, type Hulp } from './hulp';
import { taalUitAdres, vertaal, type Sleutel } from './talen';

/** De taal van de editor, uit het adres (`?taal=nl|en|de|fr|es`, anders nl). */
const TAAL: Taal = taalUitAdres(location.search);
const T = (sleutel: Sleutel, waarden?: Record<string, string | number>) => vertaal(TAAL, sleutel, waarden);
document.documentElement.lang = TAAL;
document.title = T('titel');
document.getElementById('app')?.setAttribute('aria-label', T('appLabel'));

const NS = 'http://www.w3.org/2000/svg';
const CEL = 64;
const RAND = 56;
/** Onder dit aantal ampère loopt er niets (een droog spoor). */
const NIETS = 1e-4;
/** De stroom door één lampje aan één batterij: daar is het lint "gewoon". */
const I_GEWOON = 0.29;

type StandNaam = 'bouwen' | 'uitproberen';
type Weergave = 'bouwplaat' | 'schema';

interface Stand {
  kring: Kring;
  /** null = onbeperkt. */
  bak: Partial<Record<BakSoort, number>> | null;
  vast: string[];
  labels: Partial<Record<BakSoort, string>>;
  namen: Record<string, string>;
  keuze: BakSoort | null;
  beginPunt: Punt | null;
  gekozen: string | null;
  stand: StandNaam;
  /** false: alleen uitproberen (een opdracht "probeer uit"). */
  bouwenMag: boolean;
  weergave: Weergave;
  toonStroom: boolean;
  geluid: boolean;
  wereld: Toestand;
  /** Waar het magneetje ligt (in bordpixels), of null: op zijn plekje in de hoek. */
  magneetPlek: [number, number] | null;
  /** Een zin over iets dat net niet kon; weg bij de volgende tik. */
  fout: string;
  /** Wat er bij het laden al lag, per soort (telt mee in de bak). */
  vastTel?: Map<BakSoort, number>;
  /** Welke categorieën in de bak staan (`beperk.categorieen`); null = alle. */
  categorieen?: CategorieId[] | null;
  /** Meet: bij elk onderdeel hoeveel stroom er loopt. */
  meet: boolean;
  /** Zoek mee: mag de knop er zijn, en staat de tip aan? */
  hulpMag: boolean;
  hulp: boolean;
  /** false: geen voorbeelden en geen ander bord, ook niet bij vrij bouwen. */
  voorbeeldenMag: boolean;
  /** Mag je meten in een opdracht? */
  metenMag: boolean;
  /** Het niveau bij vrij bouwen (telt niet in een opdracht). */
  niveau: Niveau;
}

const s: Stand = {
  kring: { breed: 8, hoog: 6, delen: [] },
  bak: null,
  vast: [],
  labels: {},
  namen: {},
  keuze: null,
  beginPunt: null,
  gekozen: null,
  stand: 'bouwen',
  bouwenMag: true,
  weergave: 'bouwplaat',
  toonStroom: true,
  geluid: true,
  wereld: { ...RUST },
  magneetPlek: null,
  fout: '',
  meet: false,
  hulpMag: true,
  hulp: false,
  voorbeeldenMag: true,
  metenMag: false,
  niveau: 'gevorderd',
};
const aan = () => s.stand === 'uitproberen';
const plat = () => s.weergave === 'schema';
/**
 * Vrij bouwen: geen opdracht met een vaste bak, categorieën, delen of nummers van bouwstenen. Alleen dan kiest het kind
 * zelf een niveau; in een les bepaalt de leeromgeving wat er open staat (21-12-2026, de eigenaar).
 */
const vrij = () => s.bouwenMag && !s.bak && !s.categorieen && s.vast.length === 0 && Object.keys(s.labels).length === 0;
type Niveau = 'basis' | 'verder' | 'gevorderd';
const NIVEAUS: Niveau[] = ['basis', 'verder', 'gevorderd'];
/** Vanaf welk niveau een onderdeel in de bak ligt; wat hier niet staat, is er altijd. In de volgorde van de lessen. */
const VANAF: Partial<Record<Soort, Niveau>> = { led: 'verder', ledgroen: 'verder', weerstand: 'verder', zoemer: 'verder', magneet: 'gevorderd', aanraak: 'gevorderd', sensor: 'gevorderd' };
const haalt = (n: Niveau) => !vrij() || NIVEAUS.indexOf(s.niveau) >= NIVEAUS.indexOf(n);
/** De keuze van het kind op dit apparaat. */
const NIVEAU_SLEUTEL = 'stroomkring.niveau';
function bewaardNiveau(): Niveau | null {
  try {
    const n = localStorage.getItem(NIVEAU_SLEUTEL) as Niveau;
    return NIVEAUS.includes(n) ? n : null;
  } catch {
    return null;
  }
}
const rustig = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const gewijzigdLuisteraars: ((k: Kring) => void)[] = [];
const uitgevoerdLuisteraars: ((u: { ok: boolean; fout?: { regel: null; tekst: string } }) => void)[] = [];
let wijzigTimer: ReturnType<typeof setTimeout> | undefined;
function gewijzigd() {
  clearTimeout(wijzigTimer);
  wijzigTimer = setTimeout(meldGewijzigd, 300);
}
function wisMelding() {
  clearTimeout(wijzigTimer);
  wijzigTimer = undefined;
}
function meldGewijzigd() {
  wisMelding();
  const k = kopie();
  for (const f of gewijzigdLuisteraars) f(k);
  if (window.parent === window) {
    try {
      localStorage.setItem('stroomkring', JSON.stringify(k));
    } catch {
      /* privémodus */
    }
  }
}
const kopie = (): Kring => JSON.parse(JSON.stringify(s.kring));

/* ------------------------------------------------------------------------------------- hulpjes -- */

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, tekst?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (tekst !== undefined) e.textContent = tekst;
  return e;
}
function svg(tag: string, attrs: Record<string, string | number> = {}, kind?: SVGElement[]): SVGElement {
  const e = document.createElementNS(NS, tag) as SVGElement;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  for (const c of kind ?? []) e.appendChild(c);
  return e;
}
function tekst(x: number, y: number, t: string, cls: string, extra: Record<string, string | number> = {}): SVGElement {
  const e = svg('text', { x, y, class: cls, ...extra });
  e.textContent = t;
  return e;
}
const px = (p: Punt) => [RAND + p[0] * CEL, RAND + p[1] * CEL] as const;

/** Lengte (in stappen) van een soort uit de bak. */
const lengteVanBak = (b: BakSoort) => (b.startsWith('draad') ? Number(b.slice(5)) - 1 : 2);
const soortVanBak = (b: BakSoort): Soort => (b.startsWith('draad') ? 'draad' : (b as Soort));
const hoofd = (t: string) => t[0].toUpperCase() + t.slice(1);
/** De naam van een soort uit de bak in de taal van de editor. */
const naamBak = (b: BakSoort) => bakNaam(b, false, TAAL);

function overInBak(b: BakSoort): number {
  if (!s.bak) return Infinity;
  const ligt = telBak(s.kring.delen).get(b) ?? 0;
  const begin = s.vastTel?.get(b) ?? 0;
  return (s.bak[b] ?? 0) + begin - ligt;
}

/**
 * De namen van de onderdelen waar het verslag over gaat. Wat de leeromgeving een naam gaf, houdt die; heeft één lampje
 * een naam, of liggen er meer van een soort, dan krijgen de andere de volgende vrije letter. Zo staat er nooit
 * "Lampje A" naast "Lampje".
 */
const MET_NAAM: Soort[] = ['lamp', 'led', 'ledgroen', 'motor', 'zoemer'];
function namenVanDelen(): Map<string, string> {
  const uit = new Map<string, string>();
  const bezet = new Set(Object.values(s.namen));
  for (const soort of MET_NAAM) {
    const delen = s.kring.delen.filter((d) => d.soort === soort);
    const benoemd = delen.filter((d) => s.namen[plekVan(d)]);
    for (const d of benoemd) uit.set(plekVan(d), s.namen[plekVan(d)]);
    if (delen.length < 2 && benoemd.length === 0) continue;
    for (const d of delen) {
      if (uit.has(plekVan(d))) continue;
      let i = 0;
      while (bezet.has(String.fromCharCode(65 + i))) i++;
      const letter = String.fromCharCode(65 + i);
      bezet.add(letter);
      uit.set(plekVan(d), letter);
    }
  }
  return uit;
}

/* ------------------------------------------------------------------------------------- geluid -- */

let audio: AudioContext | null = null;
function piep() {
  if (!s.geluid) return;
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'square';
    o.frequency.value = 660;
    const t = audio.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.025, t + 0.02);
    g.gain.setValueAtTime(0.025, t + 0.22);
    g.gain.linearRampToValueAtTime(0, t + 0.28);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.3);
  } catch {
    /* geen geluid in deze browser */
  }
}

/* ------------------------------------------------------------------------- de stroom als een lint -- */

interface Lint {
  el: SVGElement;
  /** Pixels per seconde. */
  snel: number;
  periode: number;
}
let linten: Lint[] = [];
let lus = 0;
function draai(t: number) {
  lus = 0;
  if (!linten.length || document.hidden) return;
  const sec = t / 1000;
  for (const l of linten) l.el.setAttribute('stroke-dashoffset', String(-((sec * l.snel) % l.periode)));
  lus = requestAnimationFrame(draai);
}
function startLus() {
  if (!lus && linten.length && !document.hidden) lus = requestAnimationFrame(draai);
}
document.addEventListener('visibilitychange', startLus);

/** Hoe sterk de stroom is, 0..2,2: de wortel van de stroom tegen één lampje aan één batterij. */
/** Hoe sterk de stroom is, gewoon = 1; recht evenredig, zodat twee takken samen zichtbaar twee keer zo breed zijn. */
const sterkte = (i: number) => Math.min(3, Math.abs(i) / I_GEWOON);

/** Een stuk van het pad waar de stroom door kan, met de stroom van a naar b. */
interface Spoor {
  a: [number, number];
  b: [number, number];
  i: number;
  /** Hoe hoog het ligt op de bouwplaat. */
  til: number;
  /** Een losse verbinding hangt in een boog: het buigpunt (al op hoogte). */
  buig?: [number, number];
}

/** Waar een losse verbinding hangt: de twee einden, de hoogte en het buigpunt van de boog. */
function kabelBaan(d: Deel) {
  const [x1, y1] = px(d.van);
  const [x2, y2] = px(d.naar);
  const lengte = Math.hypot(x2 - x1, y2 - y1);
  const til = plat() ? 0 : 14;
  // De boog: het midden zakt iets door, loodrecht op het draadje (naar beneden of naar rechts).
  const zak = plat() ? 0 : Math.min(28, lengte * 0.12);
  const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2 - til];
  const [nx, ny] = lengte ? [-(y2 - y1) / lengte, (x2 - x1) / lengte] : [0, 1];
  const richting = ny < 0 || (ny === 0 && nx < 0) ? -1 : 1;
  const buig: [number, number] = [mx + nx * zak * richting, my + ny * zak * richting];
  return { x1, y1, x2, y2, til, buig, pad: `M ${x1} ${y1 - til} Q ${buig[0]} ${buig[1]} ${x2} ${y2 - til}` };
}

/** De sporen van de losse verbindingen (die hangen boven de onderdelen), of juist van al het andere. */
function sporen(u: Uitkomst, til: Map<string, number>, kabels: boolean): Spoor[] {
  const uit: Spoor[] = [];
  for (const d of s.kring.delen) {
    const x = u.per[plekVan(d)];
    if (!x || (d.soort === 'kabel') !== kabels) continue;
    if (d.soort === 'kabel') {
      const b = kabelBaan(d);
      uit.push({ a: [b.x1, b.y1], b: [b.x2, b.y2], i: x.stroom, til: b.til, buig: b.buig });
      continue;
    }
    const h = plat() ? 0 : (til.get(plekVan(d)) ?? 0);
    if (d.soort === 'draad') {
      const p = puntenVan(d);
      for (let i = 0; i + 1 < p.length; i++) uit.push({ a: [...px(p[i])], b: [...px(p[i + 1])], i: x.stukken?.[i] ?? 0, til: h });
    } else uit.push({ a: [...px(d.van)], b: [...px(d.naar)], i: x.stroom, til: h });
  }
  return uit;
}

function tekenStroom(laag: SVGElement, u: Uitkomst, til: Map<string, number>, kabels: boolean) {
  const stil = rustig();
  for (const sp of sporen(u, til, kabels)) {
    const [van, naar] = sp.i >= 0 ? [sp.a, sp.b] : [sp.b, sp.a];
    const d = `M${van[0]} ${van[1] - sp.til} ${sp.buig ? `Q${sp.buig[0]} ${sp.buig[1]} ` : 'L'}${naar[0]} ${naar[1] - sp.til}`;
    if (Math.abs(sp.i) < NIETS) {
      // Een droog spoor: hier loopt niets.
      laag.appendChild(svg('path', { d, class: 'droog' }));
      continue;
    }
    const f = sterkte(sp.i);
    const breed = 2.5 + 4.5 * f;
    laag.appendChild(svg('path', { d, class: 'lint', 'stroke-width': breed + 6 }));
    laag.appendChild(svg('path', { d, class: 'lint-kern', 'stroke-width': breed }));
    if (stil) {
      // Stilstaande pijltjes in plaats van beweging.
      const l = Math.hypot(naar[0] - van[0], naar[1] - van[1]);
      const buig = sp.buig ?? [(van[0] + naar[0]) / 2, (van[1] + naar[1]) / 2 - sp.til];
      for (let a = 22; a < l - 10; a += 40) {
        /* Het punt en de richting op de lijn (recht, of de boog van een losse verbinding). */
        const t = a / l;
        const op = (i: 0 | 1) => (1 - t) ** 2 * van[i] + 2 * t * (1 - t) * (buig[i] + (i ? sp.til : 0)) + t * t * naar[i];
        const naast = (i: 0 | 1) => (1 - t) * (buig[i] + (i ? sp.til : 0) - van[i]) + t * (naar[i] - buig[i] - (i ? sp.til : 0));
        const n = Math.hypot(naast(0), naast(1)) || 1;
        const [ex, ey] = [naast(0) / n, naast(1) / n];
        const [cx, cy] = [op(0), op(1) - sp.til];
        laag.appendChild(svg('path', { class: 'lint-pijl', d: `M${cx - ex * 6 - ey * 6} ${cy - ey * 6 + ex * 6} L${cx + ex * 6} ${cy + ey * 6} L${cx - ex * 6 + ey * 6} ${cy - ey * 6 - ex * 6}` }));
      }
      continue;
    }
    // De stroming: zachte golfjes die met de stroom mee schuiven.
    const golf = Math.max(2, breed - 3);
    const periode = 26;
    const g = svg('path', { d, class: 'lint-golf', 'stroke-width': golf, 'stroke-dasharray': `14 12` });
    laag.appendChild(g);
    linten.push({ el: g, snel: 22 + 45 * f, periode });
  }
  if (lus) cancelAnimationFrame(lus);
  lus = 0;
  startLus();
}

/** Een LED die verkeerd om ligt houdt de stroom tegen als een dam (boven de onderdelen, anders zie je hem niet). */
function tekenDammen(laag: SVGElement, u: Uitkomst, til: Map<string, number>) {
  for (const d of s.kring.delen) {
    const x = u.per[plekVan(d)];
    if (!x?.sper) continue;
    const kant = x.sper === 'van' ? d.van : d.naar;
    const ander = x.sper === 'van' ? d.naar : d.van;
    const [kx, ky] = px(kant);
    const [ax, ay] = px(ander);
    const h = plat() ? 0 : (til.get(plekVan(d)) ?? 0);
    const deel = plat() ? 0.16 : 0.3;
    const [cx, cy] = [kx + (ax - kx) * deel, ky + (ay - ky) * deel - h];
    const acht = Array.from({ length: 8 }, (_, i) => {
      const hoek = Math.PI / 8 + (i * Math.PI) / 4;
      return `${cx + Math.cos(hoek) * 11} ${cy + Math.sin(hoek) * 11}`;
    });
    laag.appendChild(svg('path', { d: `M${acht.join(' L')} Z`, class: 'dam' }));
    laag.appendChild(svg('rect', { x: cx - 6, y: cy - 2, width: 12, height: 4, fill: '#fff' }));
  }
}

/* -------------------------------------------------------------------------------------- tekenen -- */

/** Kleur van het blokje (boven, zijkant) per soort, zoals in een echte doos. */
const BLOK: Record<Soort, [string, string]> = {
  draad: ['#b8c3d1', '#7f8b9c'],
  kabel: ['#e0533d', '#9c2f1f'],
  batterij: ['#c3ccd8', '#7d8899'],
  lamp: ['#f1ece0', '#bdb293'],
  led: ['#f2d0cd', '#bd8b86'],
  ledgroen: ['#cfe9d6', '#85b591'],
  weerstand: ['#e8dcc4', '#b29d73'],
  schakelaar: ['#dcd5f2', '#9a90c4'],
  knop: ['#dcd5f2', '#9a90c4'],
  magneet: ['#d2e5ef', '#8badbf'],
  aanraak: ['#e8d8ec', '#ad93b4'],
  sensor: ['#d6e8d0', '#97b58d'],
  motor: ['#dde2e8', '#a0a8b4'],
  zoemer: ['#e4ddcc', '#ab9f80'],
};
/** Hoe dik een blokje is (de zijkant op de bouwplaat). */
const DIKTE = (d: Deel) => (d.soort === 'draad' ? 8 : 15);
/** Een deel dat op een ander klikt, ligt een laagje hoger. */
const LAAG = 7;

function vormNaarSvg(v: Vorm): SVGElement {
  // De dikte in schermpixels, hoe ver het symbool ook geschaald is.
  const lijn = { stroke: '#172c49', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' };
  switch (v.t) {
    case 'lijn':
      return svg('line', { ...lijn, x1: v.x1, y1: v.y1, x2: v.x2, y2: v.y2, 'stroke-width': v.dik ? 6 : 3 });
    case 'cirkel':
      return svg('circle', { ...lijn, cx: v.cx, cy: v.cy, r: v.r, fill: v.vol ? '#172c49' : 'none' });
    case 'rect':
      return svg('rect', { ...lijn, x: v.x, y: v.y, width: v.w, height: v.h, fill: v.vol ? '#172c49' : 'none' });
    case 'pad':
      return svg('path', { ...lijn, d: v.d, fill: v.vol ? '#172c49' : 'none' });
    case 'tekst':
      return svg('g');
  }
}

/** De transformatie die het symbool (0..2 op de x-as, plus rechts) op het schema legt. */
function plaats(d: Deel): { transform: string; punt: (x: number, y: number) => [number, number] } {
  const [x0, y0] = px(d.van);
  const staand = d.van[0] === d.naar[0];
  const schaal = (lengteVanBak(bakSoort(d)) * CEL) / 2;
  const spiegel = d.stand === '<';
  const transform = `translate(${x0} ${y0}) rotate(${staand ? 90 : 0}) scale(${schaal}) ${spiegel ? 'translate(2 0) scale(-1 1)' : ''}`;
  const punt = (x: number, y: number): [number, number] => {
    const xs = spiegel ? 2 - x : x;
    const [a, b] = [xs * schaal, y * schaal];
    return staand ? [x0 - b, y0 + a] : [x0 + a, y0 + b];
  };
  return { transform, punt };
}

/** Hoe hoog elk deel ligt: verbindingsstukken onderop, een deel dat op een ander klikt een laagje hoger. */
function hoogten(): Map<string, number> {
  const uit = new Map<string, number>();
  const gelegd: Deel[] = [];
  /* Een losse verbinding hangt erboven en tilt niets op. */
  for (const d of s.kring.delen) if (d.soort === 'kabel') uit.set(plekVan(d), 0);
  const volgorde = [...s.kring.delen.filter((d) => d.soort === 'draad'), ...s.kring.delen.filter((d) => d.soort !== 'draad' && d.soort !== 'kabel')];
  for (const d of volgorde) {
    const mijn = knoppenVan(d).map(([k, r]) => `${k},${r}`);
    let laag = 0;
    for (const x of gelegd) {
      const deelt = knoppenVan(x).some(([k, r]) => mijn.includes(`${k},${r}`));
      if (deelt) laag = Math.max(laag, (uit.get(plekVan(x))! - DIKTE(x)) / LAAG + 1);
    }
    uit.set(plekVan(d), laag * LAAG + DIKTE(d));
    gelegd.push(d);
  }
  return uit;
}

/** Wat er bovenop een blokje staat, in een eigen assenstelsel: midden (0,0), plus rechts, liggend. */
function bovenkant(d: Deel, u: Uitkomst | null): SVGElement[] {
  // "Omhoog" op het scherm, in het assenstelsel van het blokje (dat 90 graden gedraaid en gespiegeld kan zijn).
  const staand = d.van[0] === d.naar[0];
  const spiegel = MET_KANT.includes(d.soort) && d.stand === '<';
  const op = (h: number): [number, number] => (staand ? [spiegel ? h : -h, 0] : [0, -h]);
  const x = u?.per[plekVan(d)];
  const dicht = isDicht(d, aan() ? s.wereld : RUST);
  const licht = aan() ? x?.licht : undefined;
  switch (d.soort) {
    case 'batterij': {
      const warm = aan() && u?.kortsluiting;
      // Twee penlites achter elkaar, elk met een min- en een pluskant; de plus (met het knopje) wijst naar de plus.
      const cel = (x0: number) => [
        svg('rect', { x: x0, y: -13, width: 34, height: 26, rx: 6, fill: warm ? '#d9623b' : '#4a5568' }),
        svg('rect', { x: x0 + 34, y: -5, width: 4, height: 10, rx: 1.5, fill: '#9aa5b5' }),
        tekst(x0 + 7, 5, '\u2212', 'blok-teken', { style: 'fill:#fff', 'text-anchor': 'middle' }),
        tekst(x0 + 27, 5, '+', 'blok-teken', { style: 'fill:#fff', 'text-anchor': 'middle' }),
      ];
      return [...cel(-40), ...cel(2)];
    }
    case 'lamp': {
      // Van bovenaf: een fitting, en het glazen bolletje dat er bovenuit steekt.
      const brandt = licht === 'fel' || licht === 'zwak';
      const [ox, oy] = op(6);
      return [
        svg('circle', { r: 19, fill: '#b9b1a0', stroke: '#8b8063', 'stroke-width': 2 }),
        ...(brandt ? [svg('circle', { cx: ox, cy: oy, r: licht === 'fel' ? 26 : 20, fill: '#ffd84a', opacity: licht === 'fel' ? 0.95 : 0.6, filter: 'url(#zacht)', class: 'bolgloed' })] : []),
        svg('circle', { cx: ox, cy: oy, r: 15, fill: `url(#glas-${licht === 'fel' ? 'fel' : licht === 'zwak' ? 'zwak' : 'uit'})`, stroke: brandt ? '#d79a00' : '#a89e7e', 'stroke-width': 1.5 }),
        svg('path', { d: `M${ox - 6} ${oy + 4} Q${ox - 3} ${oy - 6} ${ox} ${oy + 2} Q${ox + 3} ${oy - 6} ${ox + 6} ${oy + 4}`, fill: 'none', stroke: brandt ? '#fff7d1' : '#8b8063', 'stroke-width': brandt ? 2.5 : 1.5 }),
        svg('circle', { cx: ox - 5, cy: oy - 6, r: 3.5, fill: '#fff', opacity: 0.85 }),
      ];
    }
    case 'led':
    case 'ledgroen': {
      const kleur = d.soort === 'led' ? '#d8433a' : '#2b9a55';
      const brandt = licht && licht !== 'uit';
      const [ox, oy] = op(5);
      return [
        svg('circle', { r: 15, fill: '#5d4a4a' }),
        ...(brandt ? [svg('circle', { cx: ox, cy: oy, r: 20, fill: kleur, opacity: 0.85, filter: 'url(#zacht)', class: 'bolgloed' })] : []),
        svg('circle', { cx: ox, cy: oy, r: 12, fill: brandt ? `url(#led-${d.soort === 'led' ? 'rood' : 'groen'})` : kleur, opacity: brandt ? 1 : 0.55, stroke: '#3d2a2a', 'stroke-width': 1.5 }),
        svg('line', { x1: -15, y1: -9, x2: -15, y2: 9, stroke: '#3d2a2a', 'stroke-width': 3 }),
        svg('circle', { cx: ox - 4, cy: oy - 4, r: 3, fill: '#fff', opacity: brandt ? 0.95 : 0.5 }),
        tekst(36, 5, '+', 'blok-teken'),
      ];
    }
    case 'weerstand':
      return [
        svg('rect', { x: -24, y: -8, width: 48, height: 16, rx: 8, fill: '#d8c19a', stroke: '#8f7a52', 'stroke-width': 1.5 }),
        ...[-12, -4, 4].map((bx, i) => svg('rect', { x: bx, y: -8, width: 4, height: 16, fill: ['#8b4513', '#172c49', '#c0392b'][i] })),
      ];
    case 'schakelaar':
      return [
        svg('rect', { x: -26, y: -9, width: 52, height: 18, rx: 9, fill: '#5b5f86' }),
        svg('rect', { x: (d.stand === '1' ? 4 : -26) , y: -12, width: 22, height: 24, rx: 6, fill: '#fff', stroke: '#3c3f63', 'stroke-width': 2 }),
        svg('line', { x1: d.stand === '1' ? 10 : -20, y1: -5, x2: d.stand === '1' ? 10 : -20, y2: 5, stroke: '#3c3f63', 'stroke-width': 2 }),
        svg('line', { x1: d.stand === '1' ? 16 : -14, y1: -5, x2: d.stand === '1' ? 16 : -14, y2: 5, stroke: '#3c3f63', 'stroke-width': 2 }),
      ];
    case 'knop': {
      // Een huisje met een rood knopje erop: los steekt het 7 omhoog, ingedrukt nog maar 1.
      const [ox, oy] = op(dicht ? 1 : 7);
      const [sx, sy] = op(dicht ? 0 : 3);
      return [
        svg('circle', { r: 20, fill: '#6f7686' }),
        svg('circle', { r: 17, fill: '#8d93a3' }),
        svg('circle', { cx: sx, cy: sy, r: 13, fill: '#8a2620' }),
        svg('circle', { cx: ox, cy: oy, r: 13, fill: dicht ? '#b3362e' : '#dc4a3f', stroke: '#6e1f1a', 'stroke-width': 1.5 }),
        svg('circle', { cx: ox - 4, cy: oy - 4, r: 3.5, fill: '#fff', opacity: dicht ? 0.25 : 0.55 }),
      ];
    }
    case 'magneet':
      return [
        svg('ellipse', { rx: 30, ry: 10, fill: '#eef7fb', stroke: '#7b98a8', 'stroke-width': 2 }),
        svg('line', { x1: -26, y1: 0, x2: dicht ? 2 : -4, y2: dicht ? 0 : -3, stroke: '#5b6472', 'stroke-width': 3 }),
        svg('line', { x1: 26, y1: 0, x2: dicht ? -2 : 4, y2: dicht ? 0 : 3, stroke: '#5b6472', 'stroke-width': 3 }),
      ];
    case 'aanraak':
      return [
        svg('rect', { x: -24, y: -16, width: 48, height: 32, rx: 6, fill: '#c9ced6', stroke: '#7c8594', 'stroke-width': 1.5 }),
        svg('path', { d: 'M-18 -10 H14 M-14 -3 H18 M-18 4 H14 M-14 11 H18', stroke: '#6f7887', 'stroke-width': 2, fill: 'none' }),
      ];
    case 'sensor':
      return [
        svg('circle', { r: 15, fill: '#3b4a5e', stroke: '#24303f', 'stroke-width': 2 }),
        svg('circle', { r: 8, fill: s.wereld.licht || !aan() ? '#a9c6e3' : '#233042' }),
      ];
    case 'motor':
      return [svg('circle', { r: 21, fill: '#7f8896' }), svg('circle', { cx: op(4)[0], cy: op(4)[1], r: 20, fill: '#a9b1bc', stroke: '#626b78', 'stroke-width': 2 }), tekst(36, 5, '+', 'blok-teken')];
    case 'zoemer':
      return [
        svg('circle', { r: 20, fill: '#2d3748' }),
        ...[[-6, -6], [6, -6], [-6, 6], [6, 6], [0, 0]].map(([hx, hy]) => svg('circle', { cx: hx, cy: hy, r: 2.5, fill: '#8a94a5' })),
      ];
    default:
      return [];
  }
}

/**
 * Een losse verbinding (18-12-2026): een draadje met een lichte boog tussen twee punten, met een klemmetje op elk punt,
 * boven de onderdelen. In het schema een rechte lijn. Een brede onzichtbare lijn eronder maakt hem makkelijk te raken.
 */
function tekenKabel(d: Deel, u: Uitkomst | null): SVGElement {
  const plek = plekVan(d);
  const g = svg('g', { class: 'deel soort-kabel', 'data-plek': plek, role: 'button', tabindex: 0 });
  g.setAttribute('aria-label', hoofd(naamBak('kabel')));
  const { x1, y1, x2, y2, til, buig: [cx, cy], pad } = kabelBaan(d);
  const gekozen = s.gekozen === plekVan(d);
  const stroom = Math.abs(u?.per[plek]?.stroom ?? 0) > 1e-4 && aan() && !s.toonStroom;
  g.appendChild(svg('path', { d: pad, fill: 'none', stroke: 'transparent', 'stroke-width': 30, 'stroke-linecap': 'round' }));
  if (!plat()) g.appendChild(svg('path', { d: `M ${x1} ${y1 + 3} Q ${cx} ${cy + til + 3} ${x2} ${y2 + 3}`, fill: 'none', stroke: '#172c49', 'stroke-opacity': 0.12, 'stroke-width': 9, 'stroke-linecap': 'round' }));
  if (gekozen) g.appendChild(svg('path', { d: pad, fill: 'none', stroke: '#172c49', 'stroke-width': 14, 'stroke-linecap': 'round' }));
  g.appendChild(svg('path', { d: pad, fill: 'none', stroke: plat() ? '#172c49' : BLOK.kabel[1], 'stroke-width': plat() ? 4 : 9, 'stroke-linecap': 'round' }));
  if (!plat()) g.appendChild(svg('path', { d: pad, fill: 'none', stroke: stroom ? '#ffb347' : BLOK.kabel[0], 'stroke-width': 5, 'stroke-linecap': 'round' }));
  for (const [x, y] of [[x1, y1], [x2, y2]]) {
    if (!plat()) g.appendChild(svg('line', { x1: x, y1: y, x2: x, y2: y - til, stroke: BLOK.kabel[1], 'stroke-width': 7, 'stroke-linecap': 'round' }));
    g.appendChild(svg('circle', { cx: x, cy: y - til, r: plat() ? 5 : 9, fill: plat() ? '#172c49' : '#5b6575', stroke: '#ffffff', 'stroke-width': 2 }));
  }
  return g;
}

function tekenDeel(d: Deel, u: Uitkomst | null, til: number, namen: Map<string, string>): SVGElement {
  if (d.soort === 'kabel') return tekenKabel(d, u);
  const plek = plekVan(d);
  const g = svg('g', { class: `deel soort-${d.soort}`, 'data-plek': plek, role: 'button', tabindex: 0 });
  const [x1, y1] = px(d.van);
  const [x2, y2] = px(d.naar);
  const staand = d.van[0] === d.naar[0];
  const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
  const uit = u?.per[plek];
  const dicht = isDicht(d, aan() ? s.wereld : RUST);
  const gekozen = s.gekozen === plek;
  const vast = s.vast.includes(plek);
  const naam = namen.get(plek);
  g.setAttribute('aria-label', `${hoofd(naamBak(bakSoort(d)))}${naam ? ` ${naam}` : ''}${vast ? T('ligtVast') : ''}`);
  if (aan() && (d.soort === 'knop' || d.soort === 'aanraak')) g.setAttribute('aria-pressed', String(dicht));
  const h = plat() ? 0 : til;
  const [bx, by] = [mx, my - h];

  if (!plat()) {
    // Het blokje: schaduw, zijkant, bovenkant (een capsule van knopje tot knopje).
    const dik = d.soort === 'draad' ? 26 : 46;
    const lengte = Math.abs(x2 - x1) + Math.abs(y2 - y1);
    // Een uiteinde dat het met een ander deel deelt, stopt vóór het nopje: daar klikt een klik-nopje ze samen vast.
    const vrij = d.soort === 'draad' ? dik / 2 : 15;
    const kort = -Math.min(dik / 2 + 2, lengte / 4);
    const [eerst, laatst] = [gedeeldEind(d.van) ? kort : vrij, gedeeldEind(d.naar) ? kort : vrij];
    const breedte = lengte + eerst + laatst;
    const vorm = (dy: number, attrs: Record<string, string | number>) =>
      svg('rect', { x: -lengte / 2 - eerst, y: -dik / 2, width: breedte, height: dik, rx: Math.min(dik / 2, breedte / 2, 15), transform: `translate(${mx} ${my + dy}) rotate(${staand ? 90 : 0})`, ...attrs });
    const [boven, zij] = BLOK[d.soort];
    g.appendChild(vorm(4 - h + DIKTE(d), { fill: '#172c49', opacity: 0.12 }));
    g.appendChild(vorm(-h + DIKTE(d), { fill: zij }));
    g.appendChild(vorm(-h, { fill: boven, stroke: gekozen ? '#172c49' : categorieVan(bakSoort(d)).kleur, 'stroke-width': gekozen ? 4 : 2.5, 'stroke-dasharray': vast ? '6 4' : '' }));
    // Wat erop staat.
    if (d.soort !== 'draad') {
      const spiegel = MET_KANT.includes(d.soort) && d.stand === '<';
      g.appendChild(svg('g', { class: 'bovenop', transform: `translate(${bx} ${by}) rotate(${staand ? 90 : 0}) ${spiegel ? 'scale(-1 1)' : ''}` }, bovenkant(d, u)));
    }
    // De drukknopjes: bij een verbindingsstuk op elk punt, bij een onderdeel alleen aan de uiteinden.
    for (const p of knoppenVan(d)) {
      if (gedeeldEind(p) && (sleutel(p) === sleutel(d.van) || sleutel(p) === sleutel(d.naar))) continue;
      const [cx, cy] = px(p);
      // Een nopje dat omhoog steekt: zijkant en bovenkant.
      g.appendChild(svg('rect', { x: cx - 7, y: cy - h - 5, width: 14, height: 6, fill: '#8e9bad' }));
      g.appendChild(svg('ellipse', { cx, cy: cy - h + 1, rx: 7, ry: 3.5, fill: '#8e9bad' }));
      g.appendChild(svg('circle', { cx, cy: cy - h - 5, r: 7, fill: '#f7f8fa', stroke: '#5c6b82', 'stroke-width': 1.5 }));
      if (!aan()) g.appendChild(svg('circle', { cx, cy: cy - h - 4, r: 13, class: 'eind', 'data-knop': sleutel(p) }));
    }
  } else {
    if (gekozen) g.appendChild(svg('rect', { x: Math.min(x1, x2) - 24, y: Math.min(y1, y2) - 24, width: Math.abs(x2 - x1) + 48, height: Math.abs(y2 - y1) + 48, rx: 12, fill: 'none', stroke: '#172c49', 'stroke-width': 3, 'stroke-dasharray': '6 4' }));
    // Een onzichtbaar vlak om op te tikken: een lijn is te smal voor een vinger.
    g.appendChild(svg('rect', { x: Math.min(x1, x2) - 22, y: Math.min(y1, y2) - 22, width: Math.abs(x2 - x1) + 44, height: Math.abs(y2 - y1) + 44, fill: 'transparent' }));
    const { transform, punt } = plaats(d);
    const vormen = symbool(d.soort, dicht);
    const achter = d.soort === 'draad' ? [] : [svg('rect', { x: 0.5, y: -0.5, width: 1, height: 1, class: 'sym-achter' })];
    g.appendChild(svg('g', { transform }, [...achter, ...vormen.map(vormNaarSvg)]));
    for (const v of vormen) {
      if (v.t !== 'tekst') continue;
      const [tx, ty] = punt(v.x, v.y);
      g.appendChild(tekst(tx, ty + 6, v.tekst, 'symtekst', { 'text-anchor': 'middle' }));
    }
    if (!aan()) for (const p of knoppenVan(d)) g.appendChild(svg('circle', { cx: px(p)[0], cy: px(p)[1], r: 14, class: 'eind', 'data-knop': sleutel(p) }));
  }

  // Licht: een gloed met stralen (vorm, niet alleen kleur); fel heeft er meer dan zwak.
  if (aan() && uit?.licht && uit.licht !== 'uit') {
    const kleur = d.soort === 'led' ? '#ff4b4b' : d.soort === 'ledgroen' ? '#36d17a' : '#ffd84a';
    // Fel heeft acht stralen, zwak vier (vorm, niet alleen kleur). In het schema een zachte gloed achter het symbool.
    const r = uit.licht === 'fel' ? 30 : 24;
    // Boven het witte vlakje van het symbool, met multiply: de lijnen van het symbool blijven donker.
    if (plat()) g.appendChild(svg('circle', { cx: bx, cy: by, r: r + 6, fill: kleur, opacity: uit.licht === 'fel' ? 0.75 : 0.45, filter: 'url(#zacht)', class: 'gloed', style: 'mix-blend-mode:multiply' }));
    const n = uit.licht === 'fel' ? 8 : 4;
    const [ox, oy] = plat() ? [0, 0] : [0, -5];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3;
      g.appendChild(svg('line', { x1: bx + ox + Math.cos(a) * r, y1: by + oy + Math.sin(a) * r, x2: bx + ox + Math.cos(a) * (r + 8), y2: by + oy + Math.sin(a) * (r + 8), stroke: '#c58a00', 'stroke-width': 3, 'stroke-linecap': 'round', class: 'straal' }));
    }
  }
  // Motor: een propeller die draait, met een pijl voor de richting.
  if (d.soort === 'motor') {
    const draait = aan() ? uit?.draait : null;
    const lang = plat() ? 14 : 24;
    const [px0, py0] = plat() ? [bx, by - 34] : [bx, by - 12];
    if (!plat()) g.appendChild(svg('rect', { x: bx - 3, y: by - 12, width: 6, height: 12, fill: '#4a5568' }));
    const blad = svg('g', { class: draait ? `propeller ${draait}` : 'propeller', style: `transform-origin: ${px0}px ${py0}px` });
    for (let i = 0; i < 3; i++) blad.appendChild(svg('ellipse', { cx: px0, cy: py0 - lang, rx: lang / 3, ry: lang, fill: '#5b46bd', opacity: 0.9, transform: `rotate(${i * 120} ${px0} ${py0})` }));
    blad.appendChild(svg('circle', { cx: px0, cy: py0, r: 5, fill: '#172c49' }));
    g.appendChild(blad);
    if (draait) {
      const rechts = draait === 'rechts';
      const r = lang + 10;
      g.appendChild(svg('path', { d: rechts ? `M${px0 + r * 0.7} ${py0 - r * 0.7} A${r} ${r} 0 0 1 ${px0 + r * 0.7} ${py0 + r * 0.7}` : `M${px0 - r * 0.7} ${py0 - r * 0.7} A${r} ${r} 0 0 0 ${px0 - r * 0.7} ${py0 + r * 0.7}`, stroke: '#172c49', 'stroke-width': 3, fill: 'none', 'marker-end': 'url(#pijl)' }));
    }
  }
  // Zoemer: trillen en geluidsgolven.
  if (d.soort === 'zoemer' && aan() && uit?.zoemt) {
    g.classList.add('trilt');
    for (let i = 1; i <= 3; i++) g.appendChild(svg('path', { class: 'golf', style: `animation-delay:${i * 0.15}s`, d: `M${bx + 20 + i * 8} ${by - 10 - i * 4} Q${bx + 28 + i * 10} ${by} ${bx + 20 + i * 8} ${by + 10 + i * 4}`, stroke: '#172c49', 'stroke-width': 3, fill: 'none' }));
  }
  // Kortsluiting: de batterij wordt warm (golfjes erboven), rustig.
  if (d.soort === 'batterij' && aan() && u?.kortsluiting) {
    for (let i = -1; i <= 1; i++) g.appendChild(svg('path', { class: 'warm', d: `M${bx + i * 16} ${by - 30} q5 -7 0 -14 q-5 -7 0 -14`, stroke: '#c2410c', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }));
  }
  if (aan() && uit?.stuk) g.appendChild(svg('path', { d: `M${bx - 14} ${by - 14} L${bx + 14} ${by + 14} M${bx + 14} ${by - 14} L${bx - 14} ${by + 14}`, stroke: '#b3261e', 'stroke-width': 5 }));
  // Een hand voor de lichtsensor als het donker is.
  if (d.soort === 'sensor' && aan() && !s.wereld.licht) g.appendChild(hand(bx, by));
  if (d.soort === 'sensor' && aan() && s.wereld.licht) {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.45;
      g.appendChild(svg('line', { x1: bx + Math.cos(a) * 22, y1: by + Math.sin(a) * 22, x2: bx + Math.cos(a) * 32, y2: by + Math.sin(a) * 32, stroke: '#b07900', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    }
  }
  // Een vinger op de aanraakschakelaar.
  if (d.soort === 'aanraak' && aan() && s.wereld.vinger) g.appendChild(vinger(bx, by));

  // Eén label per onderdeel, binnen het blokje tussen het midden en een uiteinde: de naam (A, B, …, dezelfde als in
  // het verslag) als die er is, anders het nummer van de bouwsteen. Zo vallen labels nooit over elkaar of over een ander deel.
  const nummer = s.labels[bakSoort(d)];
  const merk = naam ?? (plat() ? undefined : nummer);
  if (merk) {
    const lengte = Math.abs(x2 - x1) + Math.abs(y2 - y1);
    // Draad van één vakje: op het midden; batterij: tussen de twee cellen; anders 40 voorbij het midden, voorbij het bolletje.
    const verder = d.soort === 'batterij' || lengte <= CEL ? 0 : Math.min(34, lengte / 2 - 30);
    const [rx, ry] = staand ? [0, y2 > y1 ? verder : -verder] : [x2 > x1 ? verder : -verder, 0];
    let [lx, ly] = [bx + rx, by + ry];
    // In het schema naast het symbool.
    if (plat()) [lx, ly] = staand ? [bx + 30, by] : [bx, by + 30];
    if (d.soort === 'draad' && !plat() && lengte > CEL) [lx, ly] = staand ? [bx, y1 + (y2 > y1 ? CEL / 2 : -CEL / 2) - h] : [x1 + (x2 > x1 ? CEL / 2 : -CEL / 2), by];
    const breed = Math.max(22, merk.length * 9 + 10);
    g.appendChild(svg('rect', { x: lx - breed / 2, y: ly - 11, width: breed, height: 22, rx: 11, fill: '#fff', stroke: naam ? '#5b46bd' : '#8a97ab', 'stroke-width': 2, class: 'merk' }));
    g.appendChild(tekst(lx, ly + 5, merk, naam ? 'naamtekst' : 'label', { 'text-anchor': 'middle' }));
  }
  return g;
}

function hand(x: number, y: number): SVGElement {
  const huid = { fill: '#e8c3a0', stroke: '#9c7a5c', 'stroke-width': 2 };
  return svg('g', { class: 'hand', 'aria-hidden': 'true' }, [
    ...[-15, -5, 5, 15].map((fx, i) => svg('rect', { x: x + fx - 5, y: y - 34 + (i === 0 || i === 3 ? 6 : 0), width: 10, height: 26, rx: 5, ...huid })),
    svg('ellipse', { cx: x, cy: y + 2, rx: 24, ry: 20, ...huid }),
  ]);
}
function vinger(x: number, y: number): SVGElement {
  return svg('g', { class: 'hand', 'aria-hidden': 'true' }, [
    svg('rect', { x: x - 9, y: y - 6, width: 18, height: 44, rx: 9, fill: '#e8c3a0', stroke: '#9c7a5c', 'stroke-width': 2 }),
    svg('rect', { x: x - 5, y: y - 3, width: 10, height: 9, rx: 4, fill: '#f6ddc8' }),
  ]);
}
function magneetje(x: number, y: number): SVGElement {
  return svg('g', { class: 'magneetje', role: 'button', tabindex: 0, 'aria-label': s.wereld.magneet ? T('magneetBij') : T('magneetSleep') }, [
    svg('rect', { x: x - 24, y: y - 24, width: 48, height: 48, fill: 'transparent' }),
    svg('path', { d: `M${x - 14} ${y + 14} V${y - 2} A14 14 0 0 1 ${x + 14} ${y - 2} V${y + 14}`, fill: 'none', stroke: '#9aa5b5', 'stroke-width': 11 }),
    svg('rect', { x: x - 19.5, y: y + 6, width: 11, height: 10, fill: '#c0392b' }),
    svg('rect', { x: x + 8.5, y: y + 6, width: 11, height: 10, fill: '#2f5fb3' }),
    tekst(x - 14, y + 30, T('poolNoord'), 'pool', { 'text-anchor': 'middle' }),
    tekst(x + 14, y + 30, T('poolZuid'), 'pool', { 'text-anchor': 'middle' }),
  ]);
}

/* ---------------------------------------------------------------------------------------- scherm -- */

const app = document.getElementById('app')!;
const balk = el('div', { class: 'balk' });
const standKnoppen = el('div', { class: 'wissel', role: 'group', 'aria-label': T('stand') });
const knopBouwen = el('button', { class: 'slab', type: 'button', 'data-stand': 'bouwen' }, T('bouwen'));
const knopProbeer = el('button', { class: 'slab', type: 'button', 'data-stand': 'uitproberen', 'data-qa': 'aan' }, T('uitproberen'));
standKnoppen.append(knopBouwen, knopProbeer);
const weergaveKnoppen = el('div', { class: 'wissel', role: 'group', 'aria-label': T('weergave') });
const knopPlaat = el('button', { class: 'slab', type: 'button', 'data-weergave': 'bouwplaat' }, T('bouwplaat'));
const knopSchema = el('button', { class: 'slab', type: 'button', 'data-weergave': 'schema' }, T('schema'));
weergaveKnoppen.append(knopPlaat, knopSchema);
const knopStroom = el('button', { class: 'slab', type: 'button', 'data-qa': 'stroom' }, T('toonStroom'));
const knopGeluid = el('button', { class: 'slab', type: 'button', 'data-qa': 'geluid' }, T('geluid'));
const knopMeet = el('button', { class: 'slab', type: 'button', 'data-qa': 'meet' }, T('meet'));
const knopVoorbeeld = el('button', { class: 'slab', type: 'button', 'data-qa': 'voorbeelden', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, T('voorbeelden'));
const kiesNiveau = el('select', { class: 'slab niveau', 'data-qa': 'niveau', 'aria-label': T('niveau'), title: T('niveau') });
for (const n of NIVEAUS) kiesNiveau.appendChild(el('option', { value: n }, T(n)));
const knopMaat = el('button', { class: 'slab', type: 'button', 'data-qa': 'maat' });
const knopLeeg = el('button', { class: 'slab', type: 'button' }, T('leegBord'));
const knopTerug = el('button', { class: 'slab klein', type: 'button', 'aria-label': T('ongedaan'), title: T('ongedaan'), 'data-qa': 'ongedaan' }, '\u21B6');
const knopVooruit = el('button', { class: 'slab klein', type: 'button', 'aria-label': T('opnieuw'), title: T('opnieuw'), 'data-qa': 'opnieuw' }, '\u21B7');
const geschiedKnoppen = el('div', { class: 'wissel', role: 'group', 'aria-label': T('geschiedenis') });
geschiedKnoppen.append(knopTerug, knopVooruit);
balk.append(standKnoppen, weergaveKnoppen, knopStroom, knopMeet, knopGeluid, geschiedKnoppen, knopLeeg, knopMaat, knopVoorbeeld, kiesNiveau);
const wereldBalk = el('div', { class: 'balk wereld', hidden: '' });
const werk = el('div', { class: 'werk' });
const bakEl = el('div', { class: 'bak', role: 'listbox', 'aria-label': T('onderdelen') });
const bordVak = el('div', { class: 'bordvak' });
const bord = svg('svg', { class: 'bord', role: 'application', 'aria-label': T('grondplaat') }) as SVGSVGElement;
bordVak.appendChild(bord);
// De werkbalk van het gekozen onderdeel: zwevend bij het onderdeel, in het bordvak.
const deelBalk = el('div', { class: 'deelbalk', role: 'toolbar', 'aria-label': T('onderdeel'), hidden: '' });
bordVak.appendChild(deelBalk);
const aankondiging = el('div', { class: 'alleen-voorlezen', role: 'status', 'aria-live': 'polite' });
const melding = el('div', { class: 'melding', role: 'status', 'aria-live': 'polite' });
const verslag = el('ul', { class: 'verslag', 'aria-live': 'polite' });
/* In Uitproberen staat hier, op de plek van de bak, wat er gebeurt: zo blijft het bord op zijn plaats. */
const paneel = el('section', { class: 'paneel', 'aria-label': T('watGebeurt'), hidden: '' });
const hulpVak = el('div', { class: 'hulpvak', role: 'status', 'aria-live': 'polite' });
paneel.append(el('h2', {}, T('watGebeurt')), wereldBalk, verslag, hulpVak);
werk.append(bakEl, paneel, bordVak);
app.append(balk, werk, melding, aankondiging);

const WERELD: { sleutel: keyof Toestand; soort: Soort; aan: string; uit: string }[] = [
  { sleutel: 'knop', soort: 'knop', aan: T('knopAan'), uit: T('knopUit') },
  { sleutel: 'magneet', soort: 'magneet', aan: T('magneetAan'), uit: T('magneetUit') },
  { sleutel: 'vinger', soort: 'aanraak', aan: T('vingerAan'), uit: T('vingerUit') },
  { sleutel: 'licht', soort: 'sensor', aan: T('lichtAan'), uit: T('lichtUit') },
];

/** Een klein icoon per categorie (wit op het gekleurde rondje), zodat je ze niet alleen aan de kleur herkent. */
function catIcoon(id: CategorieId): SVGElement {
  const lijn = { stroke: '#fff', 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  const vorm: Record<CategorieId, SVGElement[]> = {
    stroom: [svg('rect', { x: 4, y: 8, width: 13, height: 8, rx: 2, ...lijn }), svg('rect', { x: 17, y: 10.5, width: 3, height: 3, fill: '#fff' })],
    verbinden: [svg('line', { x1: 6, y1: 12, x2: 18, y2: 12, ...lijn }), svg('circle', { cx: 5, cy: 12, r: 2.5, fill: '#fff' }), svg('circle', { cx: 19, cy: 12, r: 2.5, fill: '#fff' })],
    schakelaars: [svg('circle', { cx: 5, cy: 16, r: 2, fill: '#fff' }), svg('line', { x1: 5, y1: 16, x2: 16, y2: 8, ...lijn }), svg('circle', { cx: 19, cy: 16, r: 2, ...lijn })],
    licht: [svg('circle', { cx: 12, cy: 10, r: 5.5, ...lijn }), svg('line', { x1: 10, y1: 18, x2: 14, y2: 18, ...lijn })],
    beweging: [svg('circle', { cx: 9, cy: 12, r: 2.5, fill: '#fff' }), svg('path', { d: 'M9 9.5 V4 M11.2 13.2 L15.5 16.5 M6.8 13.2 L2.5 16.5', ...lijn }), svg('path', { d: 'M17 8 Q20 12 17 16', ...lijn })],
    weerstand: [svg('line', { x1: 3, y1: 12, x2: 7, y2: 12, ...lijn }), svg('rect', { x: 7, y: 9, width: 10, height: 6, rx: 1, ...lijn }), svg('line', { x1: 17, y1: 12, x2: 21, y2: 12, ...lijn })],
  };
  return svg('svg', { viewBox: '0 0 24 24', class: 'cat-icoon', 'aria-hidden': 'true' }, vorm[id]);
}

/** Het kaartje-plaatje: hetzelfde blokje als op de bouwplaat, liggend, met het randje van zijn categorie. */
function miniBlok(b: BakSoort): SVGElement {
  if (b === 'kabel') {
    /* Een draadje met twee klemmetjes, zoals op de plaat. */
    return svg('svg', { viewBox: '-75 -30 150 50', class: 'mini', 'aria-hidden': 'true' }, [
      svg('path', { d: 'M -48 0 Q 0 22 48 0', fill: 'none', stroke: BLOK.kabel[1], 'stroke-width': 9, 'stroke-linecap': 'round' }),
      svg('path', { d: 'M -48 0 Q 0 22 48 0', fill: 'none', stroke: BLOK.kabel[0], 'stroke-width': 5, 'stroke-linecap': 'round' }),
      svg('circle', { cx: -48, cy: 0, r: 9, fill: '#5b6575', stroke: '#fff', 'stroke-width': 2 }),
      svg('circle', { cx: 48, cy: 0, r: 9, fill: '#5b6575', stroke: '#fff', 'stroke-width': 2 }),
    ]);
  }
  const soort = soortVanBak(b);
  const l = lengteVanBak(b);
  const d = legDeel(soort, [0, 0], [l, 0]);
  const lengte = l * CEL;
  const dik = soort === 'draad' ? 26 : 46;
  const over = soort === 'draad' ? dik / 2 : 15;
  const [boven, zij] = BLOK[soort];
  const blok = (dy: number, attrs: Record<string, string | number>) =>
    svg('rect', { x: -lengte / 2 - over, y: -dik / 2 + dy, width: lengte + over * 2, height: dik, rx: Math.min(over, dik / 2), ...attrs });
  const kind = [blok(DIKTE(d), { fill: zij }), blok(0, { fill: boven, stroke: categorieVan(b).kleur, 'stroke-width': 3 })];
  if (soort !== 'draad') kind.push(svg('g', {}, bovenkant(d, null)));
  for (const p of knoppenVan(d)) {
    const cx = -lengte / 2 + p[0] * CEL;
    kind.push(svg('rect', { x: cx - 7, y: -5, width: 14, height: 6, fill: '#8e9bad' }), svg('circle', { cx, cy: -5, r: 7, fill: '#f7f8fa', stroke: '#5c6b82', 'stroke-width': 1.5 }));
  }
  const w = Math.max(lengte + over * 2 + 8, 150);
  return svg('svg', { viewBox: `${-w / 2} ${-dik / 2 - 14} ${w} ${dik + DIKTE(d) + 20}`, class: 'mini', 'aria-hidden': 'true' }, kind);
}

const inBak = (b: BakSoort) => {
  /* Geen verbindingsstukken van 2 tot 6 punten meer in de bak: één soort verbinding, tussen twee punten naar keuze. */
  if (isVastStuk(b)) return false;
  const vanaf = VANAF[soortVanBak(b)];
  if (vanaf && !haalt(vanaf)) return false;
  if (s.bak && (s.bak[b] ?? 0) === 0 && !s.vastTel?.get(b)) return false;
  return !s.categorieen || s.categorieen.includes(categorieVan(b).id);
};

/** Waar een onderdeel uit de bak zou landen: vanaf het dichtstbijzijnde nopje, naar rechts (of waar het past). */
function bakKandidaat(b: BakSoort, e: PointerEvent): { n: Deel; ok: boolean } | null {
  const r = bord.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null;
  const [x, y] = bordPunt(e);
  const p: Punt = [Math.round((x - RAND) / CEL), Math.round((y - RAND) / CEL)];
  const kan = eindpunten(p, b);
  const l = lengteVanBak(b);
  return kan.length ? { n: legDeel(soortVanBak(b), p, kan[0]), ok: true } : { n: legDeel(soortVanBak(b), p, [p[0] + l, p[1]]), ok: false };
}

/** Een onderdeel dat uit de bak op de plaat is gesleept: leg het vanaf het dichtstbijzijnde punt, naar rechts als dat past. */
function sleepNaar(b: BakSoort, e: PointerEvent) {
  const r = bord.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
  const [x, y] = bordPunt(e);
  const p: Punt = [Math.max(0, Math.min(s.kring.breed - 1, Math.round((x - RAND) / CEL))), Math.max(0, Math.min(s.kring.hoog - 1, Math.round((y - RAND) / CEL)))];
  s.keuze = b;
  s.beginPunt = null;
  s.gekozen = null;
  const kan = eindpunten(p, b);
  if (!kan.length) return tikPunt(p);
  leg(p, kan[0]);
  /* Slepen legt er één neer: daarna is je hand leeg en staat het nieuwe deel klaar om te draaien. */
  s.keuze = null;
  s.gekozen = plekVan(legDeel(soortVanBak(b), p, kan[0]));
  teken();
}

let bakScroll = 0;
/**
 * De bak, zoals het blokkenpalet van Scratch: links de categorieën (rondje met kleur en icoon, naam eronder), rechts
 * één lijst met een kopje per categorie. Een tik op een categorie scrollt naar het kopje; tijdens het scrollen licht de
 * categorie op waar je bent. Een kaartje sleep je naar de plaat, of tik je aan en dan tik je op de plaat.
 */
function tekenBak() {
  const oud = bakEl.querySelector<HTMLElement>('.bak-lijst');
  if (oud) bakScroll = oud.scrollTop;
  bakEl.replaceChildren();
  bakEl.removeAttribute('role');
  bakEl.hidden = aan();
  const cats = CATEGORIEEN.map((c) => ({ c, soorten: c.soorten.filter(inBak) })).filter((x) => x.soorten.length > 0);
  const balkEl = el('div', { class: 'cat-balk', role: 'group', 'aria-label': T('categorieen') });
  const lijst = el('div', { class: 'bak-lijst', role: 'listbox', 'aria-label': T('onderdelen') });
  const knoppen: HTMLButtonElement[] = [];
  for (const { c, soorten } of cats) {
    const kat = el('button', { class: 'cat', type: 'button', 'data-cat': c.id, style: `--cat:${c.kleur}` });
    const rond = el('span', { class: 'cat-rond' });
    rond.appendChild(catIcoon(c.id));
    kat.append(rond, el('span', { class: 'cat-naam' }, categorieNaam(c.id, TAAL)));
    kat.addEventListener('click', () => {
      const kop = lijst.querySelector<HTMLElement>(`[data-kop="${c.id}"]`);
      if (kop) lijst.scrollTo({ top: kop.offsetTop, behavior: rustig() ? 'auto' : 'smooth' });
    });
    knoppen.push(kat);
    balkEl.appendChild(kat);
    lijst.appendChild(el('div', { class: 'bak-kop', 'data-kop': c.id, style: `--cat:${c.kleur}` }, categorieNaam(c.id, TAAL)));
    for (const b of soorten) {
      const over = overInBak(b);
      const kaart = el('button', { class: `slab bakdeel${s.keuze === b ? ' gekozen' : ''}`, type: 'button', role: 'option', 'aria-selected': String(s.keuze === b), 'data-bak': b, style: `--cat:${c.kleur}` });
      kaart.appendChild(miniBlok(b));
      const tekstEl = el('span', { class: 'kaart-tekst' });
      tekstEl.appendChild(el('span', { class: 'naam' }, hoofd(naamBak(b))));
      // Alleen tellen als er echt weinig zijn; anders is het ruis.
      const beperkt = over !== Infinity && (s.bak?.[b] ?? 0) + (s.vastTel?.get(b) ?? 0) <= 9;
      if (beperkt) tekstEl.appendChild(el('span', { class: 'tel' }, over <= 0 ? T('op') : T('nog', { n: over })));
      kaart.appendChild(tekstEl);
      if (s.labels[b]) kaart.appendChild(el('span', { class: 'label' }, s.labels[b]!));
      if (over <= 0) kaart.setAttribute('disabled', '');
      kaart.addEventListener('click', () => {
        s.keuze = s.keuze === b ? null : b;
        s.beginPunt = null;
        s.gekozen = null;
        s.fout = '';
        teken();
      });
      // Slepen: na een paar pixels volgt een plaatje de vinger of muis; los op de plaat = leggen.
      kaart.addEventListener('pointerdown', (e) => {
        if (kaart.hasAttribute('disabled') || e.button !== 0) return;
        const [sx, sy] = [e.clientX, e.clientY];
        let geest: HTMLElement | null = null;
        const beweeg = (m: PointerEvent) => {
          if (!geest && Math.hypot(m.clientX - sx, m.clientY - sy) < 8) return;
          if (!geest) {
            geest = el('div', { class: 'geest', 'aria-hidden': 'true' });
            geest.appendChild(miniBlok(b));
            document.body.appendChild(geest);
          }
          geest.style.left = `${m.clientX}px`;
          geest.style.top = `${m.clientY}px`;
          const k = bakKandidaat(b, m);
          tekenSpook(k?.n ?? null, k?.ok ?? true);
        };
        const los = (m: PointerEvent) => {
          window.removeEventListener('pointermove', beweeg);
          window.removeEventListener('pointerup', los);
          window.removeEventListener('pointercancel', los);
          if (!geest) return;
          geest.remove();
          tekenSpook(null, true);
          if (m.type === 'pointerup') sleepNaar(b, m);
        };
        window.addEventListener('pointermove', beweeg);
        window.addEventListener('pointerup', los);
        window.addEventListener('pointercancel', los);
      });
      lijst.appendChild(kaart);
    }
  }
  const actief = () => {
    let id = cats[0]?.c.id;
    for (const kop of lijst.querySelectorAll<HTMLElement>('.bak-kop')) if (kop.offsetTop <= lijst.scrollTop + 12) id = kop.dataset.kop as CategorieId;
    for (const k of knoppen) {
      const ja = k.dataset.cat === id;
      k.classList.toggle('actief', ja);
      if (ja) k.setAttribute('aria-current', 'true');
      else k.removeAttribute('aria-current');
    }
  };
  lijst.addEventListener('scroll', actief, { passive: true });
  bakEl.append(balkEl, lijst);
  lijst.scrollTop = bakScroll;
  actief();
}

function eindpunten(p: Punt, b: BakSoort): Punt[] {
  const l = lengteVanBak(b);
  const soort = soortVanBak(b);
  return ([[l, 0], [-l, 0], [0, l], [0, -l]] as const)
    .map(([dk, dr]) => [p[0] + dk, p[1] + dr] as Punt)
    .filter((q) => kanErbij(s.kring, legDeel(soort, p, q)));
}

let laatsteUitkomst: Uitkomst | null = null;
/** Hoeveel delen op elk punt (`k,r`) met een uiteinde eindigen: twee of meer = een klik-nopje, de blokjes schuiven niet over elkaar. */
let einden = new Map<string, number>();
const sleutel = (p: Punt) => `${p[0]},${p[1]}`;
const gedeeldEind = (p: Punt) => (einden.get(sleutel(p)) ?? 0) >= 2;
function uitkomst(): Uitkomst | null {
  return aan() ? simuleer(s.kring.breed, s.kring.hoog, s.kring.delen, s.wereld) : null;
}

function teken() {
  const { breed, hoog } = s.kring;
  const W = RAND * 2 + (breed - 1) * CEL;
  const H = RAND * 2 + (hoog - 1) * CEL;
  const rand = plat() ? 0 : 12;
  bord.setAttribute('viewBox', `0 0 ${W} ${H + rand}`);
  bord.replaceChildren();
  const glas = (id: string, binnen: string, buiten: string) =>
    svg('radialGradient', { id, cx: '40%', cy: '38%', r: '65%' }, [svg('stop', { offset: '0%', 'stop-color': binnen }), svg('stop', { offset: '100%', 'stop-color': buiten })]);
  bord.appendChild(svg('defs', {}, [
    svg('filter', { id: 'zacht', x: '-60%', y: '-60%', width: '220%', height: '220%' }, [svg('feGaussianBlur', { stdDeviation: 6 })]),
    glas('glas-uit', '#ffffff', '#dcd6c6'),
    glas('glas-zwak', '#fffbe6', '#f3d873'),
    glas('glas-fel', '#ffffff', '#ffc51f'),
    glas('led-rood', '#ff9b94', '#c3271f'),
    glas('led-groen', '#9ff0bd', '#1f8a48'),
    svg('marker', { id: 'pijl', viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, [svg('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#172c49' })]),
  ]));
  if (!plat()) bord.appendChild(svg('rect', { x: 0, y: rand, width: W, height: H, rx: 18, class: 'plaat-rand' }));
  bord.appendChild(svg('rect', { x: 0, y: 0, width: W, height: H, rx: 18, class: plat() ? 'plaat schema' : 'plaat' }));
  const u = uitkomst();
  const oud = laatsteUitkomst;
  laatsteUitkomst = u;
  // Een zoemer die net begint, laat een korte toon horen.
  if (u && s.kring.delen.some((d) => d.soort === 'zoemer' && u.per[plekVan(d)]?.zoemt && !oud?.per[plekVan(d)]?.zoemt)) piep();
  const til = plat() ? new Map<string, number>() : hoogten();
  einden = new Map();
  for (const d of s.kring.delen) for (const p of [d.van, d.naar]) einden.set(sleutel(p), (einden.get(sleutel(p)) ?? 0) + 1);
  const namen = namenVanDelen();
  /* Een verbinding mag naar elk punt: dan geen kringetjes. */
  const doelen = s.keuze && s.beginPunt && s.keuze !== 'kabel' ? eindpunten(s.beginPunt, s.keuze) : [];
  // De knopjes van de plaat.
  for (let r = 0; r < hoog; r++)
    for (let k = 0; k < breed; k++) {
      const [cx, cy] = px([k, r]);
      if (plat()) bord.appendChild(svg('circle', { cx, cy, r: 3, class: 'punt' }));
      else {
        bord.appendChild(svg('circle', { cx, cy: cy + 3, r: 8, class: 'punt-voet' }));
        bord.appendChild(svg('circle', { cx, cy, r: 8, class: 'punt' }));
      }
      if (magDraad()) bord.appendChild(svg('circle', { cx, cy, r: 22, class: 'grijp', 'data-knop': `${k},${r}` }));
    }
  // Onderop de verbindingsstukken, daarop de onderdelen; wat hoger ligt, komt later.
  const volgorde = [...s.kring.delen].sort((a, b) => (til.get(plekVan(a)) ?? 0) - (til.get(plekVan(b)) ?? 0) || Number(a.soort !== 'draad') - Number(b.soort !== 'draad'));
  for (const d of volgorde) if (d.soort === 'draad') bord.appendChild(tekenDeel(d, u, til.get(plekVan(d)) ?? 0, namen));
  // De stroom, onder de onderdelen: hij loopt door de draadjes en onder het lampje door, het lampje zelf gloeit.
  linten = [];
  if (u && s.toonStroom) {
    const laag = svg('g', { class: 'stroom', 'aria-hidden': 'true' });
    bord.appendChild(laag);
    linten = [];
    tekenStroom(laag, u, til, false);
  }
  for (const d of volgorde) if (d.soort !== 'draad' && d.soort !== 'kabel') bord.appendChild(tekenDeel(d, u, til.get(plekVan(d)) ?? 0, namen));
  // De losse verbindingen hangen boven alles.
  for (const d of volgorde) if (d.soort === 'kabel') bord.appendChild(tekenKabel(d, u));
  if (u && s.toonStroom) {
    const laag = svg('g', { class: 'stroom', 'aria-hidden': 'true' });
    bord.appendChild(laag);
    tekenStroom(laag, u, til, true);
    tekenDammen(laag, u, til);
  }
  // De klik-nopjes: waar uiteinden samenkomen, één rond kapje op de hoogte van het hoogste blokje, met het nopje erop.
  if (!plat())
    for (const [k, n] of einden) {
      if (n < 2) continue;
      const p = k.split(',').map(Number) as Punt;
      const hier = s.kring.delen.filter((d) => sleutel(d.van) === k || sleutel(d.naar) === k);
      const h = Math.max(...hier.map((d) => til.get(plekVan(d)) ?? 0));
      const [cx, cy] = px(p);
      bord.appendChild(svg('g', { class: 'klik', 'aria-hidden': 'true', 'data-knop': k }, [
        svg('circle', { cx, cy: cy - h + 8, r: 17, fill: '#172c49', opacity: 0.12 }),
        svg('rect', { x: cx - 17, y: cy - h, width: 34, height: 6, fill: '#8e9bad' }),
        svg('circle', { cx, cy: cy - h + 6, r: 17, fill: '#8e9bad' }),
        svg('circle', { cx, cy: cy - h, r: 17, fill: '#c9d1dc', stroke: '#7d8a9c', 'stroke-width': 1.5 }),
        svg('rect', { x: cx - 7, y: cy - h - 5, width: 14, height: 6, fill: '#8e9bad' }),
        svg('circle', { cx, cy: cy - h - 5, r: 7, fill: '#f7f8fa', stroke: '#5c6b82', 'stroke-width': 1.5 }),
      ]));
    }
  if (u && s.toonStroom) {
    // De handen en de propeller liggen boven de stroom.
    for (const x of bord.querySelectorAll('.hand, .propeller')) bord.appendChild(x);
  } else if (lus) {
    cancelAnimationFrame(lus);
    lus = 0;
  }
  // Namen bij punten (A, B, …).
  for (const [plek, naam] of Object.entries(s.namen)) {
    if (plek.length !== 2) continue;
    const [cx, cy] = px([Number(plek[0]), Number(plek[1])]);
    bord.appendChild(tekst(cx + 12, cy - 12, naam, 'naamtekst'));
  }
  // Het magneetje.
  const magneten = s.kring.delen.filter((d) => d.soort === 'magneet');
  if (aan() && magneten.length) {
    const [mx, my] = s.magneetPlek ?? [W - 30, 30];
    bord.appendChild(magneetje(mx, my));
  }
  if (u && s.meet && magMeten()) tekenMeters(u, til);
  const hulp = u && s.hulpMag ? zoekMee(s.kring, s.wereld) : null;
  if (hulp && s.hulp) tekenHulp(hulp);
  // Tikvlakken voor het leggen (boven alles, alleen als er een onderdeel gekozen is).
  if (s.keuze && !aan()) {
    for (let r = 0; r < hoog; r++)
      for (let k = 0; k < breed; k++) {
        const p: Punt = [k, r];
        const isBegin = s.beginPunt && s.beginPunt[0] === k && s.beginPunt[1] === r;
        const isDoel = doelen.some((q) => q[0] === k && q[1] === r);
        const [cx, cy] = px(p);
        if (isBegin) bord.appendChild(svg('circle', { cx, cy, r: 16, class: 'begin' }));
        if (isDoel) bord.appendChild(svg('circle', { cx, cy, r: 16, class: 'doel' }));
        const vlak = svg('circle', { cx, cy, r: 28, class: 'tik', 'data-punt': `${k}${r}`, role: 'button', 'aria-label': T('punt', { k: k + 1, r: r + 1 }) });
        vlak.addEventListener('click', () => tikPunt(p));
        bord.appendChild(vlak);
      }
  }
  tekenBak();
  tekenBalken(u, namen, hulp);
}

const magMeten = () => (vrij() ? haalt('gevorderd') : s.metenMag);

/** Bij elk onderdeel hoeveel stroom er loopt, in milliampère, op twee cijfers afgerond: twee gelijke lampjes tonen hetzelfde getal. */
function tekenMeters(u: Uitkomst, til: Map<string, number>) {
  const laag = svg('g', { class: 'meters', 'aria-hidden': 'true' });
  for (const d of s.kring.delen) {
    if (d.soort === 'draad' || d.soort === 'kabel') continue;
    const mA = +(Math.abs(u.per[plekVan(d)]?.stroom ?? 0) * 1000).toPrecision(2);
    const [x1, y1] = px(d.van);
    const [x2, y2] = px(d.naar);
    const staand = x1 === x2;
    const h = plat() ? 0 : (til.get(plekVan(d)) ?? 0);
    const t = `${mA < 0.1 ? 0 : mA.toLocaleString(TAAL)} mA`;
    const breed = t.length * 9 + 18;
    const [cx, cy] = staand ? [x1 + 32 + breed / 2, (y1 + y2) / 2 - h] : [(x1 + x2) / 2, y1 - h - 40];
    laag.appendChild(svg('rect', { x: cx - breed / 2, y: cy - 12, width: breed, height: 24, rx: 12 }));
    laag.appendChild(tekst(cx, cy + 5, t, 'meter', { 'text-anchor': 'middle' }));
  }
  bord.appendChild(laag);
}

/** Waar de tip over gaat: een gestippelde ring om het deel of om het losse eind. */
function tekenHulp(h: Hulp) {
  const laag = svg('g', { class: 'hulplaag', 'aria-hidden': 'true' });
  for (const d of h.delen) {
    const p = vakVan(d).map(px);
    if (d.soort === 'kabel') {
      laag.appendChild(svg('path', { d: kabelBaan(d).pad, class: 'hulp-ring dik' }));
      continue;
    }
    const xs = p.map((q) => q[0]);
    const ys = p.map((q) => q[1]);
    const [x, y] = [Math.min(...xs) - 34, Math.min(...ys) - (plat() ? 34 : 46)];
    laag.appendChild(svg('rect', { x, y, width: Math.max(...xs) - x + 34, height: Math.max(...ys) - y + 34, rx: 20, class: 'hulp-ring' }));
  }
  for (const p of h.punten) laag.appendChild(svg('circle', { cx: px(p)[0], cy: px(p)[1] - (plat() ? 0 : 12), r: 26, class: 'hulp-ring' }));
  bord.appendChild(laag);
}
const HULP_TEKST: Record<Hulp['code'], Sleutel> = {
  geenBatterij: 'hulpGeenBatterij',
  kortsluiting: 'hulpKort',
  ledTeVeel: 'hulpLedStuk',
  geenVerbruiker: 'hulpGeenVerbruiker',
  goed: 'hulpGoed',
  open: 'hulpOpen',
  bedien: 'hulpBedien',
  donker: 'hulpDonker',
  ledOm: 'hulpLedOm',
  teWeinig: 'hulpTeWeinig',
  losEind: 'hulpLosEind',
  omweg: 'hulpOmweg',
  nietVerbonden: 'hulpNietVerbonden',
};

function zetKnop(b: HTMLButtonElement, gekozen: boolean) {
  b.setAttribute('aria-pressed', String(gekozen));
  b.classList.toggle('hoofd', gekozen);
}

function tekenBalken(u: Uitkomst | null, namen: Map<string, string>, hulp: Hulp | null) {
  zetKnop(knopBouwen, !aan());
  zetKnop(knopProbeer, aan());
  knopBouwen.hidden = !s.bouwenMag;
  standKnoppen.hidden = !s.bouwenMag;
  zetKnop(knopPlaat, !plat());
  zetKnop(knopSchema, plat());
  knopStroom.hidden = !aan();
  knopStroom.setAttribute('aria-pressed', String(s.toonStroom));
  knopStroom.classList.toggle('gekozen', s.toonStroom);
  knopGeluid.hidden = !aan() || !s.kring.delen.some((d) => d.soort === 'zoemer');
  knopGeluid.setAttribute('aria-pressed', String(s.geluid));
  knopGeluid.textContent = s.geluid ? T('geluidAan') : T('geluidUit');
  knopLeeg.hidden = aan();
  kiesNiveau.hidden = !vrij();
  kiesNiveau.value = s.niveau;
  /* Meten hoort bij Gevorderd; in een opdracht alleen als die erom vraagt. */
  knopMeet.hidden = !aan() || !magMeten();
  knopMeet.setAttribute('aria-pressed', String(s.meet));
  knopMeet.classList.toggle('gekozen', s.meet);
  knopVoorbeeld.hidden = aan() || !vrij() || !s.voorbeeldenMag;
  const groot = isGroot();
  knopMaat.hidden = aan() || !vrij() || !s.voorbeeldenMag || !haalt('verder') || (groot && !pastOp(KLEIN));
  knopMaat.textContent = T(groot ? 'kleinerBord' : 'groterBord');
  sluitVoorbeelden();
  paneel.hidden = !aan();
  hulpVak.replaceChildren();
  if (hulp && hulp.code !== 'goed') {
    if (s.hulp) hulpVak.appendChild(el('p', { class: 'hulp-tip', 'data-hulp': hulp.code }, hulp.delen.length ? overDeel(HULP_TEKST[hulp.code], hulp.delen[0]) : T(HULP_TEKST[hulp.code])));
    else {
      const b = knop(T('zoekMee'), () => {
        s.hulp = true;
        teken();
      });
      b.setAttribute('data-qa', 'zoekmee');
      hulpVak.append(el('p', {}, T('hulpVraag')), b);
    }
  } else if (hulp && s.hulp) hulpVak.appendChild(el('p', { class: 'hulp-tip goed', 'data-hulp': 'goed' }, T('hulpGoed')));
  // De wereld: alleen knoppen voor wat er ligt (ook voor wie niet kan slepen of vasthouden).
  wereldBalk.replaceChildren();
  for (const w of WERELD) {
    if (!s.kring.delen.some((d) => d.soort === w.soort)) continue;
    const ja = w.sleutel === 'licht' ? !s.wereld.licht : s.wereld[w.sleutel];
    const b = el('button', { class: `slab${ja ? ' gekozen' : ''}`, type: 'button', 'aria-pressed': String(ja) }, ja ? w.aan : w.uit);
    b.addEventListener('click', () => {
      s.wereld[w.sleutel] = !s.wereld[w.sleutel];
      if (w.sleutel === 'magneet') s.magneetPlek = null;
      teken();
    });
    wereldBalk.appendChild(b);
  }
  wereldBalk.hidden = !aan() || wereldBalk.childElementCount === 0;
  // Het gekozen deel: een kleine zwevende werkbalk ernaast.
  tekenWerkbalk();
  knopTerug.hidden = knopVooruit.hidden = aan();
  geschiedKnoppen.hidden = aan();
  knopTerug.disabled = terugStapel.length === 0;
  knopVooruit.disabled = vooruitStapel.length === 0;
  // Melding en verslag.
  melding.className = 'melding';
  verslag.replaceChildren();
  if (!u) {
    melding.textContent =
      s.fout ||
      (s.keuze
        ? s.keuze === 'kabel'
          ? T(s.beginPunt ? 'kabelEind' : 'kabelBegin')
          : s.beginPunt
            ? T('tikEind')
            : T('tikBegin', { naam: naamBak(s.keuze), Naam: hoofd(naamBak(s.keuze)) })
        : s.kring.delen.length
          ? T('tikDeel')
          : T('kies'));
    if (s.fout) melding.className = 'melding fout';
    return;
  }
  if (u.kortsluiting) {
    melding.textContent = T('kortsluiting');
    melding.className = 'melding fout';
  } else if (u.ledTeVeel.length) {
    melding.textContent = T('ledStuk');
    melding.className = 'melding fout';
  } else melding.textContent = s.toonStroom ? T('probeerStroom') : T('probeer');
  for (const d of s.kring.delen) {
    const x = u.per[plekVan(d)];
    if (!x) continue;
    let w = '';
    if (x.licht) w = x.stuk ? T('gaatStuk') : x.sper ? T('houdtTegen') : x.licht === 'uit' ? T('isUit') : x.licht === 'fel' ? T('brandtFel') : T('brandtZwak');
    else if (d.soort === 'motor') w = x.draait ? T(x.draait === 'rechts' ? 'draaitRechts' : 'draaitLinks') : T('staatStil');
    else if (d.soort === 'zoemer') w = x.zoemt ? T('zoemt') : T('isStil');
    else continue;
    const naam = namen.get(plekVan(d));
    const staat = x.stuk ? 'stuk' : x.draait || x.zoemt || (x.licht && x.licht !== 'uit') ? 'werkt' : 'stil';
    verslag.appendChild(el('li', { class: staat }, T('regel', { naam: `${hoofd(naamBak(bakSoort(d)))}${naam ? ` ${naam}` : ''}`, wat: w })));
  }
}

function knop(t: string, doe: () => void) {
  const b = el('button', { class: 'slab', type: 'button' }, t);
  b.addEventListener('click', doe);
  return b;
}

/* ------------------------------------------------------------- wijzigen, met ongedaan maken -- */

const terugStapel: Deel[][] = [];
const vooruitStapel: Deel[][] = [];
const MAX_STAPPEN = 60;
const naamVan = (d: Deel) => hoofd(naamBak(bakSoort(d)));
/** Een zin over een deel: {Naam} met hoofdletter, {naam} klein (fr/es zetten de naam achter een dubbele punt). */
const overDeel = (sleutel: Sleutel, d: Deel) => T(sleutel, { Naam: naamVan(d), naam: naamBak(bakSoort(d)) });
function zeg(t: string) {
  aankondiging.textContent = '';
  // Een nieuwe tekst, ook als hij hetzelfde is als de vorige: anders leest een schermlezer hem niet opnieuw voor.
  requestAnimationFrame(() => (aankondiging.textContent = t));
}
/** Elke wijziging aan de kring loopt hierlangs: geschiedenis, `gewijzigd` (met debounce), voorlezen, tekenen. */
function wijzig(delen: Deel[], wat: string, gekozen: Deel | null = null) {
  terugStapel.push(s.kring.delen);
  if (terugStapel.length > MAX_STAPPEN) terugStapel.shift();
  vooruitStapel.length = 0;
  s.kring.delen = delen;
  s.gekozen = gekozen && !aan() ? plekVan(gekozen) : null;
  s.fout = '';
  gewijzigd();
  if (wat) zeg(wat);
  teken();
  houFocus();
}
function ongedaan(terug = true) {
  const van = terug ? terugStapel : vooruitStapel;
  const naar = terug ? vooruitStapel : terugStapel;
  const vorig = van.pop();
  if (!vorig || aan()) return;
  naar.push(s.kring.delen);
  s.kring.delen = vorig;
  if (s.gekozen && !vorig.some((d) => plekVan(d) === s.gekozen)) s.gekozen = null;
  gewijzigd();
  zeg(terug ? T('ongedaanGemaakt') : T('opnieuwGedaan'));
  teken();
  houFocus();
}
/** Na het tekenen de focus terug op het gekozen onderdeel (het bord wordt opnieuw opgebouwd). */
function houFocus() {
  if (!s.gekozen) return;
  if (!bordVak.contains(document.activeElement) && document.activeElement !== document.body) return;
  (bord.querySelector(`.deel[data-plek="${s.gekozen}"]`) as SVGElement | null)?.focus({ preventScroll: true });
}

function vervang(oud: Deel, nieuw: Deel, wat = '') {
  wijzig(s.kring.delen.map((x) => (x === oud ? nieuw : x)), wat, nieuw);
}
function haalWeg(d: Deel) {
  wijzig(s.kring.delen.filter((x) => x !== d), overDeel('weggehaald', d));
}
const zonder = (d: Deel): Kring => ({ ...s.kring, delen: s.kring.delen.filter((x) => x !== d) });
/** Een deel op een andere plek, met dezelfde stand. */
const verschoven = (d: Deel, dk: number, dr: number): Deel => ({ ...d, van: [d.van[0] + dk, d.van[1] + dr], naar: [d.naar[0] + dk, d.naar[1] + dr] });
/** Schuif in kringetjes om (0,0) heen: eerst dichtbij. */
const OM = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const;

/** Een kwartslag met de klok mee: om het eerste nopje, het andere of het midden; wat past en het netst snapt. */
function gedraaid(d: Deel): Deel | null {
  const [dx, dy] = [d.naar[0] - d.van[0], d.naar[1] - d.van[1]];
  const l = Math.abs(dx) + Math.abs(dy);
  const spillen: Punt[] = [d.van, d.naar];
  if (l % 2 === 0) spillen.splice(1, 0, [d.van[0] + dx / 2, d.van[1] + dy / 2]);
  const rond = (q: Punt, m: Punt): Punt => [m[0] - (q[1] - m[1]), m[1] + (q[0] - m[0])];
  const k = zonder(d);
  for (const [sk, sr] of OM)
    for (const m of spillen) {
      const a = rond(d.van, m);
      const b = rond(d.naar, m);
      const n0 = legDeel(d.soort, [a[0] + sk, a[1] + sr], [b[0] + sk, b[1] + sr], d.stand === '>');
      const n = d.soort === 'schakelaar' ? { ...n0, stand: d.stand } : n0;
      if (kanErbij(k, n)) return n;
    }
  return null;
}
function draaiKwart(d: Deel) {
  if (s.vast.includes(plekVan(d))) return;
  const n = gedraaid(d);
  if (!n) {
    s.fout = overDeel('draaiPastNiet', d);
    zeg(s.fout);
    return teken();
  }
  vervang(d, n, overDeel('gedraaid', d));
}
function spiegel(d: Deel) {
  if (!MET_KANT.includes(d.soort) || s.vast.includes(plekVan(d))) return;
  vervang(d, draaiDeel(d), overDeel('omgedraaid', d));
}
function verschuif(d: Deel, dk: number, dr: number) {
  if (s.vast.includes(plekVan(d))) return;
  const n = verschoven(d, dk, dr);
  if (!kanErbij(zonder(d), n)) {
    s.fout = T('daarPastNiet');
    zeg(s.fout);
    return teken();
  }
  vervang(d, n, overDeel('verplaatst', d));
}
function kopieer(d: Deel) {
  const b = bakSoort(d);
  if (overInBak(b) <= 0) return;
  for (const [dk, dr] of OM.slice(1)) {
    const n = verschoven(d, dk, dr);
    if (kanErbij(s.kring, n)) return wijzig([...s.kring.delen, n], overDeel('gekopieerd', d), n);
  }
  s.fout = T('geenPlekKopie');
  zeg(s.fout);
  teken();
}

/** De zwevende werkbalk bij het gekozen onderdeel. */
function tekenWerkbalk() {
  deelBalk.replaceChildren();
  const d = s.kring.delen.find((x) => plekVan(x) === s.gekozen);
  if (!d || aan()) {
    deelBalk.hidden = true;
    return;
  }
  const vast = s.vast.includes(plekVan(d));
  const knopje = (t: string, label: string, doe: () => void, qa: string) => {
    const b = el('button', { class: 'slab', type: 'button', 'aria-label': label, title: label, 'data-qa': qa }, t);
    b.addEventListener('click', doe);
    deelBalk.appendChild(b);
  };
  deelBalk.setAttribute('aria-label', overDeel('watWilJe', d));
  if (vast) deelBalk.appendChild(el('span', { class: 'wat' }, T('ligtVastZin')));
  else if (d.soort !== 'kabel') {
    knopje(T('draai'), T('draaiUitleg'), () => draaiKwart(d), 'draai');
    if (MET_KANT.includes(d.soort)) knopje(T('spiegel'), T('spiegelUitleg'), () => spiegel(d), 'spiegel');
  }
  if (d.soort === 'schakelaar') knopje(d.stand === '1' ? T('zetOpen') : T('zetDicht'), d.stand === '1' ? T('zetOpenUitleg') : T('zetDichtUitleg'), () => vervang(d, draaiDeel(d), d.stand === '1' ? T('schakelaarOpen') : T('schakelaarDicht')), 'schakel');
  if (!vast && overInBak(bakSoort(d)) > 0) knopje(T('kopie'), T('kopieUitleg'), () => kopieer(d), 'kopie');
  if (!vast) knopje(T('weg'), T('wegUitleg'), () => haalWeg(d), 'weg');
  deelBalk.hidden = false;
  // Boven het onderdeel, of eronder als er boven geen plek is; binnen het bordvak.
  requestAnimationFrame(() => {
    const g = bord.querySelector(`.deel[data-plek="${plekVan(d)}"]`);
    if (!g || deelBalk.hidden) return;
    const r = g.getBoundingClientRect();
    const v = bordVak.getBoundingClientRect();
    const w = deelBalk.offsetWidth;
    const h = deelBalk.offsetHeight;
    let top = r.top - v.top - h - 8;
    if (top < 0) top = r.bottom - v.top + 8;
    const links = Math.max(0, Math.min(v.width - w, r.left - v.left + r.width / 2 - w / 2));
    deelBalk.style.left = `${links}px`;
    deelBalk.style.top = `${top}px`;
  });
}

function tikPunt(p: Punt) {
  if (!s.keuze) return;
  s.fout = '';
  /* Een verbinding: tik het eerste punt, dan het tweede, waar je maar wilt (18-12-2026, de eigenaar). */
  if (s.keuze === 'kabel' && !s.beginPunt) {
    s.beginPunt = p;
    return teken();
  }
  if (!s.beginPunt) {
    const kan = eindpunten(p, s.keuze);
    if (kan.length === 0) {
      // Zeg waarom het hier niet kan: meestal ligt er al iets.
      const l = lengteVanBak(s.keuze);
      const proef = ([[l, 0], [-l, 0], [0, l], [0, -l]] as const).map(([dk, dr]) => legDeel(soortVanBak(s.keuze!), p, [p[0] + dk, p[1] + dr]));
      const past = (d: Deel) => pastDeel(d.soort, d.van, d.naar, s.kring.breed, s.kring.hoog);
      s.fout = proef.filter(past).map((d) => waaromNietErbij(s.kring, d, TAAL)).find((x) => x) ?? T('hierPastNiet');
      return teken();
    }
    if (kan.length === 1) return leg(p, kan[0]);
    s.beginPunt = p;
    return teken();
  }
  if (s.beginPunt[0] === p[0] && s.beginPunt[1] === p[1]) {
    s.beginPunt = null;
    return teken();
  }
  const d = legDeel(soortVanBak(s.keuze), s.beginPunt, p);
  if (!kanErbij(s.kring, d)) {
    // Past het niet op de plaat (scheef, te ver), dan de uitleg over het omcirkelde punt; anders wat er al ligt.
    s.fout = (pastDeel(d.soort, d.van, d.naar, s.kring.breed, s.kring.hoog) && waaromNietErbij(s.kring, d, TAAL)) || T('andereEind');
    return teken();
  }
  leg(s.beginPunt, p);
}

function leg(a: Punt, b: Punt) {
  if (!s.keuze) return;
  const d = legDeel(soortVanBak(s.keuze), a, b);
  if (!kanErbij(s.kring, d)) return;
  s.beginPunt = null;
  const soortB = s.keuze;
  terugStapel.push(s.kring.delen);
  vooruitStapel.length = 0;
  s.kring.delen = [...s.kring.delen, d];
  if (overInBak(soortB) <= 0) s.keuze = null;
  s.fout = '';
  gewijzigd();
  zeg(overDeel('gelegd', d));
  teken();
}

const deelVan = (e: Event) => {
  const g = (e.target as Element).closest?.('.deel');
  return g ? (s.kring.delen.find((x) => plekVan(x) === g.getAttribute('data-plek')) ?? null) : null;
};
const VASTHOUDEN: Partial<Record<Soort, keyof Toestand>> = { knop: 'knop', aanraak: 'vinger' };

/* Bouwen: tikken kiest een deel. Uitproberen: tikken bedient het (de schuifschakelaar, de magneet, de lichtsensor). */
bord.addEventListener('click', (e) => {
  if (netGesleept) {
    netGesleept = false;
    return;
  }
  if ((e.target as Element).classList.contains('tik')) return;
  if ((e.target as Element).closest('.magneetje')) return;
  const d = deelVan(e);
  if (!d) {
    // Een tik naast de onderdelen: niets meer gekozen.
    if (!aan() && s.gekozen && !(e.target as Element).closest('.deelbalk')) {
      s.gekozen = null;
      teken();
    }
    return;
  }
  if (aan()) {
    if (d.soort === 'schakelaar') return vervang(d, draaiDeel(d));
    if (d.soort === 'magneet') {
      s.wereld.magneet = !s.wereld.magneet;
      const [mx, my] = px(d.van);
      const [nx, ny] = px(d.naar);
      s.magneetPlek = s.wereld.magneet ? [(mx + nx) / 2, (my + ny) / 2 - 30] : null;
      return teken();
    }
    if (d.soort === 'sensor') {
      s.wereld.licht = !s.wereld.licht;
      return teken();
    }
    return;
  }
  if (s.keuze) return;
  s.fout = '';
  s.gekozen = plekVan(d);
  teken();
  houFocus();
});

/* De drukknop en de aanraakschakelaar: zolang je ze vasthoudt. Meteen, zodat je oorzaak en gevolg ziet. */
bord.addEventListener('pointerdown', (e) => {
  if (!aan()) return;
  const d = deelVan(e);
  const sleutel = d && VASTHOUDEN[d.soort];
  if (!sleutel) return;
  e.preventDefault();
  s.wereld[sleutel] = true;
  teken();
  const los = () => {
    s.wereld[sleutel] = false;
    teken();
    window.removeEventListener('pointerup', los);
    window.removeEventListener('pointercancel', los);
  };
  window.addEventListener('pointerup', los);
  window.addEventListener('pointercancel', los);
});

/* ------------------------------------------------- slepen op de plaat, met snappen naar de nopjes -- */

let netGesleept = false;

/** Mag je een draad trekken? Alleen als er een losse verbinding in de bak zit en je niets anders in je hand hebt. */
const magDraad = () => !aan() && !s.keuze && inBak('kabel') && overInBak('kabel') > 0;
/**
 * Een draad trekken: van een nopje naar een ander nopje slepen, zonder eerst iets uit de bak te pakken. Werkt op een
 * leeg nopje, op het eind van een onderdeel en op een klik-nopje. Een onderdeel zelf versleep je bij zijn midden.
 */
bord.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary || !magDraad()) return;
  const knopEl = (e.target as Element).closest('[data-knop]');
  if (!knopEl) return;
  const van = knopEl.getAttribute('data-knop')!.split(',').map(Number) as Punt;
  const [sx, sy] = [e.clientX, e.clientY];
  let laag: SVGElement | null = null;
  let naar: Punt | null = null;
  const beweeg = (m: PointerEvent) => {
    if (m.pointerId !== e.pointerId || (!laag && Math.hypot(m.clientX - sx, m.clientY - sy) < 8)) return;
    if (!laag) {
      laag = svg('g', { class: 'spooklaag trekdraad', 'aria-hidden': 'true' });
      bord.appendChild(laag);
      deelBalk.hidden = true;
    }
    const [x, y] = bordPunt(m);
    const p: Punt = [Math.round((x - RAND) / CEL), Math.round((y - RAND) / CEL)];
    const [cx, cy] = px(p);
    const bij = p[0] >= 0 && p[1] >= 0 && p[0] < s.kring.breed && p[1] < s.kring.hoog && Math.hypot(cx - x, cy - y) < CEL * 0.45;
    naar = bij && sleutel(p) !== sleutel(van) ? p : null;
    const ok = !naar || kanErbij(s.kring, legDeel('kabel', van, naar));
    laag.classList.toggle('mag-niet', !ok);
    const [ax, ay] = px(van);
    const [bx, by] = naar ? [cx, cy] : [x, y];
    laag.replaceChildren(svg('path', { d: `M${ax} ${ay} L${bx} ${by}`, class: 'trek-lijn' }), svg('circle', { cx: ax, cy: ay, r: 13, class: 'landing' }));
    if (naar) laag.appendChild(svg('circle', { cx, cy, r: 13, class: 'landing' }));
  };
  const los = (m: PointerEvent) => {
    if (m.pointerId !== e.pointerId) return;
    window.removeEventListener('pointermove', beweeg);
    window.removeEventListener('pointerup', los);
    window.removeEventListener('pointercancel', los);
    if (!laag) return;
    laag.remove();
    netGesleept = true;
    setTimeout(() => (netGesleept = false), 0);
    if (m.type !== 'pointerup' || !naar) return teken();
    const d = legDeel('kabel', van, naar);
    if (kanErbij(s.kring, d)) return wijzig([...s.kring.delen, d], overDeel('gelegd', d));
    s.fout = waaromNietErbij(s.kring, d, TAAL) ?? T('daarPastNiet');
    zeg(s.fout);
    teken();
  };
  window.addEventListener('pointermove', beweeg);
  window.addEventListener('pointerup', los);
  window.addEventListener('pointercancel', los);
});
/** Het spookbeeld: waar het deel landt (rood als het daar niet mag), met de nopjes van de uiteinden. */
function tekenSpook(d: Deel | null, ok: boolean) {
  bord.querySelector('.spooklaag')?.remove();
  if (!d) return;
  const laag = svg('g', { class: `spooklaag${ok ? '' : ' mag-niet'}`, 'aria-hidden': 'true' });
  const [x1, y1] = px(d.van);
  const [x2, y2] = px(d.naar);
  const dik = d.soort === 'draad' ? 26 : 46;
  const over = d.soort === 'draad' ? dik / 2 : 15;
  laag.appendChild(svg('rect', { x: Math.min(x1, x2) - (x1 === x2 ? dik / 2 : over), y: Math.min(y1, y2) - (y1 === y2 ? dik / 2 : over), width: Math.abs(x2 - x1) + (x1 === x2 ? dik : over * 2), height: Math.abs(y2 - y1) + (y1 === y2 ? dik : over * 2), rx: 14, class: 'spook' }));
  for (const [cx, cy] of [[x1, y1], [x2, y2]]) laag.appendChild(svg('circle', { cx, cy, r: 13, class: 'landing' }));
  bord.appendChild(laag);
}
const omhoog = (e: Element, dx: number, dy: number) => {
  (e as SVGElement).style.transform = `translate(${dx}px, ${dy - 10}px)`;
};
const sleepKan = (n: Deel, k: Kring) => kanErbij(k, n);

bord.addEventListener('pointerdown', (e) => {
  if (aan() || s.keuze || e.button !== 0) return;
  const d = deelVan(e);
  if (!d || s.vast.includes(plekVan(d))) return;
  /* Bij het nopje aan het eind trek je een draad (hierboven). */
  if (magDraad() && (e.target as Element).closest('[data-knop]')) return;
  const g = (e.target as Element).closest('.deel') as SVGElement;
  const [sx, sy] = bordPunt(e);
  const k = zonder(d);
  let bezig = false;
  let n: Deel = d;
  let ok = true;
  let raf = 0;
  /* Een verbinding bij een klemmetje vastpakken: alleen dat uiteinde verschuift (18-12-2026). */
  const eind: Punt | null =
    d.soort === 'kabel'
      ? ([d.van, d.naar].find((q) => {
          const [qx, qy] = px(q);
          return Math.hypot(qx - sx, qy - 14 - sy) < 22 || Math.hypot(qx - sx, qy - sy) < 22;
        }) ?? null)
      : null;
  const vastEind: Punt | null = eind ? (eind === d.van ? d.naar : d.van) : null;
  /* Van de plaat af slepen haalt het onderdeel weg. */
  const buiten = (m: PointerEvent) => {
    const r = bordVak.getBoundingClientRect();
    return m.clientX < r.left || m.clientX > r.right || m.clientY < r.top || m.clientY > r.bottom;
  };
  const beweeg = (m: PointerEvent) => {
    const [x, y] = bordPunt(m);
    const [dx, dy] = [x - sx, y - sy];
    if (!bezig && Math.hypot(dx, dy) < 8) return;
    g.classList.toggle('weg-slepen', buiten(m));
    if (eind && vastEind) {
      const q: Punt = [Math.max(0, Math.min(s.kring.breed - 1, Math.round((x - RAND) / CEL))), Math.max(0, Math.min(s.kring.hoog - 1, Math.round((y - RAND) / CEL)))];
      n = legDeel('kabel', vastEind, q);
      ok = sleepKan(n, k);
      if (!bezig) {
        bezig = true;
        deelBalk.hidden = true;
      }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => tekenSpook(n, ok));
      return;
    }
    if (!bezig) {
      bezig = true;
      g.classList.add('zweeft');
      bord.appendChild(g);
      deelBalk.hidden = true;
      try {
        g.setPointerCapture(e.pointerId);
      } catch {
        /* niet nodig */
      }
    }
    n = verschoven(d, Math.round(dx / CEL), Math.round(dy / CEL));
    ok = sleepKan(n, k);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      omhoog(g, dx, dy);
      bord.appendChild(g);
      // Het spookbeeld boven het zwevende deel: dan zie je altijd waar het landt, en of dat mag.
      tekenSpook(n, ok);
    });
  };
  const los = (m: PointerEvent) => {
    window.removeEventListener('pointermove', beweeg);
    window.removeEventListener('pointerup', los);
    window.removeEventListener('pointercancel', los);
    cancelAnimationFrame(raf);
    if (!bezig) return;
    netGesleept = true;
    setTimeout(() => (netGesleept = false), 0);
    tekenSpook(null, true);
    if (m.type === 'pointerup' && buiten(m)) return haalWeg(d);
    const verplaatst = plekVan(n) !== plekVan(d);
    if (m.type === 'pointerup' && ok && verplaatst) return vervang(d, n, overDeel('verplaatst', d));
    if (!verplaatst) return teken();
    // Terugveren: het deel glijdt terug naar zijn plek.
    s.fout = m.type === 'pointerup' ? T('terugGeveerd') : '';
    if (s.fout) zeg(s.fout);
    if (rustig()) return teken();
    g.classList.add('veert');
    g.style.transform = 'translate(0px, 0px)';
    setTimeout(teken, 260);
  };
  window.addEventListener('pointermove', beweeg);
  window.addEventListener('pointerup', los);
  window.addEventListener('pointercancel', los);
});

/* Het toetsenbord in Bouwen: R draai, F spiegel, Delete weg, pijltjes schuiven, Esc los; overal Ctrl/Cmd+Z. */
bord.addEventListener('keydown', (e) => {
  if (aan()) return;
  const d = deelVan(e);
  if (!d) return;
  const toets = e.key.toLowerCase();
  const pijl: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (['r', 'f', 'delete', 'backspace'].includes(toets)) e.preventDefault();
  if (toets === 'r') draaiKwart(d);
  else if (toets === 'f') spiegel(d);
  else if (toets === 'delete' || toets === 'backspace') haalWeg(d);
  else if (pijl[toets]) {
    if (s.gekozen !== plekVan(d)) s.gekozen = plekVan(d);
    verschuif(d, ...pijl[toets]);
  } else if (toets === 'escape') {
    s.gekozen = null;
    teken();
  } else return;
  e.preventDefault();
});
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || aan()) return;
  e.preventDefault();
  ongedaan(!e.shiftKey);
});
/* Weghalen en draaien werken op het gekozen onderdeel, ook als de focus er niet op staat (18-12-2026). */
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || aan() || !s.gekozen || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]')) return;
  const d = s.kring.delen.find((x) => plekVan(x) === s.gekozen);
  if (!d) return;
  const toets = e.key.toLowerCase();
  if (toets === 'delete' || toets === 'backspace') {
    e.preventDefault();
    haalWeg(d);
  } else if (toets === 'r') {
    e.preventDefault();
    draaiKwart(d);
  }
});
/* Dubbelklikken op een onderdeel draait het een kwartslag. */
bord.addEventListener('dblclick', (e) => {
  if (aan() || s.keuze) return;
  const d = deelVan(e);
  if (d && d.soort !== 'kabel') draaiKwart(d);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !aan() && (s.gekozen || s.keuze)) {
    s.gekozen = null;
    s.keuze = null;
    s.beginPunt = null;
    teken();
  }
});

/* Het magneetje slepen. */
function bordPunt(e: PointerEvent): [number, number] {
  const m = bord.getScreenCTM();
  if (!m) return [0, 0];
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  return [p.x, p.y];
}
function magneetBij(x: number, y: number): boolean {
  return s.kring.delen.some((d) => {
    if (d.soort !== 'magneet') return false;
    const [ax, ay] = px(d.van);
    const [bx, by] = px(d.naar);
    return Math.hypot((ax + bx) / 2 - x, (ay + by) / 2 - y) < 60;
  });
}
bord.addEventListener('pointerdown', (e) => {
  if (!aan() || !(e.target as Element).closest('.magneetje')) return;
  e.preventDefault();
  const beweeg = (m: PointerEvent) => {
    s.magneetPlek = bordPunt(m);
    const bij = magneetBij(...s.magneetPlek);
    if (bij !== s.wereld.magneet) s.wereld.magneet = bij;
    teken();
  };
  const los = () => {
    if (!s.wereld.magneet) s.magneetPlek = null;
    teken();
    window.removeEventListener('pointermove', beweeg);
    window.removeEventListener('pointerup', los);
    window.removeEventListener('pointercancel', los);
  };
  window.addEventListener('pointermove', beweeg);
  window.addEventListener('pointerup', los);
  window.addEventListener('pointercancel', los);
});

/* Het toetsenbord: Enter of spatie op een deel; vasthouden met de spatie. */
bord.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const g = (e.target as Element).closest('.deel, .magneetje') as SVGElement | null;
  if (!g) return;
  e.preventDefault();
  if (g.classList.contains('magneetje')) {
    s.wereld.magneet = !s.wereld.magneet;
    s.magneetPlek = null;
    return teken();
  }
  const d = deelVan(e);
  const sleutel = d && VASTHOUDEN[d.soort];
  if (aan() && sleutel) {
    if (e.repeat) return;
    s.wereld[sleutel] = true;
    teken();
    (bord.querySelector(`[data-plek="${plekVan(d)}"]`) as SVGElement | null)?.focus();
    return;
  }
  g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  (bord.querySelector(`[data-plek="${g.getAttribute('data-plek')}"]`) as SVGElement | null)?.focus();
});
bord.addEventListener('keyup', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const d = deelVan(e);
  const sleutel = d && VASTHOUDEN[d.soort];
  if (!aan() || !sleutel || !s.wereld[sleutel]) return;
  s.wereld[sleutel] = false;
  teken();
  (bord.querySelector(`[data-plek="${plekVan(d)}"]`) as SVGElement | null)?.focus();
});

/** Wissel van stand. Terug naar Bouwen zet de stroom uit; de schakelaars blijven staan zoals ze staan. */
function zetStand(stand: StandNaam) {
  if (stand === 'bouwen' && !s.bouwenMag) stand = 'uitproberen';
  const was = s.stand;
  s.stand = stand;
  s.keuze = null;
  s.beginPunt = null;
  s.gekozen = null;
  s.fout = '';
  s.wereld = { ...RUST };
  s.magneetPlek = null;
  s.hulp = false;
  laatsteUitkomst = null;
  teken();
  if (stand === 'uitproberen' && was !== 'uitproberen') {
    const u = uitkomst()!;
    const fout = u.kortsluiting ? T('foutKortsluiting') : u.ledTeVeel.length ? T('foutLed') : '';
    for (const f of uitgevoerdLuisteraars) f(fout ? { ok: false, fout: { regel: null, tekst: fout } } : { ok: true });
  }
}
knopBouwen.addEventListener('click', () => zetStand('bouwen'));
knopProbeer.addEventListener('click', () => zetStand('uitproberen'));
knopPlaat.addEventListener('click', () => {
  s.weergave = 'bouwplaat';
  teken();
});
knopSchema.addEventListener('click', () => {
  s.weergave = 'schema';
  teken();
});
knopStroom.addEventListener('click', () => {
  s.toonStroom = !s.toonStroom;
  teken();
});
kiesNiveau.addEventListener('change', () => {
  s.niveau = kiesNiveau.value as Niveau;
  try {
    localStorage.setItem(NIVEAU_SLEUTEL, s.niveau);
  } catch {
    /* geen opslag: dan alleen voor nu */
  }
  /* Wat al op het bord ligt, blijft liggen; alleen wat je in je hand had kan van een hoger niveau zijn. */
  if (s.keuze && !inBak(s.keuze)) s.keuze = null;
  bakScroll = 0;
  bakEl.querySelector('.bak-lijst')?.remove();
  teken();
});
knopMeet.addEventListener('click', () => {
  s.meet = !s.meet;
  teken();
});

/* Vrij bouwen: een voorbeeld op het bord (ongedaan maken brengt je eigen kring terug) en een groter bord. */
const KLEIN: Punt = [8, 6];
const GROOT: Punt = [10, 8];
const isGroot = () => s.kring.breed >= GROOT[0] && s.kring.hoog >= GROOT[1];
const pastOp = ([b, h]: Punt) => s.kring.delen.every((d) => pastDeel(d.soort, d.van, d.naar, b, h));
knopMaat.addEventListener('click', () => {
  const [breed, hoog] = isGroot() ? KLEIN : GROOT;
  s.kring = { ...s.kring, breed, hoog };
  /* Stappen terug van vóór een kleiner bord kunnen er niet meer op passen. */
  const past = (delen: Deel[]) => delen.every((d) => pastDeel(d.soort, d.van, d.naar, breed, hoog));
  for (const stapel of [terugStapel, vooruitStapel]) stapel.splice(0, stapel.length, ...stapel.filter(past));
  gewijzigd();
  teken();
});
let voorbeeldMenu: HTMLElement | null = null;
function sluitVoorbeelden() {
  voorbeeldMenu?.remove();
  voorbeeldMenu = null;
  knopVoorbeeld.setAttribute('aria-expanded', 'false');
}
knopVoorbeeld.addEventListener('click', () => {
  if (voorbeeldMenu) return sluitVoorbeelden();
  const m = (voorbeeldMenu = el('div', { class: 'menu', role: 'menu', 'aria-label': T('voorbeelden') }));
  for (const v of VOORBEELDEN) {
    if (!v.delen.every((d) => (!VANAF[d.soort] || haalt(VANAF[d.soort]!)) && pastDeel(d.soort, d.van, d.naar, s.kring.breed, s.kring.hoog))) continue;
    const b = el('button', { type: 'button', role: 'menuitem', 'data-voorbeeld': v.id }, T(v.id));
    b.addEventListener('click', () => {
      wijzig(JSON.parse(JSON.stringify(v.delen)), T(v.id));
      knopVoorbeeld.focus();
    });
    m.appendChild(b);
  }
  m.addEventListener('keydown', (e) => {
    const lijst = [...m.querySelectorAll('button')];
    const i = lijst.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      sluitVoorbeelden();
      knopVoorbeeld.focus();
    } else if (e.key === 'ArrowDown') lijst[(i + 1) % lijst.length].focus();
    else if (e.key === 'ArrowUp') lijst[(i - 1 + lijst.length) % lijst.length].focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  app.appendChild(m);
  const r = knopVoorbeeld.getBoundingClientRect();
  m.style.top = `${r.bottom + window.scrollY + 6}px`;
  m.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8))}px`;
  knopVoorbeeld.setAttribute('aria-expanded', 'true');
  m.querySelector('button')?.focus();
});
document.addEventListener('pointerdown', (e) => {
  if (voorbeeldMenu && !voorbeeldMenu.contains(e.target as Node) && e.target !== knopVoorbeeld) sluitVoorbeelden();
});
knopGeluid.addEventListener('click', () => {
  s.geluid = !s.geluid;
  teken();
});
knopLeeg.addEventListener('click', () => wijzig(s.kring.delen.filter((d) => s.vast.includes(plekVan(d))), T('bordLeeg')));
knopTerug.addEventListener('click', () => ongedaan(true));
knopVooruit.addEventListener('click', () => ongedaan(false));

/* ------------------------------------------------------------------------------------ voor brug.js -- */

export interface LaadOpties {
  bak?: Partial<Record<BakSoort, number>> | null;
  vast?: string[];
  labels?: Partial<Record<BakSoort, string>>;
  namen?: Record<string, string>;
  /** Hoe het bord eruitziet: de bouwplaat (standaard) of het schema. Het kind kan zelf wisselen. */
  weergave?: Weergave;
  /** Waar het begint: bouwen (standaard) of uitproberen. */
  stand?: StandNaam;
  /** false: alleen uitproberen, de knop Bouwen is weg. */
  bouwen?: boolean;
  categorieen?: unknown;
  /** De knop Zoek mee in Uitproberen (standaard aan, behalve als het kind alleen mag uitproberen). */
  hulp?: unknown;
  /** false: geen voorbeelden en geen groter bord bij vrij bouwen. */
  voorbeelden?: unknown;
  /** true: de knop Meet de stroom, ook in een opdracht. */
  meten?: unknown;
  /** Het niveau waarmee vrij bouwen begint, als het kind er nog geen koos. */
  niveau?: unknown;
}

/** Een klein beeld van het bord voor een galerij: een data-URL van hooguit `max` tekens, of een fout. */
async function plaatje(o: { breed?: unknown; hoog?: unknown; max?: unknown } = {}): Promise<string> {
  const maat = (x: unknown, anders: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(x) || anders)));
  const [breed, hoog, max] = [maat(o.breed, 160, 32, 640), maat(o.hoog, 120, 24, 480), maat(o.max, 4000, 500, 200000)];
  const kopieBord = bord.cloneNode(true) as SVGSVGElement;
  for (const x of kopieBord.querySelectorAll('.grijp, .eind, .tik, .begin, .doel, .spooklaag, .hulplaag, .meters, .magneetje')) x.remove();
  /* Dicht om de kring heen, in de verhouding van het plaatje; een leeg bord helemaal. */
  const W = RAND * 2 + (s.kring.breed - 1) * CEL;
  const H = RAND * 2 + (s.kring.hoog - 1) * CEL;
  const p = s.kring.delen.flatMap((d) => [px(d.van), px(d.naar)]);
  let [x0, y0, x1, y1] = p.length ? [Math.min(...p.map((q) => q[0])) - 50, Math.min(...p.map((q) => q[1])) - 60, Math.max(...p.map((q) => q[0])) + 50, Math.max(...p.map((q) => q[1])) + 50] : [0, 0, W, H];
  const extraB = (y1 - y0) * (breed / hoog) - (x1 - x0);
  if (extraB > 0) [x0, x1] = [x0 - extraB / 2, x1 + extraB / 2];
  else [y0, y1] = [y0 + (extraB * hoog) / breed / 2, y1 - (extraB * hoog) / breed / 2];
  kopieBord.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
  for (const x of kopieBord.querySelectorAll('[vector-effect]')) x.removeAttribute('vector-effect');
  kopieBord.setAttribute('xmlns', NS);
  kopieBord.setAttribute('width', String(breed * 2));
  kopieBord.setAttribute('height', String(hoog * 2));
  const stijl = document.createElementNS(NS, 'style');
  stijl.textContent = [...document.styleSheets].flatMap((b) => { try { return [...b.cssRules].map((r) => r.cssText); } catch { return []; } }).join('\n').replace(/animation:[^;}]*/g, '').replace(/var\(--inkt\)/g, '#172c49').replace(/max-height:[^;}]*/g, '');
  kopieBord.prepend(stijl);
  const beeld = new Image();
  await new Promise<void>((goed, fout) => {
    beeld.onload = () => goed();
    beeld.onerror = () => fout(new Error('plaatje lukt niet'));
    beeld.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(kopieBord))}`;
  });
  const doek = document.createElement('canvas');
  const pen = doek.getContext('2d');
  if (!pen) throw new Error('plaatje lukt niet');
  let url = '';
  for (const deel of [1, 0.8, 0.6, 0.45]) {
    doek.width = Math.round(breed * deel);
    doek.height = Math.round(hoog * deel);
    pen.fillStyle = '#e9edf3';
    pen.fillRect(0, 0, doek.width, doek.height);
    pen.drawImage(beeld, 0, 0, doek.width, doek.height);
    for (const q of [0.8, 0.6, 0.4, 0.25]) {
      url = doek.toDataURL('image/webp', q);
      /* Een browser zonder webp geeft een png terug. */
      if (!url.startsWith('data:image/webp')) url = doek.toDataURL('image/jpeg', q);
      if (url.length <= max) return url;
    }
  }
  return url;
}

const StroomEditor = {
  soorten: () => BAK_SOORTEN.slice(),
  laad(kring: unknown, o: LaadOpties = {}) {
    s.kring = leesKring(kring);
    wisMelding(); // een melding die nog wacht, hoort bij de vorige kring
    s.bak = o.bak ? Object.fromEntries(Object.entries(o.bak).filter(([k, v]) => (BAK_SOORTEN as string[]).includes(k) && Number.isInteger(v) && (v as number) >= 0)) : null;
    /* Wat een les als verbindingsstukken van een vaste lengte geeft, wordt evenveel losse verbindingen (18-12-2026). */
    if (s.bak) {
      let n = s.bak.kabel ?? 0;
      for (const k of Object.keys(s.bak) as BakSoort[]) if (isVastStuk(k)) n += s.bak[k] ?? 0;
      if (n > 0) s.bak.kabel = n;
    }
    s.vast = Array.isArray(o.vast) ? o.vast.filter((x) => typeof x === 'string').slice(0, 200) : [];
    s.labels = o.labels ? Object.fromEntries(Object.entries(o.labels).filter(([k, v]) => (BAK_SOORTEN as string[]).includes(k) && typeof v === 'string').map(([k, v]) => [k, String(v).slice(0, 6)])) : {};
    s.namen = o.namen ? Object.fromEntries(Object.entries(o.namen).filter(([k, v]) => /^\d{2}(\d{2})?$/.test(k) && typeof v === 'string').map(([k, v]) => [k, String(v).slice(0, 3)])) : {};
    s.vastTel = telBak(s.kring.delen);
    terugStapel.length = 0;
    vooruitStapel.length = 0;
    bakScroll = 0;
    bakEl.querySelector('.bak-lijst')?.remove();
    s.categorieen = Array.isArray(o.categorieen) ? CATEGORIEEN.map((c) => c.id).filter((id) => (o.categorieen as unknown[]).includes(id)) : null;
    if (o.weergave === 'schema' || o.weergave === 'bouwplaat') s.weergave = o.weergave;
    s.bouwenMag = o.bouwen !== false;
    s.hulpMag = typeof o.hulp === 'boolean' ? o.hulp : s.bouwenMag;
    s.voorbeeldenMag = o.voorbeelden !== false;
    s.meet = false;
    s.metenMag = o.meten === true;
    s.niveau = bewaardNiveau() ?? (NIVEAUS.includes(o.niveau as Niveau) ? (o.niveau as Niveau) : 'gevorderd');
    s.stand = 'bouwen';
    zetStand(o.stand === 'uitproberen' || !s.bouwenMag ? 'uitproberen' : 'bouwen');
  },
  project: (): Kring => kopie(),
  tekst: () => bordTekst(s.kring.delen),
  stroomAan() {
    zetStand('uitproberen');
    const u = uitkomst()!;
    return { ok: !u.kortsluiting && !u.ledTeVeel.length, kortsluiting: u.kortsluiting, ledTeVeel: u.ledTeVeel };
  },
  stroomUit: () => zetStand('bouwen'),
  stand: () => s.stand,
  weergave: (w?: Weergave) => {
    if (w === 'schema' || w === 'bouwplaat') {
      s.weergave = w;
      teken();
    }
    return s.weergave;
  },
  /** Kijk de kring na: met doelen (de regels van de leeromgeving), en altijd wat er in elke toestand gebeurt. */
  controleer(doelenIn: unknown) {
    const { breed, hoog, delen } = s.kring;
    const doelen = (Array.isArray(doelenIn) ? doelenIn : []).map(leesDoel);
    if (doelen.some((d) => !d)) throw new Error('een doel klopt niet');
    const per = doelen.map((d) => ({ tekst: doelTekst(d!, s.namen, TAAL), gehaald: doelGehaald(d!, delen, breed, hoog) }));
    const u = simuleer(breed, hoog, delen, GEWOON);
    const veilig = alleToestanden(delen).every((t) => {
      const x = simuleer(breed, hoog, delen, t);
      return !x.kortsluiting && !x.ledTeVeel.length;
    });
    return {
      ok: per.every((d) => d.gehaald) && veilig,
      kring: bordTekst(delen),
      doelen: per,
      veilig,
      kortsluiting: u.kortsluiting,
      ledTeVeel: u.ledTeVeel,
      onderdelen: delen
        .filter((d) => d.soort !== 'draad')
        .map((d) => ({ plek: plekVan(d), soort: d.soort, ...(u.per[plekVan(d)]?.licht ? { licht: u.per[plekVan(d)].licht } : {}), ...(d.soort === 'motor' ? { draait: u.per[plekVan(d)]?.draait ?? null } : {}), ...(d.soort === 'zoemer' ? { zoemt: !!u.per[plekVan(d)]?.zoemt } : {}) })),
    };
  },
  plaatje,
  opGewijzigd: (f: (k: Kring) => void) => gewijzigdLuisteraars.push(f),
  /** Een wachtende melding meteen sturen (Leerbrug `meldNu`). */
  meldNu: () => {
    if (wijzigTimer) meldGewijzigd();
  },
  opUitgevoerd: (f: (u: { ok: boolean; fout?: { regel: null; tekst: string } }) => void) => uitgevoerdLuisteraars.push(f),
  isLed,
  /** De taal van de editor (uit `?taal=`). */
  taal: () => TAAL,
};
(window as unknown as { StroomEditor: typeof StroomEditor }).StroomEditor = StroomEditor;

/* Los geopend: begin met wat er de vorige keer lag, of een leeg bord. ?weergave=schema en ?stand=uitproberen mogen. */
(() => {
  const q = new URLSearchParams(location.search);
  const maat = /^(\d+)x(\d+)$/.exec(q.get('bord') ?? '');
  const o: LaadOpties = { weergave: q.get('weergave') === 'schema' ? 'schema' : 'bouwplaat', stand: q.get('stand') === 'uitproberen' ? 'uitproberen' : 'bouwen' };
  if (window.parent === window) {
    try {
      const oud = localStorage.getItem('stroomkring');
      if (oud) return StroomEditor.laad(JSON.parse(oud), o);
    } catch {
      /* niets bewaard */
    }
  }
  s.kring = { breed: maat ? Math.min(10, Math.max(3, +maat[1])) : 8, hoog: maat ? Math.min(10, Math.max(3, +maat[2])) : 6, delen: [] };
  if (o.weergave) s.weergave = o.weergave;
  s.niveau = bewaardNiveau() ?? 'gevorderd';
  teken();
})();
