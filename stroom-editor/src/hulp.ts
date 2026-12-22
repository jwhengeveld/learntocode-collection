/**
 * Meezoeken in een kring die nog niets doet, en een paar voorbeelden. Zonder browser, zodat de test het in node draait.
 * Los van kring.ts: dat bestand staat ook letterlijk in de leeromgeving en verandert hier niet door.
 *
 * Licentie: MIT (zie LICENSE in de wortel van deze repository).
 */
import { GEWOON, KORTSLUITING, isDicht, isLed, knoppenVan, legDeel, plekVan, puntenVan, simuleer, type Deel, type Kring, type Punt, type Soort, type Toestand, type Uitkomst } from './kring';

export type HulpCode = 'geenBatterij' | 'kortsluiting' | 'ledTeVeel' | 'geenVerbruiker' | 'goed' | 'open' | 'bedien' | 'donker' | 'ledOm' | 'teWeinig' | 'losEind' | 'omweg' | 'nietVerbonden';
export interface Hulp {
  code: HulpCode;
  /** De delen waar het over gaat. */
  delen: Deel[];
  /** De punten waar het over gaat (losse einden). */
  punten: Punt[];
}

const VERBRUIKERS: Soort[] = ['lamp', 'led', 'ledgroen', 'motor', 'zoemer'];
const LOOPT = 1e-4;

function werkt(d: Deel, u: Uitkomst): boolean {
  const x = u.per[plekVan(d)];
  if (!x) return false;
  if (d.soort === 'motor') return !!x.draait;
  if (d.soort === 'zoemer') return !!x.zoemt;
  return !!x.licht && x.licht !== 'uit' && !x.stuk;
}
const stroomDoor = (d: Deel, u: Uitkomst) => {
  const x = u.per[plekVan(d)];
  return Math.max(Math.abs(x?.stroom ?? 0), ...(x?.stukken ?? []).map(Math.abs));
};
const naam = (p: Punt) => `${p[0]},${p[1]}`;

/** Wat is het eerste dat een kind kan verbeteren? Eén ding tegelijk, het belangrijkste eerst. */
export function zoekMee(k: Kring, t: Toestand): Hulp {
  const uit = (code: HulpCode, delen: Deel[] = [], punten: Punt[] = []): Hulp => ({ code, delen, punten });
  const u = simuleer(k.breed, k.hoog, k.delen, t);
  if (!k.delen.some((d) => d.soort === 'batterij')) return uit('geenBatterij');
  /* De korte weg zelf: alles waar bijna alle stroom doorheen gaat. */
  if (u.kortsluiting) return uit('kortsluiting', k.delen.filter((d) => stroomDoor(d, u) > KORTSLUITING));
  if (u.ledTeVeel.length) return uit('ledTeVeel', k.delen.filter((d) => u.ledTeVeel.includes(plekVan(d))));
  const verbruikers = k.delen.filter((d) => VERBRUIKERS.includes(d.soort));
  if (!verbruikers.length) return uit('geenVerbruiker');
  const stil = verbruikers.filter((d) => !werkt(d, u));
  if (!stil.length) return uit('goed');

  /* Zou het werken met alles dicht en licht op de sensor? Dan ligt het aan wat er nog open staat. */
  const dicht = k.delen.map((d) => (d.soort === 'schakelaar' ? { ...d, stand: '1' } : d));
  const ud = simuleer(k.breed, k.hoog, dicht, GEWOON);
  if (stil.some((d) => werkt(d, ud))) {
    const loopt = (d: Deel) => stroomDoor(d, ud) > LOOPT;
    const open = k.delen.filter((d) => !isDicht(d, t) && loopt(d));
    const schakelaars = open.filter((d) => d.soort === 'schakelaar');
    if (schakelaars.length) return uit('open', schakelaars);
    if (open.length) return uit('bedien', [open[0]]);
    const sensoren = k.delen.filter((d) => d.soort === 'sensor' && loopt(d));
    if (!t.licht && sensoren.length) return uit('donker', sensoren);
  }
  const om = stil.filter((d) => isLed(d.soort) && ud.per[plekVan(d)]?.sper);
  if (om.length) return uit('ledOm', om);
  /* Loopt bijna alle stroom ergens anders langs, dan ligt er een draad naast (daar blijft altijd een beetje over). */
  const meeste = Math.max(...k.delen.map((d) => stroomDoor(d, ud)));
  const weinig = stil.filter((d) => stroomDoor(d, ud) > Math.max(LOOPT, meeste * 0.05));
  if (weinig.length) return uit('teWeinig', weinig);

  const raakt = new Map<string, Deel[]>();
  for (const d of k.delen) for (const p of knoppenVan(d)) raakt.set(naam(p), [...(raakt.get(naam(p)) ?? []), d]);
  /* Losse einden: een uiteinde waar niets anders aan vast zit. Eerst die van de batterij en van wat stil is. */
  const los = (delen: Deel[]) => delen.flatMap((d) => [d.van, d.naar].filter((p) => raakt.get(naam(p))!.length === 1));
  const eigen = los(k.delen.filter((d) => d.soort === 'batterij' || stil.includes(d)));
  const punten = eigen.length ? eigen : los(k.delen);
  if (punten.length) return uit('losEind', [], punten);
  /* Alles zit vast en er loopt wel stroom, maar niet hierlangs: er ligt een draad naast. */
  const loopt = k.delen.some((d) => stroomDoor(d, ud) > LOOPT);
  return uit(loopt ? 'omweg' : 'nietVerbonden', stil);
}

/** Alle punten van een deel (voor de markering op het bord). */
export const vakVan = (d: Deel): Punt[] => (d.soort === 'kabel' ? [d.van, d.naar] : puntenVan(d));

/* ------------------------------------------------------------------------------------ voorbeelden -- */

export type VoorbeeldId = 'vbLamp' | 'vbSchakelaar' | 'vbSerie' | 'vbParallel' | 'vbLed' | 'vbMotor' | 'vbAlarm';
const kabel = (a: Punt, b: Punt) => legDeel('kabel', a, b);
/** De batterij bovenaan met de plus rechts; links een draad terug. */
const RING = (rechts: Soort | 'kabel', onder: Soort): Deel[] => [legDeel('batterij', [2, 1], [4, 1]), legDeel(rechts, [4, 1], [4, 3]), legDeel(onder, [2, 3], [4, 3]), kabel([2, 1], [2, 3])];
export const VOORBEELDEN: { id: VoorbeeldId; delen: Deel[] }[] = [
  { id: 'vbLamp', delen: RING('kabel', 'lamp') },
  { id: 'vbSchakelaar', delen: RING('schakelaar', 'lamp') },
  { id: 'vbSerie', delen: [legDeel('batterij', [1, 1], [3, 1]), kabel([3, 1], [5, 1]), legDeel('lamp', [5, 1], [5, 3]), legDeel('lamp', [3, 3], [5, 3]), kabel([1, 3], [3, 3]), kabel([1, 1], [1, 3])] },
  { id: 'vbParallel', delen: [...RING('kabel', 'lamp'), legDeel('lamp', [2, 5], [4, 5]), kabel([2, 3], [2, 5]), kabel([4, 3], [4, 5])] },
  { id: 'vbLed', delen: [legDeel('batterij', [2, 1], [4, 1]), legDeel('knop', [4, 1], [4, 3]), legDeel('led', [2, 3], [4, 3]), legDeel('weerstand', [2, 1], [2, 3])] },
  { id: 'vbMotor', delen: RING('schakelaar', 'motor') },
  { id: 'vbAlarm', delen: RING('magneet', 'zoemer') },
];
