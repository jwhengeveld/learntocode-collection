/*
 * De Hedy-editor: CodeMirror 6 met Hedy's eigen Lezer-parsers per level (bron/hedy-js/lezer-parsers, EUPL-1.2),
 * de vertaler (Pyodide in een Web Worker, public/vertaler.js) en de loper (Skulpt, src/loper.ts).
 *
 * Dit bestand bouwt de pagina op en zet een kleine API neer op window.HedyEditor; public/brug.js praat daarmee
 * en via postMessage met de app.
 */
import { T, TAAL } from './taal';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, Decoration, DecorationSet } from '@codemirror/view';
import { EditorState, Compartment, StateEffect, StateField, Annotation } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { HighlightStyle, LRLanguage, LanguageSupport, syntaxHighlighting, indentUnit } from '@codemirror/language';
import { styleTags, tags as t, Tag } from '@lezer/highlight';
import { PARSER_FACTORIES } from '../bron/hedy-js/lezer-parsers/language-packages';

declare const HedyLoper: {
  draai(o: any): Promise<{ ok: boolean; fout?: Fout; gestopt?: boolean; turtlePad: number[][] }>;
  stop(): void;
  bezig(): boolean;
};

export interface Fout {
  code: string;
  regel: number | null;
  tekst: string;
}

interface Vertaald {
  ok: boolean;
  fout?: Fout;
  waarschuwing?: Fout;
  python?: string;
  turtle?: boolean;
  pressed?: boolean;
  clear?: boolean;
  music?: boolean;
  sleep?: boolean;
  commands: string[];
  regels?: [number, number, number][];
}

const MIN_LEVEL = 1;
const MAX_LEVEL = 12;

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;

/* De vaste teksten van index.html in de taal van de editor. */
document.documentElement.lang = TAAL;
for (const [sel, sleutel] of [['#voeruit .label', 'voeruit'], ['#stop .label', 'stop'], ['#status', 'laden'], ['a.bron', 'bron']] as const) {
  const el = document.querySelector(sel);
  if (el) el.textContent = T(sleutel);
}
document.querySelector('section.uit')?.setAttribute('data-hier', T('hierKomt'));
document.getElementById('code')?.setAttribute('aria-label', T('code'));
document.querySelector('section.uit')?.setAttribute('aria-label', T('uitvoer'));
const knopUit = $<HTMLButtonElement>('voeruit');
const knopStop = $<HTMLButtonElement>('stop');
const statusEl = $('status');
const tekstEl = $('tekst');
const tekenveld = $('tekenveld');
const meldingEl = $('melding');
const invoerForm = $<HTMLFormElement>('invoer');
const invoerVraag = $('invoervraag');
const invoerVeld = $<HTMLInputElement>('invoerveld');

/* ---------- De vertaler (Pyodide in een worker) ---------- */

const worker = new Worker('vertaler.js?taal=' + TAAL);
let volgnummer = 0;
const wachtend = new Map<number, (v: Vertaald) => void>();
let vertalerKlaar = false;
let vertalerFout: string | null = null;
let klaarOk: () => void;
const vertalerGereed = new Promise<void>((ok) => (klaarOk = ok));

worker.addEventListener('message', (e) => {
  const b = e.data || {};
  if (b.soort === 'klaar') {
    vertalerKlaar = true;
    klaarOk();
    zetStatus();
  } else if (b.soort === 'mislukt') {
    vertalerFout = b.tekst;
    klaarOk();
    zetStatus();
  } else if (b.soort === 'vertaald') {
    const f = wachtend.get(b.id);
    wachtend.delete(b.id);
    if (f) f(b.uitkomst);
  }
});

function vertaal(code: string, level: number): Promise<Vertaald> {
  const id = ++volgnummer;
  return new Promise((ok) => {
    wachtend.set(id, ok);
    worker.postMessage({ soort: 'vertaal', id, code, level, taal: TAAL });
  });
}

/* ---------- De code-editor ---------- */

