/**
 * Stroomkring: het model, de oplosser, de doelen en de symbolen van de stroomkring-editor. Puur TypeScript, zonder
 * browser of afhankelijkheden, zodat een leeromgeving precies dezelfde code kan gebruiken om na te kijken.
 *
 * Licentie: MIT (zie LICENSE in de wortel van deze repository).
 *
 * HET BORD. Een grondplaat met drukknoppunten in kolommen en rijen (hooguit 10 bij 10). Een verbindingsstuk is 2 tot 6
 * punten lang en verbindt alle punten waar het overheen ligt. Een onderdeel (lampje, LED, schakelaar,
 * batterijhouder, …) is 3 punten lang en zit alleen met zijn twee uiteinden vast; het middelste punt raakt het niet.
 * Twee delen mogen een punt delen (zo maak je een kring), maar niet over elkaar heen liggen.
 *
 * DE OPLOSSER. Natuurkunde in kindermaat: een batterij met een beetje eigen weerstand, verbindingen van bijna nul,
 * lampjes, motoren en weerstanden als weerstand, een LED als diode met een drempel (in het LED-blokje zit al een
 * kleine weerstand). Knooppuntanalyse met Gauss-eliminatie; een LED gaat open of dicht tot niets meer verandert.
 * Hij kent geen tijd: geen condensatoren, geen knipperen; en geen transistoren of chips.
 *
 * TWEE VORMEN VAN EEN KRING.
 *   data    {breed, hoog, delen: [{soort, van: [k, r], naar: [k, r], stand}]}   (het project van de editor)
 *   tekst   `b>2022,d.0020,l.0222`: elk deel 6 tekens, gesorteerd, met komma's  (kort, voor een antwoord)
 *           teken 1 het soort (SOORT_TEKEN); teken 2 de stand: `>` de plus aan het tweede punt, `<` aan het eerste,
 *           `1`/`0` een schakelaar dicht/open, `.` niets; teken 3-6 kolom en rij van het eerste punt, dan het
 *           tweede (het eerste is altijd links of boven).
 */

export type Soort =
  | 'draad'
  /* Een losse verbinding (18-12-2026, de eigenaar: "het onderscheid tussen verbinding 2, 3 of 4 moet weg, en je moet
     gewoon vrij 2 punten kunnen kiezen om met elkaar te verbinden"): tussen twee willekeurige punten van het bord, in
     elke richting; hij verbindt alleen zijn twee uiteinden (een draadje erboven, geen strip met drukknoppen). */
  | 'kabel'
  | 'batterij'
  | 'lamp'
  | 'led'
  | 'ledgroen'
  | 'weerstand'
  | 'schakelaar'
  | 'knop'
  | 'magneet'
  | 'aanraak'
  | 'sensor'
  | 'motor'
  | 'zoemer';

export const SOORTEN: Soort[] = ['draad', 'kabel', 'batterij', 'lamp', 'led', 'ledgroen', 'weerstand', 'schakelaar', 'knop', 'magneet', 'aanraak', 'sensor', 'motor', 'zoemer'];

export const SOORT_TEKEN: Record<Soort, string> = {
  draad: 'd',
  kabel: 'v',
  batterij: 'b',
  lamp: 'l',
  led: 'e',
  ledgroen: 'g',
  weerstand: 'w',
  schakelaar: 's',
  knop: 'k',
  magneet: 'm',
  aanraak: 'n',
  sensor: 'z',
  motor: 't',
  zoemer: 'u',
};
const TEKEN_SOORT: Record<string, Soort> = Object.fromEntries(Object.entries(SOORT_TEKEN).map(([s, t]) => [t, s as Soort]));

/** De naam, enkelvoud en meervoud. */
export const SOORT_NAAM: Record<Soort, [string, string]> = {
  draad: ['verbindingsstuk', 'verbindingsstukken'],
  kabel: ['verbinding', 'verbindingen'],
  batterij: ['batterijhouder', 'batterijhouders'],
  lamp: ['lampje', 'lampjes'],
  led: ['rode LED', 'rode LEDs'],
  ledgroen: ['groene LED', 'groene LEDs'],
  weerstand: ['weerstand', 'weerstanden'],
  schakelaar: ['schakelaar', 'schakelaars'],
  knop: ['drukknop', 'drukknoppen'],
  magneet: ['magneetschakelaar', 'magneetschakelaars'],
  aanraak: ['aanraakschakelaar', 'aanraakschakelaars'],
  sensor: ['lichtsensor', 'lichtsensoren'],
  motor: ['motor', 'motoren'],
  zoemer: ['zoemer', 'zoemers'],
};

/**
 * De talen van de editor (dec 2026). De woorden per taal staan onderaan dit bestand (WOORDEN), zodat een leeromgeving
 * die dit bestand kopieert ook de zinnen in elke taal heeft. Zonder taal: Nederlands.
 */
export type Taal = 'nl' | 'en' | 'de' | 'fr' | 'es';
export const TALEN: Taal[] = ['nl', 'en', 'de', 'fr', 'es'];
/** Een taal uit een adres of bericht: alleen nl, en, de, fr of es; anders nl. */
export const leesTaal = (x: unknown): Taal => {
  const t = String(x ?? '').trim().toLowerCase();
  return (TALEN as string[]).includes(t) ? (t as Taal) : 'nl';
};

/** Onderdelen met een kant: de plus. */
export const MET_KANT: Soort[] = ['batterij', 'led', 'ledgroen', 'motor'];
export const isLed = (s: Soort) => s === 'led' || s === 'ledgroen';

/** Hoe ver de twee uiteinden van een onderdeel uit elkaar liggen; een verbindingsstuk: 1 tot 5 (2 tot 6 punten). */
export const ONDERDEEL_LENGTE = 2;
export const MAX_DRAAD = 5;
export const MAX_BORD = 10;

export type Punt = [kolom: number, rij: number];

export interface Deel {
  soort: Soort;
  van: Punt;
  naar: Punt;
  /** `>`, `<`, `1`, `0` of `.` */
  stand: string;
}

export interface Kring {
  breed: number;
  hoog: number;
  delen: Deel[];
}

/** Een soort in de bak: een onderdeel, of een verbindingsstuk van een bepaalde lengte (`draad3` = 3 punten). */
export type BakSoort = Exclude<Soort, 'draad'> | 'draad2' | 'draad3' | 'draad4' | 'draad5' | 'draad6';
export const BAK_SOORTEN: BakSoort[] = ['draad2', 'draad3', 'draad4', 'draad5', 'draad6', ...(SOORTEN.filter((s) => s !== 'draad') as BakSoort[])];
/** Verbindingsstukken met een vaste lengte: in de bak worden ze een losse verbinding (`kabel`). */
export const isVastStuk = (b: BakSoort) => b.startsWith('draad');


/**
 * De categorieën van de onderdelenbak (dec 2026), zoals het blokkenpalet van Scratch: elk onderdeel in precies één.
 * De kleur komt terug als randje op het blokje op de plaat (contrast ≥ 3:1 op wit en op de lichte bovenkant).
 */
export type CategorieId = 'stroom' | 'verbinden' | 'schakelaars' | 'licht' | 'beweging' | 'weerstand';
export interface Categorie {
  id: CategorieId;
  naam: string;
  kleur: string;
  soorten: BakSoort[];
}
export const CATEGORIEEN: Categorie[] = [
  { id: 'stroom', naam: 'Stroom', kleur: '#b4441c', soorten: ['batterij'] },
  { id: 'verbinden', naam: 'Verbinden', kleur: '#4b5b70', soorten: ['kabel', 'draad2', 'draad3', 'draad4', 'draad5', 'draad6'] },
  { id: 'schakelaars', naam: 'Schakelaars', kleur: '#6a4fc7', soorten: ['schakelaar', 'knop', 'magneet', 'aanraak', 'sensor'] },
  { id: 'licht', naam: 'Licht', kleur: '#9a5f00', soorten: ['lamp', 'led', 'ledgroen'] },
  { id: 'beweging', naam: 'Beweging en geluid', kleur: '#1f7a8c', soorten: ['motor', 'zoemer'] },
  { id: 'weerstand', naam: 'Weerstand', kleur: '#8a5a2b', soorten: ['weerstand'] },
];
export const categorieVan = (b: BakSoort): Categorie => CATEGORIEEN.find((c) => c.soorten.includes(b)) ?? CATEGORIEEN[CATEGORIEEN.length - 1];
/** De naam van een categorie in een taal (`naam` in CATEGORIEEN is de Nederlandse). */
export const categorieNaam = (id: CategorieId, taal: Taal = 'nl'): string => woorden(taal).categorie[id];

