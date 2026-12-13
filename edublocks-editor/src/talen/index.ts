// De talen van de editor. De app kiest de taal met `?taal=` in de iframe-url: nl, en, de, fr of es (anders nl).
// Elke taal staat in één bestand (nl.ts, en.ts, de.ts, fr.ts, es.ts) met dezelfde vakken en sleutels; nl.ts is de
// maat. Ontbreekt een zin in een taal, dan Engels, dan Nederlands (scripts/test.mjs eist wel 100% dekking).
// Code (Python, HTML, CSS, `print(`, `<p>`, kleurnamen in code) wordt nooit vertaald.
import nl from './nl';
import en from './en';
import de from './de';
import fr from './fr';
import es from './es';

export type Taal = 'nl' | 'en' | 'de' | 'fr' | 'es';
export const TALEN: Taal[] = ['nl', 'en', 'de', 'fr', 'es'];

/** De vakken van een taalbestand. */
export interface Teksten {
  /** Knoppen, tabs, titels, het venster en meldingen van de schil (index.html, editor.ts, brug.js). */
  ui: Record<string, string>;
  /** Uitleg vóór een Python-fout, per Engelse foutsoort; {naam} = de onbekende naam. */
  fout: Record<string, string>;
  /** Categorienamen en kopjes van de werkbalk, per Engelse EduBlocks-naam. */
  namen: Record<string, string>;
  /** De tekst die een blok uit de werkbalk meebrengt (geen code). */
  standaard: Record<string, string>;
  /** De tooltips van EduBlocks, per Engelse tekst. */
  tooltips: Record<string, string>;
  /** Tooltips per bloktype, waar EduBlocks een verkeerde of geen tooltip geeft. */
  perBlok: Record<string, string>;
  /** Tekst in een blok die geen code is (het startblok). */
  velden: Record<string, string>;
  /** Labels van schuiven. */
  labels: Record<string, string>;
}

export const WOORDENBOEKEN: Record<Taal, Teksten> = { nl, en, de, fr, es };

/** De taal uit `?taal=`; alles behalve nl|en|de|fr|es wordt nl. */
export function kiesTaal(zoek: string = typeof location !== 'undefined' ? location.search : ''): Taal {
  const t = (new URLSearchParams(zoek).get('taal') || '').trim().toLowerCase();
  return (TALEN as string[]).includes(t) ? (t as Taal) : 'nl';
}

export const taal: Taal = kiesTaal();

/** Eén vak in de gekozen taal, met Engels en dan Nederlands als vangnet. Zonder prototype: 'constructor' of
    'toString' in een blok mag niets opleveren. */
function vak(v: keyof Teksten): Record<string, string> {
  return Object.assign(Object.create(null), WOORDENBOEKEN.nl[v], WOORDENBOEKEN.en[v], WOORDENBOEKEN[taal][v]);
}
export const UI = vak('ui');
export const FOUT = vak('fout');
export const NAMEN = vak('namen');
export const STANDAARD = vak('standaard');
export const TOOLTIPS = vak('tooltips');
export const PER_BLOK = vak('perBlok');
export const VELDEN = vak('velden');
export const LABELS = vak('labels');
/** De Nederlandse categorienamen: oude aanroepen sturen die nog (werkbalk/beperk). */
export const NAMEN_NL: Record<string, string> = Object.assign(Object.create(null), WOORDENBOEKEN.nl.namen);

/** Een zin van de schil, met {plekken} ingevuld. */
export function t(sleutel: string, plek: Record<string, string | number> = {}): string {
  const s = UI[sleutel] ?? sleutel;
  return s.replace(/\{(\w+)\}/g, (h, k) => (k in plek ? String(plek[k]) : h));
}
