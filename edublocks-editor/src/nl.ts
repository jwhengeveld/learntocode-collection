// De teksten van EduBlocks in het Nederlands, zonder de blokbestanden in bron/edublocks aan te raken (die komen ongewijzigd
// uit EduBlocks, scripts/haal-edublocks.sh). Wat de blokken tonen is code (print(, <p>, color:) en blijft code; vertaald
// worden de uitleg bij een blok (tooltip), de opmerking in het startblok en het label van de schuif.
// Daarnaast: kleine reparaties aan EduBlocks-blokken die hier thuishoren omdat ze ook in de schil zitten.

declare const Blockly: any;

/* De tooltips van EduBlocks, per Engelse tekst. */
const TOOLTIPS: Record<string, string> = {
  'Add a box shadow': 'Een schaduw rond het element',
  'Add a line break': 'Een nieuwe regel',
  'Add a link to an element': 'Een link: tik erop en je gaat naar een andere pagina',
  'Add a link to an external stylesheet': 'Een link naar een apart stijlbestand',
  'Add a separator': 'Een streep tussen twee delen',
  'Add a stylesheet': 'Een apart stijlbestand',
  'Add a text shadow': 'Een schaduw achter de tekst',
  'Add an external script': 'Een apart script',
  'Add text content': 'Gewone tekst',
  'Add title to HTML page': 'De titel van je pagina: die staat op het tabblad',
  'Align Text': 'Tekst links, rechts of in het midden',
  'Apply margin': 'Ruimte rond het element',
  'Apply margin to specified direction': 'Ruimte aan één kant van het element',
  'Apply padding': 'Ruimte binnen de rand van het element',
  'Apply padding to specified direction': 'Ruimte binnen de rand, aan één kant',
  'Begin/End Shape Fill': 'Begin of stop met inkleuren',
  'Change the background': 'Verander de achtergrond',
  'Change the colour': 'Verander de kleur',
  'Change the colourmode': 'Hoe je kleuren opschrijft: als 1.0 of als 255',
  'Change the fill colour': 'Verander de kleur om in te kleuren',
  'Change the text decoration': 'Een lijn onder, boven of door de tekst',
  'Change the width': 'Verander hoe dik de lijn is',
  'Color Picker': 'Kies een kleur',
  'Configure element display behavior': 'Hoe het element op de pagina staat',
  'Configure the overflow of an element': 'Wat er gebeurt als iets niet in het element past',
  'Control the border radius of an element': 'Ronde hoeken',
  "Control the bounding box of an element's background.": 'Tot waar de achtergrond loopt',
  'Control the cursor style when hovering over an element.': 'Hoe de muis eruitziet boven het element',
  "Control the position of an element's background image": 'Waar het achtergrondplaatje staat',
  "Control the repetition of an element's background image": 'Of het achtergrondplaatje herhaald wordt',
  "Control the size of an element's background image": 'Hoe groot het achtergrondplaatje is',
  'Create a button element': 'Een knop',
  'Create a div': 'Een vak om andere blokken in te zetten',
  'Create a footer': 'De voet van je pagina',
  'Create a form': 'Een formulier',
  'Create a header': 'De kop van je pagina',
  'Create a label element': 'Een naam bij een invulveld',
  'Create a list item': 'Een punt in een lijst',
  'Create a section': 'Een deel van je pagina',
  'Create a select box': 'Een keuzelijst',
  'Create a table': 'Een tabel',
  'Create a table data cell': 'Een vakje in een tabel',
  'Create a table header': 'Een kopvakje in een tabel',
  'Create a table row': 'Een rij in een tabel',
  'Create an article': 'Een stuk met een eigen onderwerp',
  'Create an input element': 'Een invulveld',
  'Create an ordered list': 'Een lijst met nummers',
  'Create an unordered list': 'Een lijst met bolletjes',
  'Display an image': 'Een plaatje',
  'Element ID': 'De naam (id) van het element',
  'Embed a video': 'Een filmpje',
  'Embed a webpage or video': 'Een andere pagina in je pagina',
  'Embed an audio file': 'Een geluid',
  'Float element to specified direction': 'Zet het element links of rechts, met tekst eromheen',
  'Heading Size Slider': 'Hoe groot de kop is: 1 is het grootst',
  'Imports the random library.': 'Haal de functies voor toeval erbij',
  'Initialize the Turtle screen': 'Maak een tekenvel',
  'Initialize the pen': 'Maak een pen',
  'Initialize the turtle': 'Maak een schildpad die tekent',
  'Link labels and inputs together': 'Koppel een naam aan een invulveld',
  'List of input types': 'Wat je in het invulveld typt',
  'Make the turtle move': 'Laat de schildpad lopen of draaien',
  'Media Controls': 'Knoppen bij een filmpje of geluid',
  Paragraph: 'Een alinea tekst',
  'Pass to the next command': 'Doe niets en ga door',
  'Pen up and down': 'Pen omhoog (niet tekenen) of omlaag (wel tekenen)',
  'Pseudo element': 'Stijl voor een soort element',
  'Run function on click': 'Doe iets als je erop klikt',
  'Select option': 'Een keuze in een keuzelijst',
  'Set Placeholder': 'Grijze voorbeeldtekst in een invulveld',
  'Set RGBA color value': 'Een kleur uit rood, groen, blauw en doorzichtigheid',
  'Set Src of a media element': 'Waar het plaatje, filmpje of geluid staat',
  'Set Type': 'Het soort',
  'Set Value': 'De waarde',
  'Set border for element': 'Een rand',
  'Set element height': 'Hoe hoog het element is',
  'Set element width': 'Hoe breed het element is',
  'Set font size': 'Hoe groot de letters zijn',
  'Set font-size to a value': 'Hoe groot de letters zijn, in een maat',
  'Set href of a element': 'Waar de link naartoe gaat',
  'Set screen size and starting position': 'Hoe groot het tekenvel is en waar het begint',
  'Set text color': 'De kleur van de letters',
  'Set text font family': 'Het lettertype',
  'Set the background color': 'De kleur van de achtergrond',
  'Set the background image to a specified URL': 'Een plaatje als achtergrond',
  Span: 'Een stukje tekst in een regel',
  'Specify the relationship between this document and another': 'Wat het andere bestand voor je pagina is',
  'String input for inline input': 'Tekst',
  'Style block': 'Hierin zet je de stijl van je pagina',
  'Text heading': 'Een kop',
  'Text input for inline input': 'Tekst of een getal',
  'Transform text': 'Hoofdletters of kleine letters',
  'Type any python code into this block': 'Typ hier zelf Python',
  'Use this to print a string to the output box.': 'Laat tekst zien bij Uitvoer',
  'Use this to print a variable, a number, or even a string if you put in the quotes yourself.':
    'Laat een variabele of een getal zien bij Uitvoer',
  'Wrapper for HTML page': 'Je hele pagina',
  'Wrapper for the page body': 'Wat je op de pagina ziet',
  'Wrapper for the page head': 'Wat je niet ziet: de titel en de stijl',
  'call a define function': 'Voer een functie uit',
};