/** Hoe de wereld om de kring is: de knop ingedrukt, de magneet erbij, een vinger op de aanraakschakelaar, licht. */
export interface Toestand {
  knop: boolean;
  magneet: boolean;
  vinger: boolean;
  licht: boolean;
}
export const GEWOON: Toestand = { knop: true, magneet: true, vinger: true, licht: true };
export const RUST: Toestand = { knop: false, magneet: false, vinger: false, licht: true };

/* ------------------------------------------------------------------------------------------- lezen -- */

export const plekVan = (d: Pick<Deel, 'van' | 'naar'>) => `${d.van[0]}${d.van[1]}${d.naar[0]}${d.naar[1]}`;
export const lengteVan = (d: Pick<Deel, 'van' | 'naar'>) => Math.abs(d.naar[0] - d.van[0]) + Math.abs(d.naar[1] - d.van[1]);
export const bakSoort = (d: Deel): BakSoort => (d.soort === 'draad' ? (`draad${lengteVan(d) + 1}` as BakSoort) : (d.soort as BakSoort));
export const bakNaam = (b: BakSoort, meer = false, taal: Taal = 'nl'): string => {
  const w = woorden(taal);
  return b.startsWith('draad') ? w.draad(b.slice(5), meer) : w.naam[b as Soort][meer ? 1 : 0];
};

/** Alle punten waar een deel op ligt, van het eerste tot het tweede. */
export function puntenVan(d: Pick<Deel, 'van' | 'naar'>): Punt[] {
  const [k1, r1] = d.van;
  const [k2, r2] = d.naar;
  const n = Math.abs(k2 - k1) + Math.abs(r2 - r1);
  return Array.from({ length: n + 1 }, (_, i) => [k1 + Math.sign(k2 - k1) * i, r1 + Math.sign(r2 - r1) * i] as Punt);
}

/** Leg een deel tussen twee punten (op volgorde: links of boven eerst); `plusBijB`: de plus ligt aan punt b. */
export function legDeel(soort: Soort, a: Punt, b: Punt, plusBijB = true): Deel {
  /* Recht: links of boven eerst. Een verbinding kan schuin liggen: eerst de linker kolom, dan de bovenste rij. */
  const omdraaien = soort === 'kabel' ? a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]) : a[0] > b[0] || a[1] > b[1];
  const [van, naar] = omdraaien ? [b, a] : [a, b];
  const plusNaar = omdraaien ? !plusBijB : plusBijB;
  return { soort, van: [van[0], van[1]], naar: [naar[0], naar[1]], stand: MET_KANT.includes(soort) ? (plusNaar ? '>' : '<') : soort === 'schakelaar' ? '0' : '.' };
}

/** Draai een deel om (de plus naar de andere kant) of zet een schakelaar om; andere delen blijven gelijk. */
export function draaiDeel(d: Deel): Deel {
  if (MET_KANT.includes(d.soort)) return { ...d, stand: d.stand === '>' ? '<' : '>' };
  if (d.soort === 'schakelaar') return { ...d, stand: d.stand === '1' ? '0' : '1' };
  return d;
}

export const deelTekst = (d: Deel) => `${SOORT_TEKEN[d.soort]}${d.stand}${plekVan(d)}`;
/** De delen als tekst: gesorteerd, zodat dezelfde kring altijd dezelfde tekst is. */
export const bordTekst = (delen: Deel[]) => delen.map(deelTekst).sort().join(',');

function geldigeStand(soort: Soort, stand: string): boolean {
  if (MET_KANT.includes(soort)) return stand === '>' || stand === '<';
  if (soort === 'schakelaar') return stand === '1' || stand === '0';
  return stand === '.';
}

/** Mag een deel tussen deze twee punten liggen? Recht, binnen het bord, en de goede lengte. */
export function pastDeel(soort: Soort, van: Punt, naar: Punt, breed: number, hoog: number): boolean {
  const binnen = ([k, r]: Punt) => Number.isInteger(k) && Number.isInteger(r) && k >= 0 && r >= 0 && k < breed && r < hoog;
  if (!binnen(van) || !binnen(naar)) return false;
  if (soort === 'kabel') return van[0] !== naar[0] || van[1] !== naar[1];
  if (van[0] !== naar[0] && van[1] !== naar[1]) return false;
  const l = Math.abs(naar[0] - van[0]) + Math.abs(naar[1] - van[1]);
  return soort === 'draad' ? l >= 1 && l <= MAX_DRAAD : l === ONDERDEEL_LENGTE;
}

/** De drukknoppunten van een deel: bij een verbindingsstuk elk punt, bij een onderdeel alleen de twee uiteinden. */
export const knoppenVan = (d: Deel): Punt[] => (d.soort === 'draad' ? puntenVan(d) : [d.van, d.naar]);
/** De punten waar een deel ligt: een verbinding hangt erboven en ligt alleen op zijn twee uiteinden. */
const plekPunten = (d: Deel): Punt[] => (d.soort === 'kabel' ? [d.van, d.naar] : puntenVan(d));

/**
 * Liggen twee delen over elkaar heen? Ze mogen één punt delen als dat voor allebei een drukknoppunt is (dan klikt het
 * ene op het andere, zoals in een echte doos: het tweede ligt een laagje hoger); meer dan één gedeeld punt, of een punt
 * midden onder een onderdeel, niet.
 */
export function overlapt(a: Deel, b: Deel): boolean {
  const pb = plekPunten(b).map(([k, r]) => `${k},${r}`);
  const gedeeld = plekPunten(a).map(([k, r]) => `${k},${r}`).filter((p) => pb.includes(p));
  if (gedeeld.length > 1) return true;
  if (gedeeld.length === 0) return false;
  const knop = (d: Deel) => knoppenVan(d).map(([k, r]) => `${k},${r}`);
  return !knop(a).includes(gedeeld[0]) || !knop(b).includes(gedeeld[0]);
}

/** Waarom kan dit deel er niet bij? Een zin voor het kind, of null als het wel kan. Zonder taal: Nederlands. */
export function waaromNietErbij(k: Kring, d: Deel, taal: Taal = 'nl'): string | null {
  const w = woorden(taal);
  if (!pastDeel(d.soort, d.van, d.naar, k.breed, k.hoog)) return w.pastNiet;
  const x = k.delen.find((y) => overlapt(y, d));
  if (!x) return null;
  return w.ligtAl(w.een(x.soort));
}

/** Kan dit deel erbij op dit bord (binnen, goede lengte, niet over een ander)? */
export const kanErbij = (k: Kring, d: Deel) => pastDeel(d.soort, d.van, d.naar, k.breed, k.hoog) && !k.delen.some((x) => overlapt(x, d));

/** Lees een kring als tekst; null als het geen kring op dit bord kan zijn. */
export function leesBord(tekst: string, breed: number, hoog: number): Deel[] | null {
  if (tekst.trim() === '') return [];
  const uit: Deel[] = [];
  for (const stuk of tekst.split(',')) {
    if (!/^[a-z][<>10.]\d{4}$/.test(stuk)) return null;
    const soort = TEKEN_SOORT[stuk[0]];
    const van: Punt = [Number(stuk[2]), Number(stuk[3])];
    const naar: Punt = [Number(stuk[4]), Number(stuk[5])];
    if (!soort || !geldigeStand(soort, stuk[1]) || !pastDeel(soort, van, naar, breed, hoog)) return null;
    if (soort === 'kabel' ? van[0] > naar[0] || (van[0] === naar[0] && van[1] > naar[1]) : van[0] > naar[0] || van[1] > naar[1]) return null;
    const d: Deel = { soort, van, naar, stand: stuk[1] };
    if (uit.some((x) => overlapt(x, d))) return null;
    uit.push(d);
  }
  return uit;
}

/** Lees een kring als data (van de editor of uit een bericht); gooit een fout met uitleg als hij niet klopt. */
export function leesKring(x: unknown): Kring {
  const k = x as Partial<Kring> | null;
  if (!k || typeof k !== 'object') throw new Error('kring moet een object zijn');
  const breed = Number(k.breed);
  const hoog = Number(k.hoog);
  if (!Number.isInteger(breed) || !Number.isInteger(hoog) || breed < 3 || hoog < 3 || breed > MAX_BORD || hoog > MAX_BORD) throw new Error('breed en hoog: 3 tot 10');
  if (!Array.isArray(k.delen) || k.delen.length > 200) throw new Error('delen moet een lijst zijn');
  const delen: Deel[] = [];
  for (const r of k.delen as unknown[]) {
    const d = r as Partial<Deel>;
    const soort = d?.soort as Soort;
    if (!SOORTEN.includes(soort)) throw new Error('onbekend onderdeel: ' + String(d?.soort));
    const p = (q: unknown): Punt => {
      if (!Array.isArray(q) || q.length !== 2) throw new Error('een punt is [kolom, rij]');
      return [Number(q[0]), Number(q[1])];
    };
    const van = p(d.van);
    const naar = p(d.naar);
    const gelegd = legDeel(soort, van, naar, d.stand !== '<');
    const deel = soort === 'schakelaar' ? { ...gelegd, stand: d.stand === '1' ? '1' : '0' } : gelegd;
    if (!pastDeel(soort, deel.van, deel.naar, breed, hoog)) throw new Error(`${SOORT_NAAM[soort][0]} past niet op ${plekVan(deel)}`);
    if (delen.some((x) => overlapt(x, deel))) throw new Error(`${SOORT_NAAM[soort][0]} ligt over een ander deel`);
    delen.push(deel);
  }
  return { breed, hoog, delen };
}