const hedyTags: Record<string, Tag> = {
  'print forward turn play color ask is echo sleep Comma': t.keyword,
  'at random remove from add to if else in not_in Op': t.keyword,
  'repeat times for range with return and or while': t.keyword,
  'elif def input to_list': t.keyword,
  'true false True False': t.number,
  Comment: t.lineComment,
  Text: t.name,
  String: t.string,
  'clear pressed': t.color,
  'Number Int': t.number,
  'define call': t.operatorKeyword,
  'Command/ErrorInvalid/Text': t.invalid,
};

const kleuren = HighlightStyle.define([
  { tag: t.keyword, color: '#1f4fa3', fontWeight: '600' },
  { tag: t.operatorKeyword, color: '#1f4fa3', fontWeight: '600' },
  { tag: t.color, color: '#9b2c6a', fontWeight: '600' },
  { tag: t.string, color: '#1a7a3a' },
  { tag: t.number, color: '#7a3cc2' },
  { tag: t.lineComment, color: '#6b7280', fontStyle: 'italic' },
  { tag: t.name, color: '#172c49' },
  { tag: t.invalid, color: '#b42318' },
]);

const taalPerLevel = new Map<number, LanguageSupport>();
function hedyTaal(level: number): LanguageSupport {
  let taal = taalPerLevel.get(level);
  if (!taal) {
    const parser = PARSER_FACTORIES[level](TAAL).configure({ props: [styleTags(hedyTags)] });
    taal = new LanguageSupport(LRLanguage.define({ parser, languageData: { commentTokens: { line: '#' } } }));
    taalPerLevel.set(level, taal);
  }
  return taal;
}

/* De regel met de fout krijgt een rode achtergrond, tot het kind weer typt. */
const zetFoutRegel = StateEffect.define<number | null>();
const foutRegel = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    if (tr.docChanged) deco = Decoration.none;
    for (const e of tr.effects) {
      if (e.is(zetFoutRegel)) {
        if (e.value == null || e.value < 1 || e.value > tr.state.doc.lines) deco = Decoration.none;
        else deco = Decoration.set([Decoration.line({ class: 'cm-foutregel' }).range(tr.state.doc.line(e.value).from)]);
      }
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

/* Leerbrug `markeer`: een regel licht op (paars, geen fout), tot het kind weer typt of de app hem weghaalt. */
const zetMarkeerRegel = StateEffect.define<number | null>();
const markeerRegel = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    if (tr.docChanged) deco = Decoration.none;
    for (const e of tr.effects) {
      if (e.is(zetMarkeerRegel)) {
        if (e.value == null || e.value < 1 || e.value > tr.state.doc.lines) deco = Decoration.none;
        else deco = Decoration.set([Decoration.line({ class: 'cm-markeerregel' }).range(tr.state.doc.line(e.value).from)]);
      }
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});
function markeer(regel: number | null): boolean {
  const n = typeof regel === 'number' && regel >= 1 && regel <= view.state.doc.lines ? Math.floor(regel) : null;
  view.dispatch({ effects: n ? [zetMarkeerRegel.of(n), EditorView.scrollIntoView(view.state.doc.line(n).from, { y: 'center' })] : [zetMarkeerRegel.of(null)] });
  return n !== null;
}

const vanApp = Annotation.define<boolean>();
const taalVak = new Compartment();
let level = MIN_LEVEL;
let gewijzigdTimer = 0;
const opGewijzigd: Array<(code: string) => void> = [];
const opUitgevoerd: Array<(u: { ok: boolean; fout?: Fout }) => void> = [];

