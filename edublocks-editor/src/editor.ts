// EduBlocks-editor: een Blockly-werkruimte met de blokken van EduBlocks (Python en HTML), zonder de rest van de
// EduBlocks-app (geen account, geen Firebase, geen trinket.io). Python draait in Skulpt, HTML in een afgesloten iframe.
// API op window.EduEditor, voor public/brug.js.
import pretty from 'pretty';
import { htmlGenerator } from '@/modes/html/generator';
import { EditorUtilities } from '@/utilities/editor-utilities';
import { MODI, werkbalk, type Modus } from './modi';
import { kleurVanOuder, naRegistreren, vertaalBlokken, vulMutaties } from './blokken';
import { FOUT, taal, t } from './talen';

declare const Blockly: any;
declare const Sk: any;

const $ = (id: string) => document.getElementById(id)!;

let modus: Modus = new URLSearchParams(location.search).get('modus') === 'html' ? 'html' : 'python';
let ws: any = null;
let stil = false; // geen 'gewijzigd' tijdens laden
let wijzigTimer: any = 0;
const gewijzigdLuisteraars: ((p: { modus: Modus; project: string; code: string }) => void)[] = [];
const uitgevoerdLuisteraars: ((u: { ok: boolean; fout?: Fout }) => void)[] = [];

type Fout = { tekst: string; regel: number | null; soort?: string };
let categorieen: string[] | null = null; // null = de hele werkbalk

/* ---------- werkruimte ---------- */