/* Waar EduBlocks een verkeerde of geen tooltip geeft: per bloktype. */
const PER_BLOK: Record<string, string> = {
  class_attribute: 'De klasse van het element: een naam voor de stijl',
  style: 'Stijl voor alleen dit element',
  height_attribute: 'Hoe hoog het element is',
  width_attribute: 'Hoe breed het element is',
  attributes_join: 'Kenmerken van het element',
  events_start_here: 'Hier begint je programma',
  print: 'Laat iets zien bij Uitvoer',
  input: 'Stel een vraag; het antwoord komt terug',
  time_sleep: 'Wacht een aantal seconden',
  convert_to_string: 'Maak er tekst van',
  convert_to_integer: 'Maak er een heel getal van',
  convert_to_float: 'Maak er een kommagetal van',
  variable_set: 'Geef een variabele een waarde',
  variable_get: 'De waarde van een variabele',
  arithmetic: 'Reken: plus, min, keer, delen',
  round: 'Rond af',
  if: 'Als dit waar is, doe dan wat erin staat',
  elif: 'Anders, als dit waar is',
  else: 'Anders',
  compare: 'Vergelijk twee waarden',
  and_or: 'Allebei waar (and) of één van beide (or)',
  not: 'Het omgekeerde',
  while: 'Herhaal zolang dit waar is',
  for_range: 'Herhaal een aantal keer',
  for: 'Herhaal voor alles in een lijst',
  break: 'Stop met herhalen',
  list: 'Een lijst',
  turtle_direction: 'Laat de schildpad lopen of draaien',
  turtle_circle: 'Teken een cirkel',
  turtle_speed: 'Hoe snel de schildpad loopt',
  turtle_goto: 'Spring naar een plek',
  turtle_shape: 'Hoe de schildpad eruitziet',
  random_randint: 'Een willekeurig heel getal',
  random_choice: 'Kies iets willekeurigs uit een lijst',
};