const view = new EditorView({
  parent: $('code'),
  state: EditorState.create({
    doc: '',
    extensions: [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      drawSelection(),
      history(),
      indentUnit.of('    '),
      EditorState.tabSize.of(4),
      keymap.of([
        { key: 'Mod-Enter', run: () => (voerUit(), true) },
        ...defaultKeymap,
        ...historyKeymap,
        indentWithTab,
      ]),
      syntaxHighlighting(kleuren),
      taalVak.of(hedyTaal(level)),
      foutRegel,
      markeerRegel,
      EditorView.contentAttributes.of({ 'aria-label': T('jouwCode'), spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off' }),
      EditorView.updateListener.of((u) => {
        if (!u.docChanged || u.transactions.some((tr) => tr.annotation(vanApp))) return;
        clearTimeout(gewijzigdTimer);
        gewijzigdTimer = window.setTimeout(meldGewijzigd, 800);
      }),
    ],
  }),
});

function meldGewijzigd() {
  clearTimeout(gewijzigdTimer);
  gewijzigdTimer = 0;
  const code = view.state.doc.toString();
  opGewijzigd.forEach((f) => f(code));
}

function zetCode(code: string, nieuwLevel?: number) {
  if (nieuwLevel != null) {
    const n = Math.round(Number(nieuwLevel));
    if (!(n >= MIN_LEVEL && n <= MAX_LEVEL)) throw new Error('level moet tussen ' + MIN_LEVEL + ' en ' + MAX_LEVEL + ' liggen');
    level = n;
  }
  /* Een melding die nog wacht, hoort bij de vorige code. */
  clearTimeout(gewijzigdTimer);
  gewijzigdTimer = 0;
  HedyLoper.stop();
  wisUitvoer();
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: String(code ?? '').replace(/\t/g, '    ').replace(/\r\n?/g, '\n') },
    effects: [taalVak.reconfigure(hedyTaal(level)), zetFoutRegel.of(null)],
    annotations: vanApp.of(true),
  });
  document.documentElement.dataset.level = String(level);
}

/* ---------- Uitvoer ---------- */