function maakWerkruimte(): void {
  if (ws) ws.dispose();
  MODI[modus].registreer();
  naRegistreren();
  // Ook in HTML: een " in een tekstvak mag het kenmerk niet breken.
  htmlGenerator.inline_string = (b: any) => ['"' + String(b.getFieldValue('value') ?? '').replace(/&(?![a-z#0-9]+;)/gi, '&amp;').replace(/"/g, '&quot;') + '"', 0];
  document.body.dataset.modus = modus;
  if (modus === 'python') void laadSkulpt().catch(() => {}); // alvast, zodat Voer uit meteen kan
  ws = Blockly.inject($('blokken'), {
    renderer: 'pxt',
    media: './blockly/media/',
    toolbox: werkbalk(modus, categorieen),
    zoom: { controls: true, wheel: true, pinch: true, startScale: 0.9, maxScale: 3, minScale: 0.3, scaleSpeed: 1.2 },
    scrollbars: true,
    trashcan: true,
    sounds: false,
  });
  EditorUtilities.blocklyInstance = ws;
  if (MODI[modus].startblok) ws.addChangeListener(Blockly.Events.disableOrphans);
  ws.addChangeListener((e: any) => {
    if (e.isUiEvent || stil) return;
    if (ws.isDragging && ws.isDragging()) return;
    toonCode();
    clearTimeout(wijzigTimer);
    wijzigTimer = setTimeout(meldGewijzigd, 800);
  });
}

function wisMelding(): void {
  clearTimeout(wijzigTimer);
  wijzigTimer = undefined;
}
function meldGewijzigd(): void {
  wisMelding();
  const p = project();
  for (const f of gewijzigdLuisteraars) f(p);
}

function leegProject(m: Modus): string {
  const s = MODI[m].startblok;
  return s ? `<xml><block type="${s}" id="${s}" x="25" y="25" deletable="false" movable="false"></block></xml>` : '<xml></xml>';
}

function laadXml(xml: string): void {
  stil = true;
  try {
    ws.clear();
    let tekst = xml && xml.trim() ? xml : leegProject(modus);
    const s = MODI[modus].startblok;
    // Zoals EduBlocks: in Python hoort er altijd een startblok te zijn; losse blokken komen eronder.
    if (s && !tekst.includes(`type="${s}"`)) {
      const i = tekst.search('<block');
      const start = `<block type="${s}" id="${s}" x="25" y="25" deletable="false" movable="false">`;
      tekst = i > 0 ? `${tekst.slice(0, i)}${start}<next>${tekst.slice(i, -'</xml>'.length)}</next></block></xml>` : leegProject(modus);
    }
    const dom = Blockly.Xml.textToDom(tekst);
    vulMutaties(dom);
    Blockly.Xml.domToWorkspace(dom, ws);
    kleurVanOuder(ws);
  } finally {
    // Blockly vuurt gebeurtenissen asynchroon af; pas daarna weer luisteren.
    setTimeout(() => {
      stil = false;
    }, 0);
  }
  toonCode();
}

/* ---------- code ---------- */

function code(): string {
  if (!ws) return '';
  if (modus === 'html') return pretty(htmlGenerator.workspaceToCode(ws), { ocd: true });
  return Blockly.Python.workspaceToCode(ws);
}

function project(): { modus: Modus; project: string; code: string } {
  return { modus, project: Blockly.Xml.domToText(Blockly.Xml.workspaceToDom(ws)), code: code() };
}

function blokken(): string[] {
  return ws.getAllBlocks(true).filter((b: any) => !b.isShadow() && b.isEnabled()).map((b: any) => b.type);
}

function toonCode(): void {
  const c = code();
  $('code').textContent = c;
  if (modus === 'html') ($('voorbeeld') as HTMLIFrameElement).srcdoc = c;
}

/* ---------- HTML: tekstversie en samenvatting, zonder de pagina te tonen ---------- */

const BLOK = /^(P|DIV|H[1-6]|LI|UL|OL|TR|TABLE|SECTION|ARTICLE|HEADER|FOOTER|NAV|MAIN|FORM|BR|HR|TITLE|BLOCKQUOTE|PRE|FIGURE|FIGCAPTION|LABEL)$/;
function htmlSamenvatting(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html'); // inert: geen scripts, geen afbeeldingen
  const elementen: { tag: string; tekst: string; attr?: Record<string, string> }[] = [];
  for (const el of Array.from(doc.querySelectorAll('*')).slice(0, 300)) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'html' || tag === 'head' || tag === 'body') continue;
    const attr: Record<string, string> = {};
    for (const a of Array.from(el.attributes)) attr[a.name] = a.value.slice(0, 200);
    const e: any = { tag, tekst: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 200) };
    if (Object.keys(attr).length) e.attr = attr;
    elementen.push(e);
  }
  let tekst = '';
  const loop = (n: Node) => {
    if (n.nodeType === 3) tekst += (n.textContent || '').replace(/\s+/g, ' ');
    else if (n.nodeType === 1) {
      const t = (n as Element).tagName;
      if (t === 'SCRIPT' || t === 'STYLE' || t === 'HEAD') return;
      if (BLOK.test(t)) tekst += '\n';
      n.childNodes.forEach(loop);
      if (BLOK.test(t)) tekst += '\n';
    }
  };
  loop(doc.body);
  const regels = tekst.split('\n').map((r) => r.trim()).filter(Boolean);
  return { titel: doc.title || '', tekst: regels, elementen };
}

/* ---------- Python in Skulpt ---------- */

let draait = false;
let stopVraag = false;
let invoerWacht: ((s: string) => void) | null = null;

function leesBestand(x: string): string {
  if (Sk.builtinFiles === undefined || Sk.builtinFiles.files[x] === undefined) throw new Error(t('bestandNiet', { naam: x }));
  return Sk.builtinFiles.files[x];
}

/* Skulpt pas laden als het nodig is: in de HTML-modus nooit. */
let skulpt: Promise<void> | null = null;
function script(src: string): Promise<void> {
  return new Promise((ok, mis) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => ok();
    s.onerror = () => mis(new Error(t('pythonLaadtNiet')));
    document.head.appendChild(s);
  });
}
function laadSkulpt(): Promise<void> {
  if (typeof Sk !== 'undefined' && Sk.builtinFiles) return Promise.resolve();
  skulpt ||= script('./skulpt/skulpt.min.js').then(() => script('./skulpt/skulpt-stdlib.js'));
  skulpt.catch(() => {
    skulpt = null;
  });
  return skulpt;
}

/* Een uitleg in de taal van het kind vóór de fout van Python (zoals in de Hedy- en Trinket-editor), uit src/talen/
   (vak `fout`). De Engelse melding blijft erachter staan: die vind je terug als je zoekt. */