/* --------------------------------------------------------------------------------------- de oplosser -- */

/* Kindermaat, in volt, ohm en ampère. */
const SPANNING = 3;
const R_BATTERIJ = 0.5;
const R_DRAAD = 0.01;
const R_LAMP = 10;
const R_WEERSTAND = 100;
const R_MOTOR = 6;
const R_ZOEMER = 30;
const R_VINGER = 50;
const R_SENSOR_LICHT = 2;
const R_SENSOR_DONKER = 5000;
const LED_DREMPEL = 1.8;
/** De kleine weerstand die al in het LED-blokje zit. */
const R_LED = 100;
const LEK = 1e-9;

export const LAMP_FEL = 0.2;
export const LAMP_ZWAK = 0.08;
const LED_AAN = 0.002;
/** Vanaf hier brandt een LED fel; daaronder zwak (bv. met een weerstand ervoor). */
const LED_FEL = 0.008;
/** Meer dan dit door een LED: hij gaat stuk (bv. twee batterijhouders achter elkaar zonder weerstand). */
export const LED_TE_VEEL = 0.03;
const MOTOR_DRAAIT = 0.06;
const ZOEMER_ZOEMT = 0.04;
/** Meer dan dit uit een batterij: kortsluiting. */
export const KORTSLUITING = 2;

export interface DeelUitkomst {
  /** Stroom van het eerste naar het tweede punt, in ampère (negatief: andersom). */
  stroom: number;
  licht?: 'uit' | 'zwak' | 'fel';
  draait?: 'links' | 'rechts' | null;
  zoemt?: boolean;
  stuk?: boolean;
  /** Alleen bij een LED die verkeerd om ligt en spanning krijgt: aan welk eind de stroom staat te duwen (een dam). */
  sper?: 'van' | 'naar';
  /**
   * Alleen bij een verbindingsstuk: de stroom door elk stukje tussen twee buurpunten, van het eerste naar het tweede
   * punt (in ampère; negatief: andersom). Voor de stippen die laten zien waar de stroom loopt.
   */
  stukken?: number[];
}

export interface Uitkomst {
  /** Per plek (`0222`). */
  per: Record<string, DeelUitkomst>;
  kortsluiting: boolean;
  /** Plekken van LEDs die te veel stroom krijgen. */
  ledTeVeel: string[];
}

/** Is een schakelaar of knop dicht in deze toestand? */
export function isDicht(d: Deel, t: Toestand): boolean {
  if (d.soort === 'schakelaar') return d.stand === '1';
  if (d.soort === 'knop') return t.knop;
  if (d.soort === 'magneet') return t.magneet;
  if (d.soort === 'aanraak') return t.vinger;
  return true;
}

function weerstandVan(d: Deel, t: Toestand): number | null {
  switch (d.soort) {
    case 'lamp':
      return R_LAMP;
    case 'weerstand':
      return R_WEERSTAND;
    case 'motor':
      return R_MOTOR;
    case 'zoemer':
      return R_ZOEMER;
    case 'sensor':
      return t.licht ? R_SENSOR_LICHT : R_SENSOR_DONKER;
    case 'aanraak':
      return t.vinger ? R_VINGER : null;
    case 'schakelaar':
    case 'knop':
    case 'magneet':
      return isDicht(d, t) ? R_DRAAD : null;
    default:
      return null;
  }
}

/** Los G·v = i op (Gauss-Jordan met spilkeuze). */
function losOp(G: number[][], i: number[]): number[] {
  const n = i.length;
  const A = G.map((rij, r) => [...rij, i[r]]);
  for (let c = 0; c < n; c++) {
    let spil = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[spil][c])) spil = r;
    [A[c], A[spil]] = [A[spil], A[c]];
    const p = A[c][c];
    if (Math.abs(p) < 1e-18) continue;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r][c] / p;
      if (f === 0) continue;
      for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k];
    }
  }
  return A.map((rij, r) => (Math.abs(rij[r]) < 1e-18 ? 0 : rij[n] / rij[r]));
}

/**
 * Reken de kring door. De knooppunten zijn de punten van het bord die iets raken; een verbindingsstuk legt een draad
 * tussen elk paar buurpunten waar het overheen ligt. Een batterij en een brandende LED zijn een stroombron met een
 * weerstand ernaast; een LED begint dicht en gaat open als de spanning boven zijn drempel komt.
 */
export function simuleer(breed: number, hoog: number, delen: Deel[], t: Toestand = GEWOON): Uitkomst {
  // Alleen de punten die iets raken: kleiner stelsel.
  const nummer = new Map<string, number>();
  const knoop = ([k, r]: Punt) => {
    const s = `${k},${r}`;
    let x = nummer.get(s);
    if (x === undefined) nummer.set(s, (x = nummer.size));
    return x;
  };
  for (const d of delen) for (const p of d.soort === 'draad' ? puntenVan(d) : [d.van, d.naar]) knoop(p);
  const n = nummer.size;
  void breed;
  void hoog;
  const leds = delen.filter((d) => isLed(d.soort));
  const ledAan = new Map<string, boolean>(leds.map((d) => [plekVan(d), false]));
  /** [plus, min] */
  const kant = (d: Deel): [number, number] => (d.stand === '>' ? [knoop(d.naar), knoop(d.van)] : [knoop(d.van), knoop(d.naar)]);

  let v: number[] = new Array(n).fill(0);
  for (let ronde = 0; ronde < 40; ronde++) {
    const G = Array.from({ length: n }, () => new Array(n).fill(0));
    const I = new Array(n).fill(0);
    for (let x = 0; x < n; x++) G[x][x] += LEK;
    const geleider = (a: number, b: number, g: number) => {
      G[a][a] += g;
      G[b][b] += g;
      G[a][b] -= g;
      G[b][a] -= g;
    };
    const bron = (naarKnoop: number, vanKnoop: number, stroom: number) => {
      I[naarKnoop] += stroom;
      I[vanKnoop] -= stroom;
    };
    for (const d of delen) {
      if (d.soort === 'draad') {
        const p = puntenVan(d);
        for (let i = 0; i + 1 < p.length; i++) geleider(knoop(p[i]), knoop(p[i + 1]), 1 / R_DRAAD);
      } else if (d.soort === 'kabel') {
        geleider(knoop(d.van), knoop(d.naar), 1 / R_DRAAD);
      } else if (d.soort === 'batterij') {
        const [p, m] = kant(d);
        geleider(p, m, 1 / R_BATTERIJ);
        bron(p, m, SPANNING / R_BATTERIJ);
      } else if (isLed(d.soort)) {
        if (!ledAan.get(plekVan(d))) continue;
        const [an, ka] = kant(d);
        geleider(an, ka, 1 / R_LED);
        // Een spanningsbron van de drempel in serie met R: (Va - Vk - drempel)/R; de bron duwt drempel/R terug naar de anode.
        bron(an, ka, LED_DREMPEL / R_LED);
      } else {
        const r = weerstandVan(d, t);
        if (r !== null) geleider(knoop(d.van), knoop(d.naar), 1 / r);
      }
    }
    v = losOp(G, I);
    let veranderd = false;
    for (const d of leds) {
      const [an, ka] = kant(d);
      const over = v[an] - v[ka];
      const plek = plekVan(d);
      const aan = ledAan.get(plek)!;
      if (!aan && over > LED_DREMPEL + 1e-6) {
        ledAan.set(plek, true);
        veranderd = true;
      } else if (aan && over < LED_DREMPEL - 1e-6) {
        ledAan.set(plek, false);
        veranderd = true;
      }
    }
    if (!veranderd) break;
  }

  const per: Record<string, DeelUitkomst> = {};
  let kortsluiting = false;
  const ledTeVeel: string[] = [];
  for (const d of delen) {
    const plek = plekVan(d);
    const a = knoop(d.van);
    const b = knoop(d.naar);
    if (d.soort === 'draad') {
      const p = puntenVan(d);
      const stukken: number[] = [];
      for (let i = 0; i + 1 < p.length; i++) stukken.push((v[knoop(p[i])] - v[knoop(p[i + 1])]) / R_DRAAD);
      per[plek] = { stroom: 0, stukken };
      continue;
    }
    if (d.soort === 'kabel') {
      const i = (v[a] - v[b]) / R_DRAAD;
      per[plek] = { stroom: i, stukken: [i] };
      continue;
    }
    if (d.soort === 'batterij') {
      const [p, m] = kant(d);
      const uit = SPANNING / R_BATTERIJ - (v[p] - v[m]) / R_BATTERIJ;
      if (uit > KORTSLUITING) kortsluiting = true;
      per[plek] = { stroom: p === b ? uit : -uit };
      continue;
    }
    if (isLed(d.soort)) {
      const [an, ka] = kant(d);
      const door = ledAan.get(plek) ? Math.max(0, (v[an] - v[ka] - LED_DREMPEL) / R_LED) : 0;
      const stuk = door > LED_TE_VEEL;
      if (stuk) ledTeVeel.push(plek);
      per[plek] = { stroom: an === a ? door : -door, licht: door >= LED_FEL ? 'fel' : door >= LED_AAN ? 'zwak' : 'uit', stuk };
      if (v[ka] - v[an] > 0.3) per[plek].sper = ka === a ? 'van' : 'naar';
      continue;
    }
    const r = weerstandVan(d, t);
    const stroom = r === null ? 0 : (v[a] - v[b]) / r;
    const sterk = Math.abs(stroom);
    const uit: DeelUitkomst = { stroom };
    if (d.soort === 'lamp') uit.licht = sterk >= LAMP_FEL ? 'fel' : sterk >= LAMP_ZWAK ? 'zwak' : 'uit';
    if (d.soort === 'motor') {
      const [p] = kant(d);
      const inPlus = p === a ? stroom : -stroom;
      uit.draait = sterk < MOTOR_DRAAIT ? null : inPlus > 0 ? 'rechts' : 'links';
    }
    if (d.soort === 'zoemer') uit.zoemt = sterk >= ZOEMER_ZOEMT;
    per[plek] = uit;
  }
  return { per, kortsluiting, ledTeVeel };
}

