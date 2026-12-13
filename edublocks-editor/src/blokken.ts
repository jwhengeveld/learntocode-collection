// De vertaling van de EduBlocks-blokken (tooltips, het startblok, het schuiflabel) in de gekozen taal, zonder de
// blokbestanden in bron/edublocks aan te raken (die komen ongewijzigd uit EduBlocks, scripts/haal-edublocks.sh). Wat de
// blokken tonen is code (print(, <p>, color:) en blijft code. De teksten zelf staan per taal in src/talen/.
// Daarnaast: kleine reparaties aan EduBlocks-blokken die hier thuishoren omdat ze ook in de schil zitten.
import { LABELS, PER_BLOK, TOOLTIPS, VELDEN } from './talen';

declare const Blockly: any;

/* Geen vertaling maar een reparatie: EduBlocks toont text-color, maar maakt color (wat klopt). */
const REPARATIE: Record<string, string> = { 'text-color: ': 'color: ' };

/** Tekst in Python: tussen dubbele aanhalingstekens, met \ " en regeleinden ontsnapt. */
export function pyTekst(s: unknown): string {
  return '"' + String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n').replace(/\r/g, '\\r') + '"';
}

let gedaan = false;
/** Eén keer, na het laden van Blockly: tooltips en veldteksten vertalen. */
export function vertaalBlokken(): void {
  if (gedaan) return;
  gedaan = true;
  const tip = Blockly.Block.prototype.setTooltip;
  Blockly.Block.prototype.setTooltip = function (t: any) {
    return tip.call(this, typeof t === 'string' && TOOLTIPS[t] !== undefined ? TOOLTIPS[t] : t);
  };
  const veld = Blockly.Input.prototype.appendField;
  Blockly.Input.prototype.appendField = function (f: any, naam?: string) {
    const w = typeof f === 'string' ? (VELDEN[f] ?? REPARATIE[f] ?? f) : f;
    return veld.call(this, w, naam);
  };
}

/** Na het registreren van de blokken van een modus: per bloktype de tooltip, het schuiflabel, de reparaties. */
export function naRegistreren(): void {
  for (const type of Object.keys(Blockly.Blocks)) {
    const def = Blockly.Blocks[type];
    if (!def || typeof def.init !== 'function' || def.init.__vertaald) continue;
    const init = def.init;
    def.init = function (this: any, ...a: any[]) {
      init.apply(this, a);
      if (PER_BLOK[type]) this.setTooltip(PER_BLOK[type]);
      for (const inp of this.inputList || [])
        for (const f of inp.fieldRow || []) if (f && typeof f.labelText_ === 'string' && LABELS[f.labelText_]) f.labelText_ = LABELS[f.labelText_];
    };
    def.init.__vertaald = true;
  }
  repareerMutaties('parameters', '#F89621');
  repareerMutaties('attributes_join', '#00CA4D');
  if (Blockly.Python) {
    // Tekst ontsnappen: een " in een tekstblok gaf ongeldige Python.
    Blockly.Python.inline_string = (b: any) => [pyTekst(b.getFieldValue('value')), 0];
    if (Blockly.Python.stringinline) Blockly.Python.stringinline = (b: any) => [pyTekst(b.getFieldValue('text')), 0];
    Blockly.Python.events_start_here = () => VELDEN['# Start code here'] + '\n';
  }
}

/*
 * `parameters` en `attributes_join` lezen hun kleur, grens en soort uit de mutatie. Zonder `color` gooide
 * setColour(null) een fout en laadde het hele project niet. Nu: zonder kleur tijdelijk een standaardkleur en na het
 * laden die van het blok erboven (kleurVanOuder); zonder grens zoveel als er staan; zonder soort tekst.
 */
function repareerMutaties(type: string, standaard: string): void {
  const def = Blockly.Blocks[type];
  if (!def || def.domToMutation.__gerepareerd) return;
  const orig = def.domToMutation;
  def.domToMutation = function (this: any, xml: Element) {
    const m = xml.cloneNode(true) as Element;
    const items = parseInt(m.getAttribute('items') || '', 10);
    // Zonder `items`: zoveel als er in de XML staan (de mutatie staat in hetzelfde blok als de value-elementen).
    if (!(items >= 0)) {
      const ouder = xml.parentNode as Element | null;
      const n = ouder ? Array.from(ouder.children).filter((c) => c.tagName.toLowerCase() === 'value' && /^input_\d+$/.test(c.getAttribute('name') || '')).length : 0;
      m.setAttribute('items', String(Math.max(n, 1)));
    }
    if (!m.getAttribute('color')) {
      m.setAttribute('color', standaard);
      this.kleurVanOuder_ = true;
    }
    if (!(parseInt(m.getAttribute('limit') || '', 10) > 0)) m.setAttribute('limit', String(Math.max(parseInt(m.getAttribute('items')!, 10) || 1, 1)));
    if (type === 'parameters' && (!m.getAttribute('inputType') || m.getAttribute('inputType') === 'null' || m.getAttribute('inputType') === 'undefined'))
      m.setAttribute('inputType', 'string');
    return orig.call(this, m);
  };
  def.domToMutation.__gerepareerd = true;
}

/** Vóór het laden: `parameters` of `attributes_join` zonder <mutation> krijgt een lege, zodat de reparatie hierboven loopt. */
export function vulMutaties(dom: Element): void {
  for (const el of Array.from(dom.querySelectorAll('block, shadow'))) {
    const t = el.getAttribute('type');
    if (t !== 'parameters' && t !== 'attributes_join') continue;
    if (Array.from(el.children).some((c) => c.tagName.toLowerCase() === 'mutation')) continue;
    el.insertBefore(el.ownerDocument.createElementNS(el.namespaceURI, 'mutation'), el.firstChild);
  }
}

/** Na het laden: blokken zonder eigen kleur krijgen die van het blok waar ze in zitten. */
export function kleurVanOuder(ws: any): void {
  for (const b of ws.getAllBlocks(false)) {
    if (!b.kleurVanOuder_) continue;
    const o = b.getParent();
    if (o && o.getColour) {
      b.color_ = o.getColour();
      b.setColour(b.color_);
    }
    b.kleurVanOuder_ = false;
  }
}