// Eigen meldingen om een run af te breken: nooit zichtbaar (foutUit maakt er Gestopt of TimeoutError van).
const GESTOPT = 'Gestopt';
const TE_LANG = 'TimeLimit: het programma duurde te lang';
function uitleg(soort: string, m: string): string {
  if (soort === 'NameError') {
    const n = /name '(.+?)' is not defined/.exec(m);
    return n ? FOUT.NameError.replace('{naam}', n[1]) : FOUT.NameErrorZonderNaam;
  }
  return FOUT[soort] ?? FOUT.Onbekend;
}
function foutBericht(err: any): string {
  try {
    const a = err.args && err.args.v;
    if (a && a.length) return String(a[0].v ?? Sk.misceval.objectRepr(a[0]).v ?? '');
  } catch { /* niets */ }
  return '';
}
function foutUit(err: any): Fout {
  let regel: number | null = null;
  try {
    if (err.traceback && err.traceback.length) regel = err.traceback[0].lineno ?? null;
  } catch { /* niets */ }
  let soort: string = (err && err.tp$name) || '';
  const bericht = soort ? foutBericht(err) : String((err && err.message) || err);
  if (!soort) soort = bericht === GESTOPT ? 'Gestopt' : bericht === TE_LANG ? 'TimeoutError' : 'Error';
  if (/run time limit|TimeLimit/i.test(bericht)) soort = 'TimeoutError';
  const kind = uitleg(soort, bericht);
  const engels = soort === 'Gestopt' || soort === 'TimeoutError' || soort === 'Error' ? '' : ` (${soort}${bericht ? ': ' + bericht : ''})`;
  return { tekst: kind + engels, regel, soort };
}

async function draaiPython(opties: { zichtbaar: boolean; antwoorden?: string[]; maxMs?: number }): Promise<{ ok: boolean; uitvoer: string[]; vragen: string[]; fout?: Fout }> {
  if (draait) {
    stopVraag = true;
    await new Promise((r) => setTimeout(r, 50));
  }
  draait = true;
  stopVraag = false;
  try {
    await laadSkulpt();
  } catch (e: any) {
    draait = false;
    return { ok: false, uitvoer: [], vragen: [], fout: { tekst: e.message, regel: null, soort: 'Error' } };
  }
  let uit = '';
  const vragen: string[] = [];
  const antwoorden = (opties.antwoorden || []).slice();
  const maxMs = Math.min(20000, Math.max(200, opties.maxMs ?? 3000));
  const begin = Date.now();
  const scherm = $('uitvoer');
  if (opties.zichtbaar) {
    scherm.textContent = '';
    $('schildpad').innerHTML = '';
  }
  Sk.configure({
    __future__: Sk.python3,
    read: leesBestand,
    yieldLimit: 100,
    output: (t: string) => {
      uit += t;
      if (opties.zichtbaar) scherm.textContent += t;
    },
    inputfunTakesPrompt: true,
    inputfun: (vraag: string) => {
      vragen.push(String(vraag ?? ''));
      if (!opties.zichtbaar) return antwoorden.length ? antwoorden.shift() : '';
      return new Promise<string>((ok) => {
        scherm.textContent += vraag ?? '';
        $('invoer').hidden = false;
        ($('invoerveld') as HTMLInputElement).value = '';
        ($('invoerveld') as HTMLInputElement).focus();
        invoerWacht = (s) => {
          $('invoer').hidden = true;
          scherm.textContent += s + '\n';
          ok(s);
        };
      });
    },
  });
  // Zichtbaar: de schildpad tekent in #schildpad. Nakijken: in een los, onzichtbaar element.
  const doel = opties.zichtbaar ? $('schildpad') : document.createElement('div');
  (Sk.TurtleGraphics ||= {}).target = doel;
  Sk.TurtleGraphics.width = 400;
  Sk.TurtleGraphics.height = 300;
  if (Sk.TurtleGraphics.reset) Sk.TurtleGraphics.reset();
  const c = code();
  try {
    await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody('<stdin>', false, c, true), {
      '*': () => {
        if (stopVraag) throw new Error(GESTOPT);
        if (!opties.zichtbaar && Date.now() - begin > maxMs) throw new Error(TE_LANG);
      },
    });
    return { ok: true, uitvoer: regels(uit), vragen };
  } catch (err: any) {
    const fout = foutUit(err);
    if (opties.zichtbaar) scherm.textContent += (uit && !uit.endsWith('\n') ? '\n' : '') + (fout.regel ? t('regel', { n: fout.regel }) : '') + fout.tekst + '\n';
    return { ok: false, uitvoer: regels(uit), vragen, fout };
  } finally {
    draait = false;
    $('invoer').hidden = true;
    invoerWacht = null;
  }
}
function regels(s: string): string[] {
  const r = s.split('\n');
  if (r.length && r[r.length - 1] === '') r.pop();
  return r;
}