/* ---------------------------------------------------------------------------------------- de doelen -- */

/** Wie een doel bedoelt: één deel (zijn plek, `0222`), of alle delen van een soort (`lampen`, `leds`, `motoren`, `zoemers`). */
export type Wie = string;

export type Doel =
  | { soort: 'licht'; wie: Wie; hoe: 'aan' | 'fel' | 'zwak' | 'uit'; bij?: Partial<Toestand> }
  | { soort: 'draait'; wie: Wie; richting: 'ja' | 'nee' | 'links' | 'rechts'; bij?: Partial<Toestand> }
  | { soort: 'zoemt'; wie: Wie; aan: boolean; bij?: Partial<Toestand> }
  /** Nergens kortsluiting of een kapotte LED, hoe je de knoppen ook zet. */
  | { soort: 'veilig' }
  | { soort: 'aantal'; delen: Soort; min?: number; max?: number }
  /** Precies deze delen op precies deze plekken (een schakelaar mag open of dicht staan). */
  | { soort: 'gelijk'; bord: string };

const WIE_SOORT: Record<string, Soort[]> = { lampen: ['lamp'], leds: ['led', 'ledgroen'], motoren: ['motor'], zoemers: ['zoemer'] };

function wieVan(wie: Wie, delen: Deel[]): Deel[] {
  const soorten = WIE_SOORT[wie];
  if (soorten) return delen.filter((d) => soorten.includes(d.soort));
  return delen.filter((d) => plekVan(d) === wie);
}

const toestandVan = (bij?: Partial<Toestand>): Toestand => ({ ...GEWOON, ...bij });

/** Alle toestanden van de wereld die ertoe doen voor deze kring. */
export function alleToestanden(delen: Deel[]): Toestand[] {
  const heeft = (s: Soort) => delen.some((d) => d.soort === s);
  let rij: Toestand[] = [GEWOON];
  const splits = (sleutel: keyof Toestand) => (rij = rij.flatMap((t) => [t, { ...t, [sleutel]: !t[sleutel] }]));
  if (heeft('knop')) splits('knop');
  if (heeft('magneet')) splits('magneet');
  if (heeft('aanraak')) splits('vinger');
  if (heeft('sensor')) splits('licht');
  return rij;
}

const zonderStand = (tekst: string) => tekst.replace(/s[01]/g, 's0');

/** Haalt de kring dit ene doel? Kortsluiting of een kapotte LED in die toestand is nooit goed. */
export function doelGehaald(doel: Doel, delen: Deel[], breed: number, hoog: number): boolean {
  if (doel.soort === 'aantal') {
    const tel = delen.filter((d) => d.soort === doel.delen).length;
    return tel >= (doel.min ?? 0) && tel <= (doel.max ?? Infinity);
  }
  if (doel.soort === 'gelijk') return zonderStand(bordTekst(delen)) === zonderStand(doel.bord.split(',').filter(Boolean).sort().join(','));
  if (doel.soort === 'veilig') {
    return alleToestanden(delen).every((t) => {
      const u = simuleer(breed, hoog, delen, t);
      return !u.kortsluiting && u.ledTeVeel.length === 0;
    });
  }
  const wie = wieVan(doel.wie, delen);
  if (wie.length === 0) return false;
  const u = simuleer(breed, hoog, delen, toestandVan(doel.bij));
  if (u.kortsluiting || u.ledTeVeel.length > 0) return false;
  return wie.every((d) => {
    const x = u.per[plekVan(d)];
    if (!x) return false;
    if (doel.soort === 'licht') return doel.hoe === 'aan' ? x.licht === 'fel' || x.licht === 'zwak' : x.licht === doel.hoe;
    if (doel.soort === 'draait') return doel.richting === 'ja' ? !!x.draait : doel.richting === 'nee' ? !x.draait : x.draait === doel.richting;
    return !!x.zoemt === doel.aan;
  });
}

/** Lees een doel uit een bericht; null als het geen doel is. */
export function leesDoel(x: unknown): Doel | null {
  const d = x as Record<string, unknown> | null;
  if (!d || typeof d !== 'object') return null;
  const bij = d.bij && typeof d.bij === 'object' ? (Object.fromEntries(Object.entries(d.bij).filter(([k, v]) => k in GEWOON && typeof v === 'boolean')) as Partial<Toestand>) : undefined;
  const wie = typeof d.wie === 'string' ? d.wie : '';
  switch (d.soort) {
    case 'licht':
      return ['aan', 'fel', 'zwak', 'uit'].includes(d.hoe as string) && wie ? { soort: 'licht', wie, hoe: d.hoe as 'aan', bij } : null;
    case 'draait':
      return ['ja', 'nee', 'links', 'rechts'].includes(d.richting as string) && wie ? { soort: 'draait', wie, richting: d.richting as 'ja', bij } : null;
    case 'zoemt':
      return wie ? { soort: 'zoemt', wie, aan: d.aan !== false, bij } : null;
    case 'veilig':
      return { soort: 'veilig' };
    case 'aantal':
      return SOORTEN.includes(d.delen as Soort) ? { soort: 'aantal', delen: d.delen as Soort, min: typeof d.min === 'number' ? d.min : undefined, max: typeof d.max === 'number' ? d.max : undefined } : null;
    case 'gelijk':
      return typeof d.bord === 'string' ? { soort: 'gelijk', bord: d.bord } : null;
    default:
      return null;
  }
}

/** Telt hoeveel er van elk bak-soort ligt. */
export function telBak(delen: Deel[]): Map<BakSoort, number> {
  const tel = new Map<BakSoort, number>();
  for (const d of delen) tel.set(bakSoort(d), (tel.get(bakSoort(d)) ?? 0) + 1);
  return tel;
}

/* ------------------------------------------------------------------------------------- de opdracht -- */

/** Een opdracht: een bord met een begin, wat er bij mag, en de doelen. */
export interface Opdracht {
  breed: number;
  hoog: number;
  /** Wat er al ligt, als tekst. */
  begin: string;
  /** Plekken (`0222`) die niet mogen veranderen. */
  vast?: string[];
  /** Namen bij delen (plek) of punten (`00`): `{ '0222': 'A' }`. */
  namen?: Record<string, string>;
  /** Hoeveel van elk soort er nog bij mag. */
  bak: Partial<Record<BakSoort, number>>;
  doelen: Doel[];
}