function html(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}
/* Woorden uit de code staan in Hedy's foutteksten tussen backticks. */
function metCode(s: string): string {
  return html(s).replace(/`([^`]+)`/g, '<code>$1</code>');
}

function schrijf(tekst: string, soort?: string) {
  const s = document.createElement('span');
  if (soort) s.className = soort;
  s.textContent = tekst;
  tekstEl.appendChild(s);
  tekstEl.scrollTop = tekstEl.scrollHeight;
}

function toonMelding(f: Fout | null, soort: 'fout' | 'waarschuwing' = 'fout') {
  if (!f) {
    meldingEl.hidden = true;
    meldingEl.innerHTML = '';
    return;
  }
  meldingEl.hidden = false;
  meldingEl.className = 'melding ' + soort;
  meldingEl.innerHTML =
    '<span class="melding-teken" aria-hidden="true">!</span><div>' +
    (f.regel ? '<strong>' + T('regel', { n: f.regel }) + '</strong> ' : '') +
    metCode(f.tekst) +
    '</div>';
  if (soort === 'fout' && f.regel) view.dispatch({ effects: zetFoutRegel.of(f.regel) });
}

function wisUitvoer() {
  tekstEl.innerHTML = '';
  toonMelding(null);
  tekenveld.innerHTML = '';
  tekenveld.hidden = true;
  invoerForm.hidden = true;
  view.dispatch({ effects: zetFoutRegel.of(null) });
}

function vraagKind(prompt: string): Promise<string> {
  return new Promise((ok, nee) => {
    invoerVraag.textContent = prompt || T('antwoord');
    invoerVeld.value = '';
    invoerForm.hidden = false;
    setTimeout(() => invoerVeld.focus(), 0);
    const klaar = (e: Event) => {
      e.preventDefault();
      invoerForm.removeEventListener('submit', klaar);
      knopStop.removeEventListener('click', af);
      invoerForm.hidden = true;
      const antwoord = invoerVeld.value;
      if (prompt) schrijf(prompt + '\n', 'vraag');
      schrijf(antwoord + '\n', 'antwoord');
      ok(antwoord);
    };
    const af = () => {
      invoerForm.removeEventListener('submit', klaar);
      invoerForm.hidden = true;
      nee(new Error('gestopt'));
    };
    invoerForm.addEventListener('submit', klaar);
    knopStop.addEventListener('click', af, { once: true });
  });
}

function wachtOpToets(): Promise<string | null> {
  return new Promise((ok) => {
    meldingEl.hidden = false;
    meldingEl.className = 'melding info';
    meldingEl.textContent = T('toets');
    const opToets = (e: KeyboardEvent) => {
      if (e.key.length !== 1 && !/^Arrow/.test(e.key)) return;
      e.preventDefault();
      window.removeEventListener('keydown', opToets, true);
      knopStop.removeEventListener('click', af);
      toonMelding(null);
      ok(e.key);
    };
    const af = () => {
      window.removeEventListener('keydown', opToets, true);
      toonMelding(null);
      ok(null);
    };
    window.addEventListener('keydown', opToets, true);
    knopStop.addEventListener('click', af, { once: true });
    (document.activeElement as HTMLElement | null)?.blur();
  });
}

let geluid: AudioContext | null = null;
function speel(noot: string) {
  const m = /^([A-G])(#?)(\d)$/.exec(noot.toUpperCase());
  if (!m) return;
  const stap: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const halve = stap[m[1]] + (m[2] ? 1 : 0) + (Number(m[3]) - 4) * 12;
  try {
    geluid = geluid || new AudioContext();
    const osc = geluid.createOscillator();
    const vol = geluid.createGain();
    osc.frequency.value = 440 * Math.pow(2, halve / 12);
    vol.gain.setValueAtTime(0.2, geluid.currentTime);
    vol.gain.exponentialRampToValueAtTime(0.001, geluid.currentTime + 0.4);
    osc.connect(vol).connect(geluid.destination);
    osc.start();
    osc.stop(geluid.currentTime + 0.4);
  } catch {
    /* geen geluid: dan maar stil */
  }
}

/* ---------- Voer uit / Stop ---------- */

let draaitZichtbaar = false;

function zetStatus() {
  if (vertalerFout) {
    statusEl.textContent = T('nietGestart');
    knopUit.disabled = true;
  } else if (!vertalerKlaar) {
    statusEl.textContent = T('laden');
    knopUit.disabled = true;
  } else {
    statusEl.textContent = draaitZichtbaar ? T('draait') : '';
    knopUit.disabled = draaitZichtbaar;
  }
  knopStop.disabled = !draaitZichtbaar;
}

async function voerUit(): Promise<{ ok: boolean; fout?: Fout }> {
  if (!vertalerKlaar || draaitZichtbaar) return { ok: false };
  draaitZichtbaar = true;
  zetStatus();
  wisUitvoer();
  let uitkomst: { ok: boolean; fout?: Fout };
  try {
    const v = await vertaal(view.state.doc.toString(), level);
    if (!v.ok || !v.python) {
      toonMelding(v.fout || null);
      uitkomst = { ok: false, fout: v.fout };
    } else {
      if (v.waarschuwing) toonMelding(v.waarschuwing, 'waarschuwing');
      if (v.turtle) tekenveld.hidden = false;
      const r = await HedyLoper.draai({
        python: v.python,
        turtle: v.turtle,
        pressed: v.pressed,
        music: v.music,
        sleep: v.sleep,
        level,
        regels: v.regels,
        uitvoer: (s: string) => schrijf(s),
        wis: () => (tekstEl.innerHTML = ''),
        vraag: vraagKind,
        toets: wachtOpToets,
        speel,
        tekenveld: v.turtle ? tekenveld : null,
        breedte: Math.max(200, Math.floor(tekenveld.clientWidth || 400)),
        hoogte: 320,
      });
      if (r.gestopt) {
        schrijf(T('gestopt') + '\n', 'gestopt');
        uitkomst = { ok: false };
      } else if (!r.ok) {
        toonMelding(r.fout || null);
        uitkomst = { ok: false, fout: r.fout };
      } else {
        if (!tekstEl.childNodes.length && !v.turtle && !v.clear && !v.music) {
          toonMelding({ code: 'Empty output', regel: null, tekst: T('leeg') }, 'waarschuwing');
        }
        uitkomst = { ok: true };
      }
    }
  } finally {
    draaitZichtbaar = false;
    invoerForm.hidden = true;
    zetStatus();
  }
  return uitkomst;
}

knopUit.addEventListener('click', () => {
  voerUit().then((u) => opUitgevoerd.forEach((f) => f(u)));
});
knopStop.addEventListener('click', () => HedyLoper.stop());

/* ---------- Nakijken zonder het scherm te storen (verborgen iframe met een eigen Skulpt) ---------- */

const stilFrame = document.createElement('iframe');
stilFrame.src = 'stil.html?taal=' + TAAL; // naast de editor, ook onder /hedy/
stilFrame.title = T('nakijken');
stilFrame.setAttribute('aria-hidden', 'true');
stilFrame.tabIndex = -1;
stilFrame.className = 'stil';
document.body.appendChild(stilFrame);
const stilGereed = new Promise<any>((ok) => {
  const kijk = () => {
    const w = stilFrame.contentWindow as any;
    if (w && w.HedyStil) ok(w.HedyStil);
    else setTimeout(kijk, 50);
  };
  stilFrame.addEventListener('load', kijk);
});

export interface Controle {
  ok: boolean;
  fout?: Fout;
  waarschuwing?: Fout;
  commands: string[];
  uitvoer: string[];
  getekend: boolean;
  turtlePad?: number[][];
  vragen: string[];
}

let controleRij: Promise<unknown> = Promise.resolve();
function controleer(opties: { antwoorden?: string[]; maxMs?: number; code?: string; level?: number } = {}): Promise<Controle> {
  const taak = async (): Promise<Controle> => {
    await vertalerGereed;
    if (vertalerFout) return { ok: false, fout: { code: 'Laden', regel: null, tekst: T('nietGestartKort') }, commands: [], uitvoer: [], getekend: false, vragen: [] };
    const code = typeof opties.code === 'string' ? opties.code : view.state.doc.toString();
    const lvl = opties.level != null ? Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round(Number(opties.level)))) : level;
    const v = await vertaal(code, lvl);
    if (!v.ok || !v.python) return { ok: false, fout: v.fout, commands: v.commands || [], uitvoer: [], getekend: false, vragen: [] };
    const stil = await stilGereed;
    const antwoorden = Array.isArray(opties.antwoorden) ? opties.antwoorden.map((a) => String(a)) : [];
    const r = await stil.controleer(v, lvl, antwoorden, Number(opties.maxMs) || 3000);
    const uit: Controle = { ok: r.ok, commands: v.commands || [], uitvoer: r.uitvoer, getekend: r.getekend, vragen: r.vragen };
    if (r.fout) uit.fout = r.fout;
    if (v.waarschuwing) uit.waarschuwing = v.waarschuwing;
    if (v.turtle) uit.turtlePad = r.turtlePad;
    return uit;
  };
  const p = controleRij.then(taak, taak);
  controleRij = p.catch(() => null);
  return p;
}

zetStatus();

(window as any).HedyEditor = {
  zetCode,
  code: () => view.state.doc.toString(),
  level: () => level,
  voerUit,
  stop: () => HedyLoper.stop(),
  controleer,
  opGewijzigd: (f: (code: string) => void) => opGewijzigd.push(f),
  /** Een wachtende melding meteen sturen (Leerbrug `meldNu`). */
  meldNu: () => {
    if (gewijzigdTimer) meldGewijzigd();
  },
  opUitgevoerd: (f: (u: { ok: boolean; fout?: Fout }) => void) => opUitgevoerd.push(f),
  gereed: vertalerGereed.then(() => !vertalerFout),
  laadfout: () => vertalerFout,
  markeer,
  view,
};

/* Een eerste level uit het adres (?level=3), handig zonder app. */
const urlLevel = Number(new URLSearchParams(location.search).get('level'));
if (urlLevel >= MIN_LEVEL && urlLevel <= MAX_LEVEL) zetCode('', urlLevel);