/* ---------- knoppen ---------- */

async function voerUit(): Promise<{ ok: boolean; fout?: Fout }> {
  if (modus === 'html') {
    toonCode();
    toonTab('voorbeeld');
    return { ok: true };
  }
  toonTab('uitvoer');
  document.body.classList.add('draait');
  const r = await draaiPython({ zichtbaar: true });
  document.body.classList.remove('draait');
  const u: { ok: boolean; fout?: Fout } = { ok: r.ok };
  if (r.fout) u.fout = r.fout;
  return u;
}

function toonTab(naam: string): void {
  for (const k of Array.from(document.querySelectorAll<HTMLElement>('[data-tab]'))) k.setAttribute('aria-selected', String(k.dataset.tab === naam));
  for (const p of Array.from(document.querySelectorAll<HTMLElement>('[data-paneel]'))) p.hidden = p.dataset.paneel !== naam;
}

$('voeruit').addEventListener('click', async () => {
  const u = await voerUit();
  for (const f of uitgevoerdLuisteraars) f(u);
});
$('stop').addEventListener('click', () => {
  stopVraag = true;
});
for (const k of Array.from(document.querySelectorAll<HTMLElement>('[data-tab]'))) k.addEventListener('click', () => toonTab(k.dataset.tab!));
$('invoer').addEventListener('submit', (e) => {
  e.preventDefault();
  if (invoerWacht) invoerWacht(($('invoerveld') as HTMLInputElement).value);
});

/* ---------- vensters ---------- */

// Blockly vraagt een naam (nieuwe variabele) met window.prompt. In het iframe van de app mag dat niet (geen
// allow-modals) en het ziet er ook niet uit: een eigen venster in de pagina.
function venster(tekst: string, veld: string | null, annuleer: boolean): Promise<string | null> {
  return new Promise((ok) => {
    const d = $('venster');
    const invoer = $('venster-veld') as HTMLInputElement;
    $('venster-tekst').textContent = tekst;
    invoer.hidden = veld === null;
    invoer.value = veld ?? '';
    $('venster-nee').hidden = !annuleer;
    d.hidden = false;
    (veld === null ? $('venster-ja') : invoer).focus();
    const sluit = (w: string | null) => {
      d.hidden = true;
      ($('venster-vorm') as HTMLFormElement).onsubmit = null;
      $('venster-nee').onclick = null;
      ok(w);
    };
    ($('venster-vorm') as HTMLFormElement).onsubmit = (e) => {
      e.preventDefault();
      sluit(veld === null ? '' : invoer.value);
    };
    $('venster-nee').onclick = () => sluit(null);
  });
}
function vensters(): void {
  Blockly.prompt = (tekst: string, standaard: string, klaar: (w: string | null) => void) => void venster(tekst, standaard ?? '', true).then(klaar);
  Blockly.alert = (tekst: string, klaar?: () => void) => void venster(tekst, null, false).then(() => klaar && klaar());
  Blockly.confirm = (tekst: string, klaar: (ja: boolean) => void) => void venster(tekst, null, true).then((w) => klaar(w !== null));
}

/* ---------- taal van de schil ---------- */

// index.html staat in het Nederlands; hier komt de gekozen taal erin (data-t = tekst, data-t-title = title,
// data-t-aria = aria-label). laad.js heeft <html lang> al gezet en verbergt de kop tot dit klaar is.
function vertaalSchil(): void {
  document.documentElement.lang = taal;
  document.title = t('titel');
  $('uitvoer').dataset.hier = t('hierKomt');
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t]'))) el.textContent = t(el.dataset.t!);
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t-title]'))) el.title = t(el.dataset.tTitle!);
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-t-aria]'))) el.setAttribute('aria-label', t(el.dataset.tAria!));
  document.documentElement.classList.remove('vertaalt');
}