/** Mag dit bord bij deze opdracht: de vaste plekken onveranderd, en niet meer delen dan er waren plus de bak. */
export function bordMag(o: Opdracht, delen: Deel[]): boolean {
  const begin = leesBord(o.begin, o.breed, o.hoog) ?? [];
  for (const plek of o.vast ?? []) {
    const was = begin.find((d) => plekVan(d) === plek);
    const is = delen.find((d) => plekVan(d) === plek);
    const gelijk = was && is ? was.soort === is.soort && (was.soort === 'schakelaar' || was.stand === is.stand) : !was && !is;
    if (!gelijk) return false;
  }
  const beginTel = telBak(begin);
  for (const [soort, n] of telBak(delen)) if (n > (beginTel.get(soort) ?? 0) + (o.bak[soort] ?? 0)) return false;
  return true;
}

export function opdrachtGoed(o: Opdracht, antwoord: string): boolean {
  const delen = leesBord(antwoord, o.breed, o.hoog);
  if (!delen || delen.length === 0 || !bordMag(o, delen)) return false;
  return o.doelen.every((d) => doelGehaald(d, delen, o.breed, o.hoog));
}

/* ------------------------------------------------------------------------------------------ woorden -- */

/*
 * De zinnen per taal. Elke taal maakt zijn eigen zinnen (enkelvoud en meervoud, lidwoord en geslacht), zodat het
 * grammaticaal klopt; de functies hieronder (doelTekst, waaromNiet, kringTekst) zetten ze alleen in elkaar. Voor
 * kinderen van 6 tot 12: kort, vriendelijk en informeel (je, du, tu, tú; Spaans van Spanje).
 */

/** m = mannelijk, v = vrouwelijk, o = onzijdig (voor lidwoorden en bijvoeglijke naamwoorden). */
type Geslacht = 'm' | 'v' | 'o';

export interface Woorden {
  /** Naam van elk soort, enkelvoud en meervoud. */
  naam: Record<Soort, [string, string]>;
  /** Een verbindingsstuk van een lengte (in punten). */
  draad: (lengte: string, meer: boolean) => string;
  categorie: Record<CategorieId, string>;
  /** Met lidwoord, onbepaald: "een lampje", "une lampe". */
  een: (s: Soort) => string;
  pastNiet: string;
  ligtAl: (eenDeel: string) => string;
  /** De toestand van de wereld: als de knop is ingedrukt, enz. */
  toestand: { knopIn: string; knopLos: string; magneetBij: string; magneetWeg: string; vingerOp: string; vingerWeg: string; licht: string; donker: string };
  /** Plak de toestanden achter de zin (met de goede spatie of komma ervoor); leeg als er geen zijn. */
  achter: (delen: string[]) => string;
  /** Over wie het gaat: de tekst, meervoud, en vrouwelijk (voor de/fr/es). */
  wie: (wie: Wie, naam?: string) => { tekst: string; meer: boolean; v: boolean };
  licht: (hoe: 'aan' | 'fel' | 'zwak' | 'uit', meer: boolean, v: boolean) => string;
  motor: Record<'ja' | 'nee' | 'links' | 'rechts', string>;
  zoemer: { aan: string; uit: string };
  veilig: string;
  gelijk: string;
  precies: (n: number, naam: string) => string;
  hooguit: (n: number, naam: string) => string;
  minstens: (n: number, naam: string) => string;
  leeg: string;
  bordMag: string;
  kortsluiting: string;
  ledTeVeel: string;
  klopt: (doel: string) => string;
  schakelaar: { dicht: string; open: string };
}

const metGeslacht = (g: Record<Soort, Geslacht>, m: string, v: string, o: string) => (s: Soort) => (g[s] === 'v' ? v : g[s] === 'o' ? o : m);

const NL: Woorden = {
  naam: SOORT_NAAM,
  draad: (l, meer) => `${meer ? 'verbindingsstukken' : 'verbindingsstuk'} van ${l}`,
  categorie: { stroom: 'Stroom', verbinden: 'Verbinden', schakelaars: 'Schakelaars', licht: 'Licht', beweging: 'Beweging en geluid', weerstand: 'Weerstand' },
  een: (s) => `een ${SOORT_NAAM[s][0]}`,
  pastNiet: 'Zo past het niet op de plaat.',
  ligtAl: (x) => `Daar ligt al ${x}. Twee delen mogen alleen op een knopje aan hun uiteinde op elkaar klikken.`,
  toestand: {
    knopIn: 'als de knop is ingedrukt',
    knopLos: 'als de knop los is',
    magneetBij: 'als de magneet erbij is',
    magneetWeg: 'als de magneet weg is',
    vingerOp: 'als je de aanraakschakelaar aanraakt',
    vingerWeg: 'als je de aanraakschakelaar niet aanraakt',
    licht: 'in het licht',
    donker: 'in het donker',
  },
  achter: (w) => (w.length ? ` ${w.join(' en ')}` : ''),
  wie: (wie, naam) =>
    wie === 'lampen'
      ? { tekst: 'alle lampjes', meer: true, v: false }
      : wie === 'leds'
        ? { tekst: 'de LED', meer: false, v: false }
        : wie === 'motoren'
          ? { tekst: 'de motor', meer: false, v: false }
          : wie === 'zoemers'
            ? { tekst: 'de zoemer', meer: false, v: false }
            : { tekst: naam ? `lampje ${naam}` : 'het lampje', meer: false, v: false },
  licht: (hoe, meer) => (hoe === 'uit' ? (meer ? 'zijn uit' : 'is uit') : hoe === 'aan' ? (meer ? 'branden' : 'brandt') : `${meer ? 'branden' : 'brandt'} ${hoe}`),
  motor: { nee: 'de motor staat stil', ja: 'de motor draait', rechts: 'de motor draait rechtsom', links: 'de motor draait linksom' },
  zoemer: { aan: 'de zoemer zoemt', uit: 'de zoemer is stil' },
  veilig: 'nergens kortsluiting, hoe je de knoppen ook zet',
  gelijk: 'elk onderdeel op dezelfde plek als op de kaart',
  precies: (n, x) => `precies ${n} ${x}`,
  hooguit: (n, x) => `hooguit ${n} ${x}`,
  minstens: (n, x) => `minstens ${n} ${x}`,
  leeg: 'Er ligt nog niets op het bord.',
  bordMag: 'Je hebt een vast onderdeel veranderd, of meer onderdelen gebruikt dan er in de bak zaten.',
  kortsluiting: 'Kortsluiting: de stroom kan van de plus naar de min zonder door een lampje of iets anders te gaan.',
  ledTeVeel: 'De LED krijgt veel te veel stroom en gaat stuk.',
  klopt: (x) => `Dit klopt nog niet: ${x}.`,
  schakelaar: { dicht: 'schakelaar dicht', open: 'schakelaar open' },
};

/* Engels: dezelfde woorden als in de app (sommie, core/digitaal/kring-en.ts). */
const EN_NAAM: Record<Soort, [string, string]> = {
  draad: ['connector', 'connectors'],
  kabel: ['wire', 'wires'],
  batterij: ['battery holder', 'battery holders'],
  lamp: ['bulb', 'bulbs'],
  led: ['red LED', 'red LEDs'],
  ledgroen: ['green LED', 'green LEDs'],
  weerstand: ['resistor', 'resistors'],
  schakelaar: ['switch', 'switches'],
  knop: ['push button', 'push buttons'],
  magneet: ['magnetic switch', 'magnetic switches'],
  aanraak: ['touch switch', 'touch switches'],
  sensor: ['light sensor', 'light sensors'],
  motor: ['motor', 'motors'],
  zoemer: ['buzzer', 'buzzers'],
};
const EN: Woorden = {
  naam: EN_NAAM,
  draad: (l, meer) => `${meer ? 'connectors' : 'connector'} of ${l}`,
  categorie: { stroom: 'Power', verbinden: 'Connect', schakelaars: 'Switches', licht: 'Light', beweging: 'Motion and sound', weerstand: 'Resistance' },
  een: (s) => `${/^[aeiou]/i.test(EN_NAAM[s][0]) ? 'an' : 'a'} ${EN_NAAM[s][0]}`,
  pastNiet: 'It does not fit on the board like that.',
  ligtAl: (x) => `There is already ${x} there. Two parts may only click together on a stud at their ends.`,
  toestand: {
    knopIn: 'when the button is pressed',
    knopLos: 'when the button is released',
    magneetBij: 'when the magnet is near',
    magneetWeg: 'when the magnet is away',
    vingerOp: 'when you touch the touch switch',
    vingerWeg: 'when you do not touch the touch switch',
    licht: 'in the light',
    donker: 'in the dark',
  },
  achter: (w) => (w.length ? ` ${w.join(' and ')}` : ''),
  wie: (wie, naam) =>
    wie === 'lampen'
      ? { tekst: 'all the bulbs', meer: true, v: false }
      : wie === 'leds'
        ? { tekst: 'the LED', meer: false, v: false }
        : wie === 'motoren'
          ? { tekst: 'the motor', meer: false, v: false }
          : wie === 'zoemers'
            ? { tekst: 'the buzzer', meer: false, v: false }
            : { tekst: naam ? `bulb ${naam}` : 'the bulb', meer: false, v: false },
  licht: (hoe, meer) => (hoe === 'uit' ? (meer ? 'are off' : 'is off') : hoe === 'aan' ? (meer ? 'shine' : 'shines') : `${meer ? 'shine' : 'shines'} ${hoe === 'fel' ? 'brightly' : 'dimly'}`),
  motor: { nee: 'the motor stands still', ja: 'the motor turns', rechts: 'the motor turns clockwise', links: 'the motor turns anticlockwise' },
  zoemer: { aan: 'the buzzer buzzes', uit: 'the buzzer is silent' },
  veilig: 'no short circuit anywhere, however you set the buttons',
  gelijk: 'every part in the same place as on the card',
  precies: (n, x) => `exactly ${n} ${x}`,
  hooguit: (n, x) => `at most ${n} ${x}`,
  minstens: (n, x) => `at least ${n} ${x}`,
  leeg: 'There is nothing on the board yet.',
  bordMag: 'You changed a fixed part, or used more parts than there were in the tray.',
  kortsluiting: 'Short circuit: the current can go from plus to minus without passing through a bulb or anything else.',
  ledTeVeel: 'The LED gets far too much current and breaks.',
  klopt: (x) => `Not right yet: ${x}.`,
  schakelaar: { dicht: 'switch closed', open: 'switch open' },
};