/* Tekst in een blok die geen code is. */
const VELDEN: Record<string, string> = {
  '# Start code here': '# Begin hier',
  '# your own code': '# je eigen code',
  'text-color: ': 'color: ', // EduBlocks toont text-color, maar maakt color (wat klopt)
};

const LABELS: Record<string, string> = { 'Heading Size': 'Grootte van de kop' };

/** Tekst in Python: tussen dubbele aanhalingstekens, met \ " en regeleinden ontsnapt. */
export function pyTekst(s: unknown): string {
  return '"' + String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n').replace(/\r/g, '\\r') + '"';
}

let gedaan = false;
/** Eén keer, na het laden van Blockly: tooltips en veldteksten vertalen. */
export function nederlands(): void {
  if (gedaan) return;
  gedaan = true;
  const tip = Blockly.Block.prototype.setTooltip;
  Blockly.Block.prototype.setTooltip = function (t: any) {
    return tip.call(this, typeof t === 'string' && t in TOOLTIPS ? TOOLTIPS[t] : t);
  };
  const veld = Blockly.Input.prototype.appendField;
  Blockly.Input.prototype.appendField = function (f: any, naam?: string) {
    return veld.call(this, typeof f === 'string' && f in VELDEN ? VELDEN[f] : f, naam);
  };
}

/** Na het registreren van de blokken van een modus: per bloktype de tooltip, het schuiflabel, de reparaties. */
export function naRegistreren(): void {
  for (const type of Object.keys(Blockly.Blocks)) {
    const def = Blockly.Blocks[type];
    if (!def || typeof def.init !== 'function' || def.init.__nl) continue;
    const init = def.init;
    def.init = function (this: any, ...a: any[]) {
      init.apply(this, a);
      if (PER_BLOK[type]) this.setTooltip(PER_BLOK[type]);
      for (const inp of this.inputList || [])
        for (const f of inp.fieldRow || []) if (f && typeof f.labelText_ === 'string' && LABELS[f.labelText_]) f.labelText_ = LABELS[f.labelText_];
    };
    def.init.__nl = true;
  }
  repareerMutaties('parameters', '#F89621');
  repareerMutaties('attributes_join', '#00CA4D');
  if (Blockly.Python) {
    // Tekst ontsnappen: een " in een tekstblok gaf ongeldige Python.
    Blockly.Python.inline_string = (b: any) => [pyTekst(b.getFieldValue('value')), 0];
    if (Blockly.Python.stringinline) Blockly.Python.stringinline = (b: any) => [pyTekst(b.getFieldValue('text')), 0];
    Blockly.Python.events_start_here = () => '# Begin hier\n';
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