/* ---------- start ---------- */

// pxt-blockly van EduBlocks toont tooltips als Markdown via een globale `marked`; wij tonen ze als platte tekst.
(window as any).marked ||= { parse: (s: string) => String(s).replace(/[&<>"]/g, (t) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[t]!) };

vertaalBlokken();
vertaalSchil();
vensters();
// Lange tekst in een blok (een plaatje als data:) wordt afgekort met …; bij het bewerken staat hij er helemaal.
Blockly.Field.prototype.maxDisplayLength = 40;
maakWerkruimte();
laadXml('');
toonTab(modus === 'html' ? 'voorbeeld' : 'uitvoer');
window.addEventListener('resize', () => Blockly.svgResize(ws));

(window as any).EduEditor = {
  modus: () => modus,
  /** De taal van de editor (uit `?taal=`): nl, en, de, fr of es. */
  taal: () => taal,
  /** Een zin van de schil in die taal (voor brug.js). */
  tekst: (sleutel: string) => t(sleutel),
  /** De categorieën van de werkbalk die nu te zien zijn: {id (Engels, taalloos), naam (in de taal van de editor)}. */
  categorieen: () => {
    const zicht = werkbalk(modus, categorieen);
    return MODI[modus].categorieen.filter((c) => zicht.includes(c.xml)).map((c) => ({ id: c.id, naam: c.naam }));
  },
  /** `kies`: alleen deze categorieën in de werkbalk (Engelse id, of naam; zie modi.ts); leeg of weg = alle. */
  laad(m: Modus | undefined, xml: string, kies?: string[] | null) {
    wisMelding(); // een melding die nog wacht, hoort bij het vorige project
    const nieuw: Modus = m === 'html' || m === 'python' ? m : modus;
    const oudeBalk = werkbalk(modus, categorieen);
    categorieen = kies && kies.length ? kies.slice() : null;
    if (nieuw !== modus) {
      modus = nieuw;
      maakWerkruimte();
    } else {
      const balk = werkbalk(modus, categorieen);
      if (balk !== oudeBalk) ws.updateToolbox(balk);
    }
    stopVraag = true;
    $('uitvoer').textContent = '';
    $('schildpad').innerHTML = '';
    laadXml(xml);
    toonTab(modus === 'html' ? 'voorbeeld' : 'uitvoer');
  },
  project,
  async controleer(o: { antwoorden?: string[]; maxMs?: number }) {
    const c = code();
    const b = blokken();
    if (modus === 'html') {
      const s = htmlSamenvatting(c);
      return { modus, code: c, blokken: b, uitvoer: s.tekst, html: c, titel: s.titel, elementen: s.elementen };
    }
    const r = await draaiPython({ zichtbaar: false, antwoorden: o.antwoorden, maxMs: o.maxMs });
    const a: any = { modus, code: c, blokken: b, uitvoer: r.uitvoer, vragen: r.vragen, ok: r.ok };
    if (r.fout) a.fout = r.fout;
    return a;
  },
  voerUit,
  /** Leerbrug `markeer`: het eerste blok van dit type (of met dit id) licht op en komt in beeld; null = niets. */
  markeer(blok: string | null): boolean {
    ws.highlightBlock(null);
    if (!blok) return false;
    const b = ws.getBlockById(blok) ?? ws.getAllBlocks(true).find((x: any) => !x.isShadow() && x.type === blok);
    if (!b) return false;
    ws.highlightBlock(b.id);
    b.select?.();
    ws.centerOnBlock?.(b.id);
    return true;
  },
  stop: () => {
    stopVraag = true;
  },
  opGewijzigd: (f: any) => gewijzigdLuisteraars.push(f),
  /** Een wachtende melding meteen sturen (Leerbrug `meldNu`). */
  meldNu: () => {
    if (wijzigTimer) meldGewijzigd();
  },
  opUitgevoerd: (f: any) => uitgevoerdLuisteraars.push(f),
};