/* Duits: du. Zelfstandige naamwoorden met hoofdletter; Taster = drukknop, Summer = zoemer. */
const DE_NAAM: Record<Soort, [string, string]> = {
  draad: ['Verbindungsstück', 'Verbindungsstücke'],
  kabel: ['Kabel', 'Kabel'],
  batterij: ['Batteriehalter', 'Batteriehalter'],
  lamp: ['Lämpchen', 'Lämpchen'],
  led: ['rote LED', 'rote LEDs'],
  ledgroen: ['grüne LED', 'grüne LEDs'],
  weerstand: ['Widerstand', 'Widerstände'],
  schakelaar: ['Schalter', 'Schalter'],
  knop: ['Taster', 'Taster'],
  magneet: ['Magnetschalter', 'Magnetschalter'],
  aanraak: ['Berührungsschalter', 'Berührungsschalter'],
  sensor: ['Lichtsensor', 'Lichtsensoren'],
  motor: ['Motor', 'Motoren'],
  zoemer: ['Summer', 'Summer'],
};
const DE_GESLACHT: Record<Soort, Geslacht> = { draad: 'o', kabel: 'o', batterij: 'm', lamp: 'o', led: 'v', ledgroen: 'v', weerstand: 'm', schakelaar: 'm', knop: 'm', magneet: 'm', aanraak: 'm', sensor: 'm', motor: 'm', zoemer: 'm' };
const DE: Woorden = {
  naam: DE_NAAM,
  draad: (l, meer) => `${meer ? 'Verbindungsstücke' : 'Verbindungsstück'} (${l})`,
  categorie: { stroom: 'Strom', verbinden: 'Verbinden', schakelaars: 'Schalter', licht: 'Licht', beweging: 'Bewegung und Ton', weerstand: 'Widerstand' },
  een: (s) => `${metGeslacht(DE_GESLACHT, 'ein', 'eine', 'ein')(s)} ${DE_NAAM[s][0]}`,
  pastNiet: 'So passt es nicht auf die Platte.',
  ligtAl: (x) => `Da liegt schon ${x}. Zwei Teile dürfen nur an einem Druckknopf an ihrem Ende zusammengesteckt werden.`,
  toestand: {
    knopIn: 'wenn der Taster gedrückt ist',
    knopLos: 'wenn der Taster nicht gedrückt ist',
    magneetBij: 'wenn der Magnet daneben liegt',
    magneetWeg: 'wenn der Magnet weg ist',
    vingerOp: 'wenn du den Berührungsschalter berührst',
    vingerWeg: 'wenn du den Berührungsschalter nicht berührst',
    licht: 'im Hellen',
    donker: 'im Dunkeln',
  },
  // Vor einem Nebensatz mit "wenn" steht ein Komma.
  achter: (w) => (w.length ? `${w[0].startsWith('wenn') ? ',' : ''} ${w.join(' und ')}` : ''),
  wie: (wie, naam) =>
    wie === 'lampen'
      ? { tekst: 'alle Lämpchen', meer: true, v: false }
      : wie === 'leds'
        ? { tekst: 'die LED', meer: false, v: true }
        : wie === 'motoren'
          ? { tekst: 'der Motor', meer: false, v: false }
          : wie === 'zoemers'
            ? { tekst: 'der Summer', meer: false, v: false }
            : { tekst: naam ? `Lämpchen ${naam}` : 'das Lämpchen', meer: false, v: false },
  licht: (hoe, meer) => (hoe === 'uit' ? (meer ? 'sind aus' : 'ist aus') : `${meer ? 'leuchten' : 'leuchtet'}${hoe === 'fel' ? ' hell' : hoe === 'zwak' ? ' schwach' : ''}`),
  motor: { nee: 'der Motor steht still', ja: 'der Motor dreht sich', rechts: 'der Motor dreht sich im Uhrzeigersinn', links: 'der Motor dreht sich gegen den Uhrzeigersinn' },
  zoemer: { aan: 'der Summer summt', uit: 'der Summer ist still' },
  veilig: 'nirgends ein Kurzschluss, egal wie du die Schalter stellst',
  gelijk: 'jedes Bauteil an derselben Stelle wie auf der Karte',
  precies: (n, x) => `genau ${n} ${x}`,
  hooguit: (n, x) => `höchstens ${n} ${x}`,
  minstens: (n, x) => `mindestens ${n} ${x}`,
  leeg: 'Auf der Platte liegt noch nichts.',
  bordMag: 'Du hast ein festes Bauteil verändert oder mehr Bauteile benutzt, als in der Kiste waren.',
  kortsluiting: 'Kurzschluss: Der Strom kann von Plus nach Minus fließen, ohne durch ein Lämpchen oder etwas anderes zu gehen.',
  ledTeVeel: 'Die LED bekommt viel zu viel Strom und geht kaputt.',
  klopt: (x) => `Das stimmt noch nicht: ${x}.`,
  schakelaar: { dicht: 'Schalter geschlossen', open: 'Schalter offen' },
};

/* Frans: tu. Een harde spatie vóór : en ? zoals in het Frans hoort. */
const FR_NAAM: Record<Soort, [string, string]> = {
  draad: ['connecteur', 'connecteurs'],
  kabel: ['fil', 'fils'],
  batterij: ['support de piles', 'supports de piles'],
  lamp: ['lampe', 'lampes'],
  led: ['LED rouge', 'LED rouges'],
  ledgroen: ['LED verte', 'LED vertes'],
  weerstand: ['résistance', 'résistances'],
  schakelaar: ['interrupteur', 'interrupteurs'],
  knop: ['bouton-poussoir', 'boutons-poussoirs'],
  magneet: ['interrupteur magnétique', 'interrupteurs magnétiques'],
  aanraak: ['interrupteur tactile', 'interrupteurs tactiles'],
  sensor: ['capteur de lumière', 'capteurs de lumière'],
  motor: ['moteur', 'moteurs'],
  zoemer: ['buzzer', 'buzzers'],
};
const FR_GESLACHT: Record<Soort, Geslacht> = { draad: 'm', kabel: 'm', batterij: 'm', lamp: 'v', led: 'v', ledgroen: 'v', weerstand: 'v', schakelaar: 'm', knop: 'm', magneet: 'm', aanraak: 'm', sensor: 'm', motor: 'm', zoemer: 'm' };
const FR: Woorden = {
  naam: FR_NAAM,
  draad: (l, meer) => `${meer ? 'connecteurs' : 'connecteur'} de ${l}`,
  categorie: { stroom: 'Courant', verbinden: 'Relier', schakelaars: 'Interrupteurs', licht: 'Lumière', beweging: 'Mouvement et son', weerstand: 'Résistance' },
  een: (s) => `${metGeslacht(FR_GESLACHT, 'un', 'une', 'un')(s)} ${FR_NAAM[s][0]}`,
  pastNiet: 'Comme ça, ça ne rentre pas sur la plaque.',
  ligtAl: (x) => `Il y a déjà ${x} ici. Deux pièces ne peuvent se clipser que sur un plot, au bout.`,
  toestand: {
    knopIn: 'quand tu appuies sur le bouton-poussoir',
    knopLos: 'quand tu lâches le bouton-poussoir',
    magneetBij: "quand l'aimant est tout près",
    magneetWeg: "quand l'aimant est loin",
    vingerOp: "quand tu touches l'interrupteur tactile",
    vingerWeg: "quand tu ne touches pas l'interrupteur tactile",
    licht: 'à la lumière',
    donker: 'dans le noir',
  },
  achter: (w) => (w.length ? ` ${w.join(' et ')}` : ''),
  wie: (wie, naam) =>
    wie === 'lampen'
      ? { tekst: 'toutes les lampes', meer: true, v: true }
      : wie === 'leds'
        ? { tekst: 'la LED', meer: false, v: true }
        : wie === 'motoren'
          ? { tekst: 'le moteur', meer: false, v: false }
          : wie === 'zoemers'
            ? { tekst: 'le buzzer', meer: false, v: false }
            : { tekst: naam ? `la lampe ${naam}` : 'la lampe', meer: false, v: true },
  licht: (hoe, meer, v) =>
    hoe === 'uit'
      ? `${meer ? 'sont' : 'est'} ${v ? 'éteinte' : 'éteint'}${meer ? 's' : ''}`
      : `${meer ? 'brillent' : 'brille'}${hoe === 'fel' ? ' fort' : hoe === 'zwak' ? ' faiblement' : ''}`,
  motor: { nee: "le moteur est à l'arrêt", ja: 'le moteur tourne', rechts: "le moteur tourne dans le sens des aiguilles d'une montre", links: "le moteur tourne dans le sens inverse des aiguilles d'une montre" },
  zoemer: { aan: 'le buzzer sonne', uit: 'le buzzer est silencieux' },
  veilig: 'aucun court-circuit, quelle que soit la position des boutons',
  gelijk: 'chaque pièce au même endroit que sur la carte',
  precies: (n, x) => `exactement ${n} ${x}`,
  hooguit: (n, x) => `au maximum ${n} ${x}`,
  minstens: (n, x) => `au moins ${n} ${x}`,
  leeg: "Il n'y a encore rien sur la plaque.",
  bordMag: "Tu as changé une pièce fixe, ou utilisé plus de pièces qu'il n'y en avait dans la boîte.",
  kortsluiting: 'Court-circuit : le courant peut aller du plus au moins sans passer par une lampe ou autre chose.',
  ledTeVeel: 'La LED reçoit beaucoup trop de courant et grille.',
  klopt: (x) => `Ce n'est pas encore bon : ${x}.`,
  schakelaar: { dicht: 'interrupteur fermé', open: 'interrupteur ouvert' },
};

/* Spaans (Spanje): tú. Pulsador = drukknop, zumbador = zoemer, portapilas = batterijhouder. */
const ES_NAAM: Record<Soort, [string, string]> = {
  draad: ['conector', 'conectores'],
  kabel: ['cable', 'cables'],
  batterij: ['portapilas', 'portapilas'],
  lamp: ['bombilla', 'bombillas'],
  led: ['LED rojo', 'LED rojos'],
  ledgroen: ['LED verde', 'LED verdes'],
  weerstand: ['resistencia', 'resistencias'],
  schakelaar: ['interruptor', 'interruptores'],
  knop: ['pulsador', 'pulsadores'],
  magneet: ['interruptor magnético', 'interruptores magnéticos'],
  aanraak: ['interruptor táctil', 'interruptores táctiles'],
  sensor: ['sensor de luz', 'sensores de luz'],
  motor: ['motor', 'motores'],
  zoemer: ['zumbador', 'zumbadores'],
};
const ES_GESLACHT: Record<Soort, Geslacht> = { draad: 'm', kabel: 'm', batterij: 'm', lamp: 'v', led: 'm', ledgroen: 'm', weerstand: 'v', schakelaar: 'm', knop: 'm', magneet: 'm', aanraak: 'm', sensor: 'm', motor: 'm', zoemer: 'm' };
const ES: Woorden = {
  naam: ES_NAAM,
  draad: (l, meer) => `${meer ? 'conectores' : 'conector'} de ${l}`,
  categorie: { stroom: 'Corriente', verbinden: 'Conectar', schakelaars: 'Interruptores', licht: 'Luz', beweging: 'Movimiento y sonido', weerstand: 'Resistencia' },
  een: (s) => `${metGeslacht(ES_GESLACHT, 'un', 'una', 'un')(s)} ${ES_NAAM[s][0]}`,
  pastNiet: 'Así no cabe en la placa.',
  ligtAl: (x) => `Ahí ya hay ${x}. Dos piezas solo se pueden enganchar por un punto de sus extremos.`,
  toestand: {
    knopIn: 'cuando aprietas el pulsador',
    knopLos: 'cuando sueltas el pulsador',
    magneetBij: 'cuando el imán está cerca',
    magneetWeg: 'cuando el imán está lejos',
    vingerOp: 'cuando tocas el interruptor táctil',
    vingerWeg: 'cuando no tocas el interruptor táctil',
    licht: 'con luz',
    donker: 'a oscuras',
  },
  achter: (w) => (w.length ? ` ${w.join(' y ')}` : ''),
  wie: (wie, naam) =>
    wie === 'lampen'
      ? { tekst: 'todas las bombillas', meer: true, v: true }
      : wie === 'leds'
        ? { tekst: 'el LED', meer: false, v: false }
        : wie === 'motoren'
          ? { tekst: 'el motor', meer: false, v: false }
          : wie === 'zoemers'
            ? { tekst: 'el zumbador', meer: false, v: false }
            : { tekst: naam ? `la bombilla ${naam}` : 'la bombilla', meer: false, v: true },
  licht: (hoe, meer, v) => {
    const eind = `${v ? 'a' : 'o'}${meer ? 's' : ''}`;
    if (hoe === 'uit') return `${meer ? 'están' : 'está'} apagad${eind}`;
    if (hoe === 'aan') return `${meer ? 'están' : 'está'} encendid${eind}`;
    return `${meer ? 'brillan' : 'brilla'} ${hoe === 'fel' ? 'mucho' : 'poco'}`;
  },
  motor: { nee: 'el motor está parado', ja: 'el motor gira', rechts: 'el motor gira en el sentido de las agujas del reloj', links: 'el motor gira en sentido contrario a las agujas del reloj' },
  zoemer: { aan: 'el zumbador suena', uit: 'el zumbador está en silencio' },
  veilig: 'ningún cortocircuito, da igual cómo pongas los interruptores',
  gelijk: 'cada pieza en el mismo sitio que en la tarjeta',
  precies: (n, x) => `exactamente ${n} ${x}`,
  hooguit: (n, x) => `como mucho ${n} ${x}`,
  minstens: (n, x) => `al menos ${n} ${x}`,
  leeg: 'Todavía no hay nada en la placa.',
  bordMag: 'Has cambiado una pieza fija o has usado más piezas de las que había en la caja.',
  kortsluiting: 'Cortocircuito: la corriente puede ir del polo positivo al negativo sin pasar por una bombilla ni por nada más.',
  ledTeVeel: 'El LED recibe demasiada corriente y se rompe.',
  klopt: (x) => `Esto todavía no está bien: ${x}.`,
  schakelaar: { dicht: 'interruptor cerrado', open: 'interruptor abierto' },
};

/** Alle woorden per taal. */
export const WOORDEN: Record<Taal, Woorden> = { nl: NL, en: EN, de: DE, fr: FR, es: ES };
/** De woorden van een taal; een onbekende taal wordt Nederlands. */
const woorden = (taal: Taal = 'nl'): Woorden => WOORDEN[taal] ?? NL;

function toestandTekst(w: Woorden, bij?: Partial<Toestand>): string {
  if (!bij) return '';
  const t = w.toestand;
  const z: string[] = [];
  if (bij.knop !== undefined) z.push(bij.knop ? t.knopIn : t.knopLos);
  if (bij.magneet !== undefined) z.push(bij.magneet ? t.magneetBij : t.magneetWeg);
  if (bij.vinger !== undefined) z.push(bij.vinger ? t.vingerOp : t.vingerWeg);
  if (bij.licht !== undefined) z.push(bij.licht ? t.licht : t.donker);
  return w.achter(z);
}

/** Een doel in woorden: "lampje A brandt fel als de knop is ingedrukt". Zonder taal: Nederlands. */
export function doelTekst(d: Doel, namen?: Record<string, string>, taal: Taal = 'nl'): string {
  const w = woorden(taal);
  switch (d.soort) {
    case 'licht': {
      const wie = w.wie(d.wie, WIE_SOORT[d.wie] ? undefined : namen?.[d.wie]);
      return `${wie.tekst} ${w.licht(d.hoe, wie.meer, wie.v)}${toestandTekst(w, d.bij)}`;
    }
    case 'draait':
      return `${w.motor[d.richting]}${toestandTekst(w, d.bij)}`;
    case 'zoemt':
      return `${d.aan ? w.zoemer.aan : w.zoemer.uit}${toestandTekst(w, d.bij)}`;
    case 'veilig':
      return w.veilig;
    case 'gelijk':
      return w.gelijk;
    case 'aantal': {
      const [een, veel] = w.naam[d.delen];
      const naam = (n: number) => (n === 1 ? een : veel);
      if (d.min !== undefined && d.max !== undefined && d.min === d.max) return w.precies(d.min, naam(d.min));
      if (d.max !== undefined) return w.hooguit(d.max, naam(d.max));
      return w.minstens(d.min ?? 0, naam(d.min ?? 0));
    }
  }
}

/** Waarom een kring nog niet goed is, in één zin. Leeg als hij goed is. Zonder taal: Nederlands. */
export function waaromNiet(o: Opdracht, antwoord: string, taal: Taal = 'nl'): string {
  const w = woorden(taal);
  const delen = leesBord(antwoord, o.breed, o.hoog);
  if (!delen || delen.length === 0) return w.leeg;
  if (!bordMag(o, delen)) return w.bordMag;
  for (const t of alleToestanden(delen)) {
    const u = simuleer(o.breed, o.hoog, delen, t);
    if (u.kortsluiting) return w.kortsluiting;
    if (u.ledTeVeel.length > 0) return w.ledTeVeel;
  }
  const mis = o.doelen.find((d) => !doelGehaald(d, delen, o.breed, o.hoog));
  return mis ? w.klopt(doelTekst(mis, o.namen, taal)) : '';
}

/** De kring kort in woorden: "1 batterijhouder, 3 verbindingsstukken, 1 lampje, schakelaar dicht". Zonder taal: Nederlands. */
export function kringTekst(delen: Deel[], taal: Taal = 'nl'): string {
  if (delen.length === 0) return '';
  const w = woorden(taal);
  const tel = new Map<Soort, number>();
  for (const d of delen) tel.set(d.soort, (tel.get(d.soort) ?? 0) + 1);
  const rij = [...tel].map(([s, n]) => `${n} ${n === 1 ? w.naam[s][0] : w.naam[s][1]}`);
  for (const d of delen.filter((x) => x.soort === 'schakelaar')) rij.push(d.stand === '1' ? w.schakelaar.dicht : w.schakelaar.open);
  return rij.join(', ');
}

/* ----------------------------------------------------------------------------------------- symbolen -- */

/**
 * Het schemasymbool van een onderdeel, als een lijst eenvoudige SVG-vormen in een eigen assenstelsel: het deel loopt
 * van x = 0 tot x = 2 (de twee uiteinden), y = 0 is de lijn, en de plus ligt bij x = 2. Wie tekent, schaalt dit naar
 * het bord, draait het voor een staand deel, en spiegelt het als de plus aan het eerste punt ligt (stand `<`).
 * Een verbindingsstuk is geen symbool: dat is een lijn.
 */
export type Vorm =
  | { t: 'lijn'; x1: number; y1: number; x2: number; y2: number; dik?: boolean }
  | { t: 'cirkel'; cx: number; cy: number; r: number; vol?: boolean }
  | { t: 'rect'; x: number; y: number; w: number; h: number; vol?: boolean }
  | { t: 'pad'; d: string; vol?: boolean }
  | { t: 'tekst'; x: number; y: number; tekst: string };

const draadjes = (a: number, b: number): Vorm[] => [
  { t: 'lijn', x1: 0, y1: 0, x2: a, y2: 0 },
  { t: 'lijn', x1: b, y1: 0, x2: 2, y2: 0 },
];

export function symbool(soort: Soort, dicht = false): Vorm[] {
  switch (soort) {
    case 'draad':
    case 'kabel':
      return [{ t: 'lijn', x1: 0, y1: 0, x2: 2, y2: 0 }];
    case 'batterij':
      // Lange plaat = plus (rechts), korte dikke plaat = min.
      return [...draadjes(0.88, 1.12), { t: 'lijn', x1: 0.88, y1: -0.16, x2: 0.88, y2: 0.16, dik: true }, { t: 'lijn', x1: 1.12, y1: -0.34, x2: 1.12, y2: 0.34 }, { t: 'tekst', x: 1.4, y: -0.3, tekst: '+' }];
    case 'lamp':
      return [...draadjes(0.68, 1.32), { t: 'cirkel', cx: 1, cy: 0, r: 0.32 }, { t: 'lijn', x1: 0.77, y1: -0.23, x2: 1.23, y2: 0.23 }, { t: 'lijn', x1: 0.77, y1: 0.23, x2: 1.23, y2: -0.23 }];
    case 'led':
    case 'ledgroen':
      // Plus (anode) rechts: de driehoek wijst naar links, naar de streep (kathode).
      return [
        ...draadjes(0.78, 1.22),
        { t: 'pad', d: 'M1.22 -0.24 L1.22 0.24 L0.82 0 Z', vol: true },
        { t: 'lijn', x1: 0.8, y1: -0.24, x2: 0.8, y2: 0.24, dik: true },
        { t: 'pad', d: 'M0.95 -0.3 L0.8 -0.5 M0.8 -0.5 L0.8 -0.4 M0.8 -0.5 L0.88 -0.46' },
        { t: 'pad', d: 'M1.1 -0.3 L0.95 -0.5 M0.95 -0.5 L0.95 -0.4 M0.95 -0.5 L1.03 -0.46' },
      ];
    case 'weerstand':
      return [...draadjes(0.62, 1.38), { t: 'rect', x: 0.62, y: -0.15, w: 0.76, h: 0.3 }];
    case 'sensor':
      return [
        ...draadjes(0.62, 1.38),
        { t: 'rect', x: 0.62, y: -0.15, w: 0.76, h: 0.3 },
        { t: 'pad', d: 'M0.62 -0.62 L0.86 -0.26 M0.86 -0.26 L0.76 -0.3 M0.86 -0.26 L0.86 -0.36' },
        { t: 'pad', d: 'M0.86 -0.62 L1.1 -0.26 M1.1 -0.26 L1 -0.3 M1.1 -0.26 L1.1 -0.36' },
      ];
    case 'schakelaar':
      return [
        ...draadjes(0.66, 1.34),
        // Twee contactpunten (rondjes) en een hendel: dicht ligt hij op de rand van het rechter rondje, open staat hij omhoog.
        { t: 'cirkel', cx: 0.66, cy: 0, r: 0.07, vol: true },
        { t: 'cirkel', cx: 1.34, cy: 0, r: 0.08 },
        dicht ? { t: 'lijn', x1: 0.66, y1: 0, x2: 1.28, y2: -0.05 } : { t: 'lijn', x1: 0.66, y1: 0, x2: 1.22, y2: -0.4 },
      ];
    case 'knop':
      return [
        ...draadjes(0.66, 1.34),
        { t: 'cirkel', cx: 0.66, cy: 0, r: 0.05, vol: true },
        { t: 'cirkel', cx: 1.34, cy: 0, r: 0.05, vol: true },
        { t: 'lijn', x1: 0.6, y1: dicht ? -0.04 : -0.2, x2: 1.4, y2: dicht ? -0.04 : -0.2 },
        { t: 'lijn', x1: 1, y1: dicht ? -0.04 : -0.2, x2: 1, y2: dicht ? -0.32 : -0.48 },
        { t: 'lijn', x1: 0.88, y1: dicht ? -0.32 : -0.48, x2: 1.12, y2: dicht ? -0.32 : -0.48 },
      ];
    case 'magneet':
      return [
        ...draadjes(0.6, 1.4),
        { t: 'rect', x: 0.5, y: -0.24, w: 1, h: 0.48 },
        dicht ? { t: 'lijn', x1: 0.6, y1: 0, x2: 1.4, y2: 0 } : { t: 'lijn', x1: 0.6, y1: 0, x2: 1.32, y2: -0.16 },
      ];
    case 'aanraak':
      return [...draadjes(0.82, 1.18), { t: 'rect', x: 0.72, y: -0.3, w: 0.1, h: 0.6, vol: true }, { t: 'rect', x: 1.18, y: -0.3, w: 0.1, h: 0.6, vol: true }];
    case 'motor':
      return [...draadjes(0.66, 1.34), { t: 'cirkel', cx: 1, cy: 0, r: 0.34 }, { t: 'tekst', x: 1, y: 0.12, tekst: 'M' }, { t: 'tekst', x: 1.5, y: -0.3, tekst: '+' }];
    case 'zoemer':
      return [...draadjes(0.7, 1.3), { t: 'pad', d: 'M0.7 0 L0.7 -0.36 A0.3 0.3 0 0 1 1.3 -0.36 L1.3 0 Z' }];
  }
}
