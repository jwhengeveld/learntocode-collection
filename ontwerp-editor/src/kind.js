/*
 * 3D-ontwerpen: de kinderlaag over DabbleCAD (Apache-2.0). Gewoon script, geladen vóór de app.
 *
 * - Zet de instellingen van DabbleCAD voor een kind (licht, geen welkomstvenster, automatisch bewaren).
 * - Alle vormen van DabbleCAD in Nederlandse categorieën (Basisvormen eerst); een les kan ze beperken, ook tot vormen
 *   buiten de basis. Geen tekenvensters (krabbel, schets, reliëf uit een foto): die zijn er niet in kindertaal.
 * - Een vaste bouwplaat per 3D-printer (PRINTERS): de leerkracht kiest die in de app (Leerbrug `instellingen`), los
 *   met ?printer=<id>. Het werkvlak krijgt de maat van de plaat, de controle kijkt of het erop past.
 * - Een rustig rechtermuismenu met alleen wat een kind gebruikt.
 * - Twee standen (8-12-2026): Basis (groep 5 en verder) en Gevorderd (groep 8, klas 1 en 2): dan ook schetsen
 *   (een eigen vorm tekenen en omhoog trekken of rond draaien), patronen, alleen de overlap, randen afronden, plek en
 *   maat exact, buigen, draaien en smaller maken. Een les of de leerkracht zet de stand (`instellingen.modus`); los
 *   kiest het kind zelf in het menu Bestand.
 * - Menu Bestand: nieuw ontwerp, een ontwerp openen of bewaren als bestand (.dabble), een 3D-model toevoegen
 *   (STL, 3MF, OBJ).
 * - Los geopend staat de paarse balk van Digitaal met het merk van de site erboven (merkbalk.js, `data-merkbalk="boven"`).
 * - Verbergt wat een kind niet nodig heeft (laser, CNC, versies, zoeken, instellingen, de meeste gereedschappen).
 * - Eén hoofdknop "Naar de printer": eerst een controle in kindertaal, dan een 3MF- of STL-bestand.
 * - Kleuren (13-12-2026): een kind kiest per vorm een kleur uit de filamenten van de klas (`instellingen.filamenten`,
 *   standaard wit, zwart, rood, blauw; hooguit 16). Een nieuwe vorm krijgt de dichtstbijzijnde klaskleur, Samenvoegen
 *   houdt per deel de kleur, een gat heeft geen kleur. Het 3MF-printbestand (maak3MF) heeft per onderdeel zijn filament,
 *   zo dat Bambu Studio, OrcaSlicer en de slicer van de site het lezen.
 * - window.OntwerpKind.api voor brug.js: laden, project, beperken en nakijken.
 */
(function () {
  'use strict';

  /*
   * De taal (9-12-2026): `?taal=` (de app geeft hem mee), anders de site waar de bezoeker vandaan komt (`?van=` of de
   * herkomst, zoals merkbalk.js), anders Nederlands. Alleen 'nl' heeft eigen teksten; elke andere taal krijgt Engels
   * (DabbleCAD is van zichzelf Engels).
   */
  var TAAL = (function () {
    var SITE_TAAL = { 'oefenen.app': 'nl', 'learnbits.app': 'en', 'xn--ben-goa.app': 'de', 'ueben.app': 'de', 'entrainer.app': 'fr', 'repasar.app': 'es' };
    var vanHost = function (h) {
      h = String(h || '').toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0].replace(/\.localhost$/, '');
      for (var d in SITE_TAAL) if (h === d || h.slice(-(d.length + 1)) === '.' + d) return SITE_TAAL[d];
      return null;
    };
    try {
      var q = new URLSearchParams(location.search);
      var t = q.get('taal');
      if (t && /^(nl|en|de|fr|es)$/.test(t)) return t;
      var v = vanHost(q.get('van')) || vanHost(sessionStorage.getItem('merkbalk-van')) || (document.referrer ? vanHost(new URL(document.referrer).host) : null);
      if (v) return v;
    } catch (e) { /* oud */ }
    return 'nl';
  })();
  var NL = TAAL === 'nl';
  window.OntwerpTaal = NL ? 'nl' : 'en';
  /* De teksten van DabbleCAD zelf: bij het bouwen `__T("English", "Nederlands")` (scripts/bouw.mjs). */
  window.__T = function (en, nl) { return NL ? nl : en; };
  /* Onze eigen teksten: Nederlands in de code, Engels uit deze lijst. */
  var EN = {
    'Basisvormen': 'Basic shapes', 'Meer vormen': 'More shapes', 'Symbolen': 'Symbols', 'Bouwen en techniek': 'Building and engineering',
    'Onderdelen op maat': 'Parts made to measure', 'Letters en cijfers': 'Letters and numbers', 'Voorbeelden': 'Examples', 'Alle vormen': 'All shapes',
    'Tekst': 'Text', 'Afronding': 'Rounding', 'Punten': 'Points', 'Binnenkant': 'Inside', 'Wanddikte': 'Wall thickness', 'Dikte': 'Thickness',
    'Hoeken': 'Corners', 'Bovenkant': 'Top', 'Onderkant': 'Base', 'Tanden': 'Teeth', 'Windingen': 'Turns', 'Opening': 'Opening', 'Diepte': 'Depth',
    'Gat in het midden': 'Hole in the middle', 'Draaiing (°)': 'Twist (°)', 'Bovenkant (%)': 'Top size (%)', 'Draaddikte': 'Wire thickness',
    'Schuine rand': 'Bevel', 'Straal': 'Radius', 'Lettertype': 'Font', 'Draaihoek (°)': 'Spin angle (°)',
    'Kopie': 'Copy', 'Weg': 'Delete', 'Neerzetten': 'Drop', 'Samenvoegen': 'Group', 'Uit elkaar': 'Ungroup', 'Uitlijnen': 'Align',
    'Spiegelen': 'Mirror', 'Overlap': 'Intersect', 'Patroon': 'Pattern', 'Meer': 'More', 'Meten': 'Measure',
    'Bestand': 'File', 'Naar de printer': 'To the printer', 'Controleer je ontwerp en bewaar het als bestand voor de 3D-printer': 'Check your design and save it as a file for the 3D printer',
    'De naam van je ontwerp': 'The name of your design', 'Nieuw ontwerp': 'New design', 'Open een ontwerp…': 'Open a design…',
    'Een bestand dat eindigt op .dabble': 'A file that ends in .dabble', 'Bewaar als bestand': 'Save as a file', 'Om mee te nemen of door te sturen': 'To take with you or send on',
    'Voeg een 3D-model toe…': 'Add a 3D model…', 'STL, 3MF of OBJ': 'STL, 3MF or OBJ', 'Gevorderd gereedschap': 'Advanced tools',
    'Schetsen, patronen, afronden, buigen': 'Sketching, patterns, rounding, bending',
    'Dat bestand lukt niet': 'That file does not work', 'Dit is geen ontwerp van 3D-ontwerpen. Kies een bestand dat eindigt op .dabble.': 'This is not a 3D design file. Choose a file that ends in .dabble.',
    'Oké': 'OK', 'Te groot': 'Too big', 'Dit model is groter dan 15 MB. Kies een kleiner bestand.': 'This model is bigger than 15 MB. Choose a smaller file.',
    'Nog niet te printen': 'Not ready to print yet', 'Terug naar mijn ontwerp': 'Back to my design', 'Bijna goed': 'Almost right',
    'Je ontwerp kan geprint worden': 'Your design can be printed', 'Je krijgt een bestand. Je leerkracht zet het op de 3D-printer.': 'You get a file. Your teacher puts it on the 3D printer.',
    'Bewaar het bestand': 'Save the file', 'Nog niet': 'Not yet', 'Dat lukte niet': 'That did not work', 'Grootte: ': 'Size: ', 'Printer: ': 'Printer: ',
    'Elke printer (18 × 18 cm)': 'Any printer (18 × 18 cm)', 'Eigen printer': 'Own printer', 'Mijn ontwerp': 'My design', 'Eigen vorm tekenen': 'Draw your own shape',
    'Kies een kleur': 'Choose a colour', 'Kleuren: ': 'Colours: ', 'Er staat nog niets om te printen': 'There is nothing to print yet',
    'De printer print in de kleuren van je ontwerp.': 'The printer prints in the colours of your design.',
  };
  var L = function (s) { return NL ? s : (EN[s] || s); };
  /* De meldingen van de printcontrole, met getallen erin. */
  var MELDING = {
    leeg: [function () { return 'Er is nog niets om te printen. Sleep eerst een vorm op het werkvlak.'; }, function () { return 'There is nothing to print yet. First drag a shape onto the workplane.'; }],
    zweeft: [function () { return 'Je ontwerp zweeft boven de plaat. Kies Neerzetten, dan zakt het naar beneden.'; }, function () { return 'Your design floats above the plate. Choose Drop and it moves down.'; }],
    onder: [function () { return 'Een stuk zit onder de plaat. Kies Neerzetten, dan staat alles erop.'; }, function () { return 'A part is below the plate. Choose Drop and everything stands on it.'; }],
    los: [function () { return 'Een deel hangt in de lucht. Zet het op de plaat, of laat het een ander deel raken.'; }, function () { return 'A part is hanging in the air. Put it on the plate, or let it touch another part.'; }],
    dun: [function (m) { return 'Een stuk is dunner dan ' + m.min + ' mm. Dat breekt snel. Maak het wat dikker.'; }, function (m) { return 'A part is thinner than ' + m.min + ' mm. That breaks easily. Make it a bit thicker.'; }],
    overhang: [function () { return 'Een stuk hangt schuin naar buiten. De printer heeft daar steun nodig. Vraag je leerkracht.'; }, function () { return 'A part sticks out at an angle. The printer needs support there. Ask your teacher.'; }],
    teGroot: [
      function (m) { return 'Je ontwerp is te groot voor de printer. Het mag hooguit ' + m.x + ' bij ' + m.y + ' cm zijn en ' + m.z + ' cm hoog.' + (m.nu ? ' Nu is het ' + m.nu[0] + ' bij ' + m.nu[1] + ' cm en ' + m.nu[2] + ' cm hoog.' : ''); },
      function (m) { return 'Your design is too big for the printer. It may be at most ' + m.x + ' by ' + m.y + ' cm and ' + m.z + ' cm high.' + (m.nu ? ' Now it is ' + m.nu[0] + ' by ' + m.nu[1] + ' cm and ' + m.nu[2] + ' cm high.' : ''); },
    ],
    open: [function () { return 'Een vorm is niet helemaal dicht. Haal hem weg en maak hem opnieuw.'; }, function () { return 'A shape is not completely closed. Delete it and make it again.'; }],
  };
  var melding = function (code, m) { return MELDING[code][NL ? 0 : 1](m || {}); };
  /* De taal op de pagina zelf: <html lang> en het laadscherm. */
  document.documentElement.lang = TAAL;
  document.addEventListener('DOMContentLoaded', function () {
    var logo = document.querySelector('.boot-logo'), sub = document.querySelector('.boot-sub');
    if (logo) logo.textContent = NL ? '3D-ontwerpen' : '3D design';
    if (sub) sub.textContent = NL ? 'Even laden…' : 'Loading…';
  });

  /*
   * Printers die op scholen staan, met de maat van hun bouwplaat in mm (breedte, diepte, hoogte). De standaard is de
   * kleinste gangbare plaat, zodat een ontwerp overal past. `eigen`: de leerkracht geeft zelf de maten.
   */
  var PRINTERS = [
    ['standaard', 'Elke printer (18 × 18 cm)', 180, 180, 180],
    ['bambu-a1-mini', 'Bambu Lab A1 mini', 180, 180, 180],
    ['bambu-a1', 'Bambu Lab A1', 256, 256, 256],
    ['bambu-p1', 'Bambu Lab P1S / P1P / X1', 256, 256, 256],
    ['prusa-mini', 'Prusa MINI+', 180, 180, 180],
    ['prusa-mk4', 'Prusa MK4 / MK3S+', 250, 210, 220],
    ['prusa-core-one', 'Prusa CORE One', 250, 220, 270],
    ['ender-3', 'Creality Ender-3', 220, 220, 250],
    ['creality-k1', 'Creality K1', 220, 220, 250],
    ['ultimaker-s3', 'UltiMaker S3 / 2+ Connect', 230, 190, 200],
    ['ultimaker-s5', 'UltiMaker S5', 330, 240, 300],
    ['flashforge-5m', 'Flashforge Adventurer 5M', 220, 220, 220],
    ['anycubic-kobra', 'Anycubic Kobra 2', 220, 220, 250],
    ['elegoo-neptune-4', 'Elegoo Neptune 4', 225, 225, 265],
    ['dremel-3d45', 'Dremel 3D45', 254, 152, 170],
    ['makerbot-sketch', 'MakerBot Sketch', 150, 150, 150],
  ].map(function (p) { return { id: p[0], naam: p[1], x: p[2], y: p[3], z: p[4] }; });
  var printer = PRINTERS[0];
  var BED = { x: printer.x, y: printer.y, z: printer.z };
  var MIN_WAND = 1.2; // mm: drie banen van een 0,4-mondstuk; dunner breekt bij kinderen
  var BESTAND = '3mf'; // of 'stl': sommige printerprogramma's lezen alleen STL

  /*
   * De kleuren van de klas: de filamenten die de leerkracht heeft (in de AMS, CFS of MMU, of op de plank). In het
   * printbestand is filament n = de n-de kleur van deze lijst (Bambu Studio: extruder n).
   */
  var STANDAARD_FILAMENTEN = NL
    ? [{ naam: 'wit', kleur: '#FFFFFF' }, { naam: 'zwart', kleur: '#1A1A1A' }, { naam: 'rood', kleur: '#E53935' }, { naam: 'blauw', kleur: '#1E88E5' }]
    : [{ naam: 'white', kleur: '#FFFFFF' }, { naam: 'black', kleur: '#1A1A1A' }, { naam: 'red', kleur: '#E53935' }, { naam: 'blue', kleur: '#1E88E5' }];
  var MAX_FILAMENTEN = 16;
  var FILAMENTEN = STANDAARD_FILAMENTEN.slice();
  function zetFilamenten(lijst) {
    var goed = (Array.isArray(lijst) ? lijst : []).filter(function (f) { return f && /^#?[0-9a-f]{6}$/i.test(String(f.kleur || '')); }).slice(0, MAX_FILAMENTEN)
      .map(function (f, i) { var k = String(f.kleur); return { naam: String(f.naam || (NL ? 'kleur ' : 'colour ') + (i + 1)).slice(0, 24), kleur: '#' + k.replace('#', '').toUpperCase() }; });
    FILAMENTEN = goed.length ? goed : STANDAARD_FILAMENTEN.slice();
  }
  var rgb = function (h) { h = String(h || '#cccccc').replace('#', ''); if (h.length === 3) h = h.replace(/./g, function (x) { return x + x; }); return [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16) || 0; }); };
  /** Hoe ver twee kleuren uit elkaar liggen (gewogen RGB, zoals de slicer). */
  function afstand(a, b) {
    var p = rgb(a), q = rgb(b), r = (p[0] + q[0]) / 2;
    return Math.sqrt((2 + r / 256) * Math.pow(p[0] - q[0], 2) + 4 * Math.pow(p[1] - q[1], 2) + (2 + (255 - r) / 256) * Math.pow(p[2] - q[2], 2));
  }
  /** Het filament (index in FILAMENTEN) dat het dichtst bij een kleur ligt. */
  function filamentVan(kleur) {
    var beste = 0, d = Infinity;
    FILAMENTEN.forEach(function (f, i) { var x = afstand(f.kleur, kleur); if (x < d) { d = x; beste = i; } });
    return beste;
  }
  /** Een nieuwe vorm (of voorbeeld met delen): elk deel de dichtstbijzijnde klaskleur; een gat houdt zijn grijs. */
  function kleurNieuw(n) {
    (function loop(x) {
      if (!x) return;
      if (!x.hole && x.color) x.color = FILAMENTEN[filamentVan(x.color)].kleur.toLowerCase();
      (x.children || []).forEach(loop);
    })(n);
    return n;
  }
  var vastGezet = false; // true als de app (de leerkracht) de printer kiest: dan kiest het kind niet zelf
  var los = window.top === window; // niet in een iframe van de site
  var modus = 'basis';
  var modusVast = false; // de les of de leerkracht zette de stand
  try { if (los && localStorage.getItem('ontwerp.modus') === 'gevorderd') modus = 'gevorderd'; } catch (e) { /* geen opslag */ }
  try { var m = new URLSearchParams(location.search).get('modus'); if (m === 'gevorderd' || m === 'basis') modus = m; } catch (e) { /* oud */ }
  var gevorderd = function () { return modus === 'gevorderd'; };

  function kiesPrinter(p) {
    if (!p) return printer;
    var gevonden = typeof p === 'string' ? PRINTERS.filter(function (x) { return x.id === p; })[0] : null;
    if (!gevonden && typeof p === 'object') {
      var maat = function (v) { v = Number(v); return v >= 50 && v <= 1000 ? v : null; };
      if (maat(p.x) && maat(p.y) && maat(p.z)) gevonden = { id: p.id || 'eigen', naam: String(p.naam || 'Eigen printer').slice(0, 60), x: maat(p.x), y: maat(p.y), z: maat(p.z) };
      else if (p.id) gevonden = PRINTERS.filter(function (x) { return x.id === p.id; })[0];
    }
    if (gevonden) {
      printer = gevonden;
      BED = { x: printer.x, y: printer.y, z: printer.z };
      zetWerkvlak();
    }
    return printer;
  }
  function zetWerkvlak() {
    if (!app || !app.editor || !app.editor.doc) return;
    var wp = app.editor.doc.workplane || {};
    if (wp.width !== BED.x || wp.length !== BED.y) {
      app.editor.setWorkplane({ width: BED.x, length: BED.y });
      if (app.refreshGridBar) app.refreshGridBar();
    }
  }
  /** Los geopend: ?printer=<id> of de keuze van de vorige keer. */
  try {
    var vraagPrinter = new URLSearchParams(location.search).get('printer') || localStorage.getItem('ontwerp.printer');
    if (vraagPrinter) kiesPrinter(vraagPrinter);
  } catch (e) { /* geen opslag */ }

  /* Instellingen vóór de app start (DabbleCAD leest ze uit localStorage). */
  try {
    var oud = JSON.parse(localStorage.getItem('dabble.settings') || '{}');
    var nieuw = Object.assign({}, oud, {
      theme: 'light', welcomeSeen: true, autosave: true, showDims: true, units: 'mm', snap: 1,
      projection: 'perspective', zoomInvert: false, openTabs: null,
    });
    localStorage.setItem('dabble.settings', JSON.stringify(nieuw));
  } catch (e) { /* privévenster: dan gewoon de standaard */ }

  /* De vormen: [id in DabbleCAD, naam voor het kind]. Volgorde = volgorde in het paneel. */
  var VORMEN = [
    ['box', 'Blok'], ['cylinder', 'Cilinder'], ['sphere', 'Bol'], ['cone', 'Kegel'],
    ['box-hole', 'Gat (blok)'], ['cylinder-hole', 'Gat (rond)'],
    ['text', 'Tekst'], ['heart', 'Hart'], ['star', 'Ster'], ['roof', 'Dak'],
    ['pyramid', 'Piramide'], ['halfsphere', 'Halve bol'], ['tube', 'Buis'], ['ring', 'Ring'],
    ['torus', 'Donut'], ['wedge', 'Wig'], ['polygon', 'Veelhoek'], ['roundroof', 'Rond dak'],
  ];
  var NAAM = {};
  VORMEN.forEach(function (v) { NAAM[v[0]] = v[1]; });
  /* De andere vormen van DabbleCAD (catalogus-id → naam). Letters en cijfers houden hun eigen naam. */
  var NAMEN = {
    boxshell: 'Bakje', paraboloid: 'Paraboloïde', icosahedron: 'Twintigvlak', diamond: 'Diamant', dodecahedron: 'Twaalfvlak',
    octahedron: 'Achtvlak', tetrahedron: 'Viervlak',
    capsule: 'Capsule', rhombus: 'Ruitprisma', egg: 'Ei', bowl: 'Kom', cup: 'Beker', hollowbox: 'Open doos', spring: 'Veer',
    knot: 'Knoop', star6: 'Ster met 6 punten', burst: 'Zon', hexprism: 'Zeshoek', triprism: 'Driehoek', frustum: 'Afgeknotte kegel',
    roundbox: 'Rond blok', pill: 'Ronde cilinder',
    arrow: 'Pijl', cross: 'Plus', moon: 'Maan', 'bolt-sym': 'Bliksem', drop: 'Druppel', bubble: 'Tekstballon', slot: 'Sleuf',
    trapezoid: 'Trapezium', parallelogram: 'Parallellogram', semicircle: 'Halve cirkel', quarter: 'Kwart cirkel',
    gear: 'Tandwiel', hexnut: 'Moer (plat)', washer: 'Sluitring', stairs: 'Trap', arch: 'Boog', lbeam: 'L-profiel',
    ubeam: 'U-profiel', tbeam: 'T-profiel', ibeam: 'I-profiel', zbeam: 'Z-profiel',
    'gen-bolt': 'Bout', 'gen-nut': 'Moer', 'gen-standoff': 'Afstandsbus', 'gen-hinge': 'Scharnier', 'gen-snapclip': 'Klikclip',
    'gen-lidbox': 'Doos met deksel', 'gen-spurgear': 'Tandwiel op maat', 'gen-gearrack': 'Tandheugel', 'gen-gridbin': 'Rasterbakje',
    'gen-gridbase': 'Rasterplaat', 'gen-knob': 'Draaiknop', 'gen-bracket': 'Hoeksteun', 'gen-ventpanel': 'Honingraat',
    'gen-screwhole': 'Schroefgat', 'gen-pulley': 'Riemschijf', 'gen-coilspring': 'Spiraalveer', 'gen-enclosure': 'Projectdoos',
    'gen-wallhook': 'Wandhaak', 'gen-cableclip': 'Kabelclip', 'gen-loft': 'Vaas',
    'st-bolt': 'Bout en moer', 'st-dice': 'Dobbelsteen', 'st-mug': 'Mok', 'st-nametag': 'Naambordje', 'st-house': 'Huis',
    'st-table': 'Tafel', 'st-rocket': 'Raket', 'st-keyring': 'Sleutelhanger', 'st-snowman': 'Sneeuwpop',
  };
  Object.keys(NAMEN).forEach(function (k) { NAAM[k] = NAMEN[k]; });
  /* Categorieën in het paneel. `basic` is hier de set van VORMEN. */
  var CATS = [
    ['basic', 'Basisvormen'], ['more', 'Meer vormen'], ['flat', 'Symbolen'], ['structural', 'Bouwen en techniek'],
    ['generators', 'Onderdelen op maat'], ['text', 'Letters en cijfers'], ['starters', 'Voorbeelden'], ['all', 'Alle vormen'],
  ];
  /* Wat een tekenvenster opent (in het Engels, met veel knoppen) of een foto nodig heeft: niet voor kinderen. */
  var NIET = { scribble: 1, sketch: 1, relief: 1 };
  /* In de stand Gevorderd mag schetsen wel (het venster is in het Nederlands). */
  var mag = function (e) { return !(NIET[e.id] && !(gevorderd() && e.id === 'sketch')) && (!e.special || (gevorderd() && e.special === 'sketch')); };
  NAAM.sketch = 'Eigen vorm tekenen';
  var beperkt = null; // null = alle vormen; anders een lijst catalogus-id's

  /* De soortnaam (paneel, statusbalk) per soort in DabbleCAD. */
  var SOORT = {
    box: 'Blok', cylinder: 'Cilinder', sphere: 'Bol', cone: 'Kegel', text: 'Tekst', heart: 'Hart', star: 'Ster',
    roof: 'Dak', pyramid: 'Piramide', halfsphere: 'Halve bol', tube: 'Buis', ring: 'Ring', torus: 'Donut',
    wedge: 'Wig', polygon: 'Veelhoek', roundroof: 'Rond dak', boxshell: 'Bakje', paraboloid: 'Paraboloïde',
    icosahedron: 'Twintigvlak', diamond: 'Diamant', dodecahedron: 'Twaalfvlak', octahedron: 'Achtvlak', tetrahedron: 'Viervlak',
    capsule: 'Capsule', rhombus: 'Ruitprisma', egg: 'Ei', bowl: 'Kom', cup: 'Beker', hollowbox: 'Open doos', spring: 'Veer',
    knot: 'Knoop', gear: 'Tandwiel', stairs: 'Trap', arch: 'Boog', profile: 'Profiel', flat: 'Vlakke vorm',
    extrusion: 'Eigen vorm', mesh: 'Ingeladen vorm',
  };
  function soortNaam(n) {
    if (!NL) return null; /* DabbleCAD noemt ze zelf, in het Engels */
    if (n.type === 'group') return 'Groep';
    if (n.hole && (n.kind === 'box' || n.kind === 'cylinder')) return n.kind === 'box' ? 'Gat (blok)' : 'Gat (rond)';
    return SOORT[n.kind] || null;
  }

  /* De instellingen per vorm die een kind snapt: [soort of '*', sleutel, label]. De rest valt weg. */
  var PARAMS = [
    ['text', 'text', 'Tekst'], ['box', 'radius', 'Afronding'], ['star', 'points', 'Punten'],
    ['star', 'inner', 'Binnenkant'], ['tube', 'wall', 'Wanddikte'], ['ring', 'wall', 'Dikte'],
    ['polygon', 'sides', 'Hoeken'], ['pyramid', 'sides', 'Hoeken'], ['cone', 'top', 'Bovenkant'],
    ['torus', 'tube', 'Dikte'],
  ];
  /* Bij de andere vormen: de instellingen met een begrijpelijke naam; de rest (gladheid, schuine randen) valt weg. */
  var ALGEMEEN = {
    points: 'Punten', inner: 'Binnenkant', wall: 'Wanddikte', teeth: 'Tanden', turns: 'Windingen', top: 'Bovenkant',
    base: 'Onderkant', opening: 'Opening', depth: 'Diepte', bore: 'Gat in het midden', tube: 'Dikte', twist: 'Draaiing (°)',
    taper: 'Bovenkant (%)', wire: 'Draaddikte', text: 'Tekst',
  };
  var GEVORDERD_PARAMS = { bevel: 'Schuine rand', sides: 'Hoeken', radius: 'Straal', font: 'Lettertype', twist: 'Draaiing (°)', taper: 'Bovenkant (%)', angle: 'Draaihoek (°)' };
  function params(soort, defs) {
    var basis = SOORT[soort] && ['box', 'cylinder', 'sphere', 'cone', 'text', 'heart', 'star', 'roof', 'pyramid', 'halfsphere', 'tube', 'ring', 'torus', 'wedge', 'polygon', 'roundroof'].indexOf(soort) >= 0;
    return defs.map(function (d) {
      var m = PARAMS.filter(function (x) { return x[0] === soort && x[1] === d.key; })[0];
      if (m) return Object.assign({}, d, { label: L(m[2]) });
      if ((!basis || gevorderd()) && ALGEMEEN[d.key] && d.type !== 'select' && d.type !== 'font') return Object.assign({}, d, { label: L(ALGEMEEN[d.key]) });
      if (gevorderd() && GEVORDERD_PARAMS[d.key] && d.type !== 'select') return Object.assign({}, d, { label: L(GEVORDERD_PARAMS[d.key]) });
      return null;
    }).filter(Boolean);
  }

  /*
   * Het rechtermuismenu: alleen wat een kind gebruikt. De labels zijn bij het bouwen al vertaald (nl.mjs); hier
   * vallen weg: boetseren, vlakken kiezen, eigen vormen bewaren, details, bundelen, doorzichtig, werkvlak op een vorm,
   * verbergen en hernoemen. Losse scheidingslijnen ruimen we op.
   */
  var MEER_MAG = ['Plat leggen op een vlak…', 'Buigen, draaien of smaller maken…', 'Hier plakken', 'Lay flat on a face…', 'Bend, twist or taper…', 'Paste here'];
  var MENU_WEG = { mesh: 1, star: 1, stats: 1, bundle: 1, eyeOff: 1, pencil: 1, workplane: 1, select: 0 };
  function menu(items) {
    var uit = [];
    items.forEach(function (it) {
      if (!it) return;
      if (it === 'sep') { if (uit.length && uit[uit.length - 1] !== 'sep') uit.push('sep'); return; }
      if (it.icon && MENU_WEG[it.icon]) return;
      if (it.shortcut === 'T' || it.shortcut === 'Shift+W' || it.shortcut === 'Ctrl+Shift+H') return;
      /* Uit Meer gereedschap alleen wat in het Nederlands is (de rest opent Engelse vensters). */
      if (/…$/.test(it.label || '') && MEER_MAG.indexOf(it.label) < 0) return;
      if (it.icon === 'camera' || it.icon === 'help') return;
      uit.push(it);
    });
    while (uit.length && uit[uit.length - 1] === 'sep') uit.pop();
    return uit;
  }

  /* Sneltoetsen van DabbleCAD voor vensters die een kind niet nodig heeft (zoeken, openen, exporteren, hulp). */
  window.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    var mod = e.ctrlKey || e.metaKey;
    var tekstveld = e.target && /^(input|textarea|select)$/i.test(e.target.tagName);
    if ((mod && ['k', 'o', 'e', 'n', 'p', ','].indexOf(k) >= 0) || (!tekstveld && !mod && ['?', 'x', 'u', 'n', 'r', 'w', 'c', 'i', 'b'].indexOf(k) >= 0) || (mod && e.shiftKey && k === 'h')) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);

  var app = null, lib = null, wachtrij = [], wijzigLuisteraars = [];

  var catalogus = [];
  var metNaam = function (e) { return NL ? Object.assign({}, e, { name: NAAM[e.id] || e.name }) : e; };
  /** De vormen in het paneel: in een les de vormen van de les, anders die van de gekozen categorie. */
  function vormen(cat, categorie) {
    catalogus = cat;
    var per = {};
    cat.forEach(function (e) { per[e.id] = e; });
    if (beperkt) return beperkt.filter(function (id) { return per[id]; }).map(function (id) { return metNaam(per[id]); });
    if (!categorie || categorie === 'basic') {
      var basis = VORMEN.filter(function (v) { return per[v[0]]; }).map(function (v) { return metNaam(per[v[0]]); });
      return gevorderd() && per.sketch ? [metNaam(per.sketch)].concat(basis) : basis;
    }
    return cat.filter(function (e) { return mag(e) && (categorie === 'all' || e.cat === categorie); }).map(metNaam);
  }
  /** Alle vormen die een les mag inzetten (catalogus-id's). */
  function alleIds() {
    return (lib && lib.shapes ? lib.shapes.CATALOG : catalogus).filter(function (e) { return (!NIET[e.id] && !e.special) || e.id === 'sketch'; }).map(function (e) { return e.id; });
  }

  function beperk(lijst) {
    var mag = alleIds();
    beperkt = Array.isArray(lijst) && lijst.length ? lijst.filter(function (id) { return mag.indexOf(id) >= 0; }) : null;
    if (beperkt && !beperkt.length) beperkt = null;
    document.documentElement.classList.toggle('kind-beperkt', !!beperkt);
    if (app && app.shapes) app.shapes.render();
    return { vormen: (beperkt || VORMEN.map(function (v) { return v[0]; })).slice() };
  }

  function categorieen() {
    return CATS.map(function (c) { return { id: c[0], name: L(c[1]) }; });
  }

  /** Instellingen van de leerkracht: {printer: id | {naam, x, y, z}, bestand: '3mf' | 'stl', modus, filamenten: [{naam, kleur}]}. */
  function instellingen(i) {
    i = i || {};
    if (i.filamenten) zetFilamenten(i.filamenten);
    if (i.printer) { kiesPrinter(i.printer); vastGezet = true; }
    if (i.bestand === 'stl' || i.bestand === '3mf') BESTAND = i.bestand;
    if (i.modus === 'basis' || i.modus === 'gevorderd') zetModus(i.modus, true);
    return { printer: Object.assign({}, printer), bestand: BESTAND, modus: modus, printers: PRINTERS.map(function (p) { return Object.assign({}, p); }), filamenten: FILAMENTEN.map(function (f) { return Object.assign({}, f); }) };
  }

  /* ------------------------------------------------------------------ wat weg mag */
  var GEREEDSCHAP = ['duplicate', 'delete', 'undo', 'redo', 'drop', 'group', 'ungroup', 'align', 'mirror'];
  var GEREEDSCHAP_GEVORDERD = ['intersect', 'pattern', 'more', 'measure'];

  /** Basis of Gevorderd: het gereedschap, het vormpaneel en de vormen. */
  function zetModus(m, vast) {
    if (m !== 'basis' && m !== 'gevorderd') return modus;
    modus = m;
    if (vast) modusVast = true;
    document.documentElement.classList.toggle('kind-gevorderd', gevorderd());
    if (app && app.btn) {
      Object.keys(app.btn).forEach(function (id) {
        var aan = GEREEDSCHAP.indexOf(id) >= 0 || (gevorderd() && GEREEDSCHAP_GEVORDERD.indexOf(id) >= 0);
        app.btn[id].classList.toggle('kind-weg', !aan);
      });
      if (app.shapes) app.shapes.render();
      if (app.inspector && app.inspector.render) app.inspector.render();
    }
    if (los && !vast) { try { localStorage.setItem('ontwerp.modus', modus); } catch (e) { /* geen opslag */ } }
    return modus;
  }

  function ruimOp() {
    document.documentElement.classList.add('ontwerp-kind');
    zetModus(modus);
    var namen = { duplicate: 'Kopie', delete: 'Weg', drop: 'Neerzetten', group: 'Samenvoegen', ungroup: 'Uit elkaar', align: 'Uitlijnen', mirror: 'Spiegelen', intersect: 'Overlap', pattern: 'Patroon', more: 'Meer', measure: 'Meten' };
    Object.keys(namen).forEach(function (id) { labelOp(app.btn[id], L(namen[id])); });
    // De hoofdknop.
    var bar = document.querySelector('.topbar');
    if (bar && !bar.querySelector('.kind-bestand')) {
      var bk = document.createElement('button');
      bk.type = 'button';
      bk.className = 'kind-bestand';
      bk.textContent = L('Bestand');
      bk.setAttribute('aria-haspopup', 'menu');
      bk.setAttribute('data-qa', 'kind-bestand');
      bk.addEventListener('click', function () { bestandMenu(bk); });
      bar.appendChild(bk);
    }
    if (bar && !bar.querySelector('.kind-printer')) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'kind-printer';
      b.textContent = L('Naar de printer');
      b.title = L('Controleer je ontwerp en bewaar het als bestand voor de 3D-printer');
      b.addEventListener('click', function () { naarDePrinter(); });
      bar.appendChild(b);
    }
    if (app.nameInput) app.nameInput.title = L('De naam van je ontwerp');
    document.title = NL ? '3D-ontwerpen' : '3D design';
  }

  function labelOp(knop, tekst) {
    if (!knop) return;
    knop.title = tekst;
    knop.setAttribute('aria-label', tekst);
    var span = knop.querySelector('span');
    if (span) span.textContent = tekst;
    else { var s = document.createElement('span'); s.className = 'kind-label'; s.textContent = tekst; knop.appendChild(s); }
  }

  /* ------------------------------------------------------------------ bestand */
  function kiesBestand(accept) {
    return new Promise(function (res) {
      var i = document.createElement('input');
      i.type = 'file';
      i.accept = accept;
      i.onchange = function () { res(i.files && i.files[0] ? i.files[0] : null); };
      i.click();
    });
  }
  function download(naam, data, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: type }));
    a.download = naam;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
  }
  function naamBasis() { return bestandsnaam().replace(/\.[a-z0-9]+$/, ''); }

  /** Een ontwerp uit een bestand (.dabble of .json van DabbleCAD) openen in de plaats van wat er nu staat. */
  async function openOntwerp() {
    var f = await kiesBestand('.dabble,.json,application/json');
    if (!f) return;
    try {
      var d = lib.doc.deserializeDoc(await f.text());
      if (!d.name || d.name === 'Untitled design') d.name = f.name.replace(/\.[^.]+$/, '') || L('Mijn ontwerp');
      await app._loadDoc(d, los ? lib.doc.uid('d') : 'les');
      zetWerkvlak();
      app._markDirty();
    } catch (e) {
      venster('Dat bestand lukt niet', [p('Dit is geen ontwerp van 3D-ontwerpen. Kies een bestand dat eindigt op .dabble.')], [{ tekst: 'Oké', hoofd: true }]);
    }
  }
  /** Het ontwerp als bestand, om te bewaren, mee te nemen of door te sturen. */
  function bewaarOntwerp() {
    var d = project().data;
    download(naamBasis() + '.dabble', JSON.stringify(d), 'application/json');
    melden('bewaard', { naam: naamBasis() + '.dabble' });
  }
  /** Een 3D-model (STL, 3MF, OBJ) erbij zetten, bijvoorbeeld om te verbouwen. */
  async function voegModelToe() {
    var f = await kiesBestand('.stl,.3mf,.obj');
    if (!f) return;
    if (f.size > 15e6) { venster('Te groot', [p('Dit model is groter dan 15 MB. Kies een kleiner bestand.')], [{ tekst: 'Oké', hoofd: true }]); return; }
    await app.importData([{ name: f.name, path: f.name, data: await f.arrayBuffer() }]);
  }
  async function nieuwOntwerp() {
    await app.newDesign();
    zetWerkvlak();
  }
  function bestandMenu(knop) {
    var oud = document.querySelector('.kind-menu');
    if (oud) { oud.remove(); return; }
    var m = document.createElement('div');
    m.className = 'kind-menu';
    m.setAttribute('role', 'menu');
    var item = function (tekst, doe, extra) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', extra && extra.vink !== undefined ? 'menuitemcheckbox' : 'menuitem');
      if (extra && extra.vink !== undefined) b.setAttribute('aria-checked', String(extra.vink));
      b.textContent = (extra && extra.vink ? '✓ ' : '') + L(tekst);
      if (extra && extra.uitleg) { var u = document.createElement('small'); u.textContent = L(extra.uitleg); b.appendChild(u); }
      b.addEventListener('click', function () { m.remove(); doe(); });
      m.appendChild(b);
    };
    var lijn = function () { var l = document.createElement('hr'); m.appendChild(l); };
    if (los) item('Nieuw ontwerp', nieuwOntwerp);
    item('Open een ontwerp…', openOntwerp, { uitleg: 'Een bestand dat eindigt op .dabble' });
    item('Bewaar als bestand', bewaarOntwerp, { uitleg: 'Om mee te nemen of door te sturen' });
    item('Voeg een 3D-model toe…', voegModelToe, { uitleg: 'STL, 3MF of OBJ' });
    if (!modusVast) {
      lijn();
      item('Gevorderd gereedschap', function () { zetModus(gevorderd() ? 'basis' : 'gevorderd'); }, { vink: gevorderd(), uitleg: 'Schetsen, patronen, afronden, buigen' });
    }
    document.body.appendChild(m);
    var r = knop.getBoundingClientRect();
    m.style.top = r.bottom + 6 + 'px';
    m.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
    setTimeout(function () {
      var weg = function (e) { if (!m.contains(e.target) && e.target !== knop) { m.remove(); document.removeEventListener('pointerdown', weg, true); } };
      document.addEventListener('pointerdown', weg, true);
    }, 0);
  }

  /* ------------------------------------------------------------------ naar de printer */
  /** De controle van DabbleCAD, in kindertaal. Geeft {ok, regels: [{niveau, tekst, code}], maat}. */
  function controleerPrint() {
    var r = lib.printcheck.analyzePrint(app.editor, { bed: BED, minWall: MIN_WAND });
    var regels = [];
    var mm = function (x) { var s = String(Math.round(x * 10) / 10); return NL ? s.replace('.', ',') : s; };
    var maat = r.summary ? r.summary.size : null;
    var losseDelen = 1;
    r.items.forEach(function (it) {
      var t = it.title;
      var los = /^(\d+) separate parts?/.exec(t);
      if (los) losseDelen = Number(los[1]);
      if (it.level === 'ok') return;
      if (/^Nothing to print/.test(t)) regels.push({ niveau: 'fout', code: 'leeg', tekst: melding('leeg') });
      else if (/floats/.test(t)) regels.push({ niveau: 'fout', code: 'zweeft', tekst: melding('zweeft'), fix: 'drop' });
      else if (/below the plate/.test(t)) regels.push({ niveau: 'let-op', code: 'onder', tekst: melding('onder'), fix: 'drop' });
      else if (/not touch the plate/.test(t)) regels.push({ niveau: 'fout', code: 'los', tekst: melding('los') });
      else if (/^Thin walls/.test(t)) regels.push({ niveau: 'let-op', code: 'dun', tekst: melding('dun', { min: mm(MIN_WAND) }) });
      else if (/^Overhangs/.test(t)) regels.push({ niveau: 'let-op', code: 'overhang', tekst: melding('overhang') });
      else if (/^Too big/.test(t) || /^Fits only when turned/.test(t)) regels.push({ niveau: 'fout', code: 'te-groot', tekst: melding('teGroot', { x: mm(BED.x / 10), y: mm(BED.y / 10), z: mm(BED.z / 10), nu: maat ? [mm(maat[0] / 10), mm(maat[1] / 10), mm(maat[2] / 10)] : null }) });
      else if (/not a closed solid/.test(t)) regels.push({ niveau: 'fout', code: 'open', tekst: melding('open') });
    });
    return { ok: !regels.some(function (x) { return x.niveau === 'fout'; }), regels: regels, maat: maat, gram: r.summary ? r.summary.grams : null, delen: losseDelen };
  }

  function bestandsnaam() {
    var n = (app.editor.doc.name || (NL ? 'mijn-ontwerp' : 'my-design')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return (n || (NL ? 'mijn-ontwerp' : 'my-design')) + '.' + BESTAND;
  }

  /** Het printbestand (3MF of STL, zoals de leerkracht koos): {naam, data: ArrayBuffer, soort}. */
  async function printbestand() {
    if (BESTAND === '3mf') return { naam: bestandsnaam(), data: maak3MF().buffer, soort: '3mf' };
    var out = await lib.io.exportModel(app.editor, BESTAND, {});
    var data = out.data;
    var buf = data instanceof ArrayBuffer ? data : data.buffer ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : new TextEncoder().encode(String(data)).buffer;
    return { naam: bestandsnaam(), data: buf, soort: BESTAND };
  }

  /* ------------------------------------------------------------------ 3MF met kleuren */
  var lin2srgb = function (c) { return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; };
  var hex2 = function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v * 255))).toString(16)).slice(-2); };
  var xml = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var lijstVan = function (ed) { return ed.doc.nodes.filter(function (n) { return !n.hidden && !n.hole && lib.geometry.getGeometry(n).attributes.position.count > 0; }); };
  /** De kleuren van de massieve delen in een (samengevoegde) vorm, als hex. */
  function deelKleuren(n) {
    var uit = [];
    // een groep zonder "elk deel zijn eigen kleur" heeft één kleur (die van de groep)
    (function loop(x, top) { if (x.hole) return; if (x.children && x.children.length && (top || x.multicolor)) x.children.forEach(function (c) { loop(c, false); }); else if (x.color) uit.push(x.color); })(n, true);
    return uit;
  }
  /**
   * De onderdelen van het ontwerp: elke vorm op het werkvlak (een samengevoegde vorm telt als één) met zijn
   * driehoeken (wereldcoördinaten, mm) en zijn filament; een samengevoegde vorm met "elk deel zijn eigen kleur" heeft
   * per driehoek een filament (de kleur van het deel waar de driehoek bij hoort; een snijvlak van een gat krijgt de
   * kleur van de buren, want een gat heeft geen kleur).
   */
  function onderdelen() {
    var ed = app.editor, doc = lib.doc;
    return lijstVan(ed).map(function (n, i) {
      var g = lib.geometry.bakedWorldGeometry(n, true);
      var pos = g.attributes.position, col = g.attributes.color;
      var tri = new Float32Array(pos.count * 3);
      for (var k = 0; k < pos.count; k++) { tri[k * 3] = pos.getX(k); tri[k * 3 + 1] = pos.getY(k); tri[k * 3 + 2] = pos.getZ(k); }
      var nt = Math.floor(pos.count / 3);
      var eigen = doc.ownColors && doc.ownColors(n) && col;
      var per = null, filament = filamentVan(n.color);
      if (eigen) {
        // de kleuren van de delen (in de kleurruimte van de geometrie: lineair) en per driehoek de dichtstbijzijnde
        var delen = deelKleuren(n);
        per = new Int16Array(nt);
        var kleurPer = new Array(nt);
        for (var t = 0; t < nt; t++) {
          var j = t * 3;
          // de kleurruimte van de geometrie is lineair (three.js met kleurbeheer); voor de zekerheid beide proberen
          var h = '#' + hex2(lin2srgb(col.getX(j))) + hex2(lin2srgb(col.getY(j))) + hex2(lin2srgb(col.getZ(j)));
          var hr = '#' + hex2(col.getX(j)) + hex2(col.getY(j)) + hex2(col.getZ(j));
          var beste = null, d = 40;
          delen.forEach(function (c) { var x = Math.min(afstand(c, h), afstand(c, hr)); if (x < d) { d = x; beste = c; } });
          kleurPer[t] = beste;
          per[t] = beste ? filamentVan(beste) : -1;
        }
        vulBuren(tri, per);
        var tel = {};
        for (var u = 0; u < nt; u++) tel[per[u]] = (tel[per[u]] || 0) + 1;
        var soorten = Object.keys(tel).filter(function (x) { return x !== '-1'; });
        if (!soorten.length) per = null;
        else {
          filament = Number(soorten.sort(function (a, b) { return tel[b] - tel[a]; })[0]);
          for (var v = 0; v < nt; v++) if (per[v] < 0) per[v] = filament;
          if (soorten.length === 1) per = null;
        }
      }
      return { naam: (n.name || soortNaam(n) || n.kind || 'deel') + ' ' + (i + 1), tri: tri, filament: filament, per: per };
    });
  }
  /** Driehoeken zonder kleur (-1) krijgen die van een buur (gedeeld hoekpunt), tot alles een kleur heeft. */
  function vulBuren(tri, per) {
    var sleutel = function (k) { return Math.round(tri[k * 3] * 1000) + ',' + Math.round(tri[k * 3 + 1] * 1000) + ',' + Math.round(tri[k * 3 + 2] * 1000); };
    var bij = new Map();
    for (var t = 0; t < per.length; t++) for (var c = 0; c < 3; c++) { var s = sleutel(t * 3 + c); if (!bij.has(s)) bij.set(s, []); bij.get(s).push(t); }
    var rij = [];
    for (var a = 0; a < per.length; a++) if (per[a] >= 0) rij.push(a);
    for (var q = 0; q < rij.length; q++) {
      var x = rij[q];
      for (var cc = 0; cc < 3; cc++) bij.get(sleutel(x * 3 + cc)).forEach(function (y) { if (per[y] < 0) { per[y] = per[x]; rij.push(y); } });
    }
  }
  /**
   * Het 3MF-printbestand met kleuren:
   *   3D/3dmodel.model     m:colorgroup (3MF-materialen) met de klaskleuren, elke vorm een mesh-object met pid/pindex
   *                        (per driehoek p1 bij een samengevoegde vorm met meer kleuren), samen één object (components)
   *   Metadata/model_settings.config   per onderdeel het filament (extruder), zoals Bambu Studio en OrcaSlicer lezen
   *   Metadata/filamenten.json         de klaskleuren met naam: [{nr, naam, kleur}]
   * Bambu Studio leest model_settings.config ook uit een 3MF van een ander programma (bbs_3mf.cpp, v02.08.02.61:
   * "config data has been found") en de kleurgroep (m:colorgroup, per driehoek) voor zijn kleurenvenster.
   */
  function maak3MF() {
    var delen = onderdelen();
    if (!delen.length) throw new Error(L('Er staat nog niets om te printen'));
    var objs = [], comps = [], parts = [];
    delen.forEach(function (d, i) {
      var id = i + 2, v = [], t = [], kaart = new Map();
      var idx = new Uint32Array(d.tri.length / 3);
      for (var k = 0; k < idx.length; k++) {
        var x = d.tri[k * 3], y = d.tri[k * 3 + 1], z = d.tri[k * 3 + 2];
        var s = Math.round(x * 1e4) + ',' + Math.round(y * 1e4) + ',' + Math.round(z * 1e4);
        var n = kaart.get(s);
        if (n === undefined) { n = kaart.size; kaart.set(s, n); v.push('<vertex x="' + +x.toFixed(5) + '" y="' + +y.toFixed(5) + '" z="' + +z.toFixed(5) + '"/>'); }
        idx[k] = n;
      }
      for (var j = 0; j < idx.length; j += 3) {
        var a = idx[j], b = idx[j + 1], c = idx[j + 2];
        if (a === b || b === c || a === c) continue;
        var p1 = d.per && d.per[j / 3] !== d.filament ? ' p1="' + d.per[j / 3] + '"' : '';
        t.push('<triangle v1="' + a + '" v2="' + b + '" v3="' + c + '"' + p1 + '/>');
      }
      objs.push('<object id="' + id + '" name="' + xml(d.naam) + '" type="model" pid="1" pindex="' + d.filament + '"><mesh><vertices>' + v.join('') + '</vertices><triangles>' + t.join('') + '</triangles></mesh></object>');
      comps.push('<component objectid="' + id + '"/>');
      parts.push('  <part id="' + id + '" subtype="normal_part">\n   <metadata key="name" value="' + xml(d.naam) + '"/>\n   <metadata key="extruder" value="' + (d.filament + 1) + '"/>\n  </part>');
    });
    var hoofd = delen.length + 2, naam = app.editor.doc.name || L('Mijn ontwerp');
    var groep = '<m:colorgroup id="1">' + FILAMENTEN.map(function (f) { return '<m:color color="' + f.kleur + 'FF"/>'; }).join('') + '</m:colorgroup>';
    var model = '<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"><metadata name="Application">DabbleCAD</metadata><metadata name="Title">' + xml(naam) + '</metadata><resources>' + groep + objs.join('') +
      '<object id="' + hoofd + '" name="' + xml(naam) + '" type="model"><components>' + comps.join('') + '</components></object></resources><build><item objectid="' + hoofd + '"/></build></model>';
    var ms = '<?xml version="1.0" encoding="UTF-8"?>\n<config>\n <object id="' + hoofd + '">\n  <metadata key="name" value="' + xml(naam) + '"/>\n  <metadata key="extruder" value="' + (delen[0].filament + 1) + '"/>\n' + parts.join('\n') + '\n </object>\n</config>\n';
    var T = lib.io.kindTekst;
    return lib.io.kindZip({
      '[Content_Types].xml': T('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/><Default Extension="json" ContentType="application/json"/></Types>'),
      '_rels/.rels': T('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
      '3D/3dmodel.model': T(model),
      'Metadata/model_settings.config': T(ms),
      'Metadata/filamenten.json': T(JSON.stringify(FILAMENTEN.map(function (f, i) { return { nr: i + 1, naam: f.naam, kleur: f.kleur }; }))),
    }, { level: 6 });
  }
  /** Welke klaskleuren het ontwerp gebruikt: [{nr, naam, kleur}] (op volgorde van nummer). */
  function gebruikteKleuren() {
    var nrs = {};
    try {
      onderdelen().forEach(function (d) { nrs[d.filament] = 1; if (d.per) for (var i = 0; i < d.per.length; i++) nrs[d.per[i]] = 1; });
    } catch (e) { /* zonder geometrie: geen kleuren */ }
    return Object.keys(nrs).map(Number).sort(function (a, b) { return a - b; }).map(function (i) { return { nr: i + 1, naam: FILAMENTEN[i].naam, kleur: FILAMENTEN[i].kleur }; });
  }

  function bewaar(b) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([b.data], { type: b.soort === 'stl' ? 'model/stl' : 'model/3mf' }));
    a.download = b.naam;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
  }

  function venster(titel, inhoud, knoppen) {
    var oudV = document.querySelector('.kind-venster');
    if (oudV) oudV.remove();
    var v = document.createElement('div');
    v.className = 'kind-venster';
    v.setAttribute('role', 'dialog');
    v.setAttribute('aria-modal', 'true');
    var kaart = document.createElement('div');
    kaart.className = 'kind-kaart';
    var h = document.createElement('h2');
    h.textContent = L(titel);
    kaart.appendChild(h);
    inhoud.forEach(function (el) { kaart.appendChild(el); });
    var rij = document.createElement('div');
    rij.className = 'kind-knoppen';
    knoppen.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = L(k.tekst);
      if (k.hoofd) b.className = 'hoofd';
      b.addEventListener('click', function () { v.remove(); if (k.doe) k.doe(); });
      rij.appendChild(b);
    });
    kaart.appendChild(rij);
    v.appendChild(kaart);
    v.addEventListener('keydown', function (e) { if (e.key === 'Escape') v.remove(); e.stopPropagation(); });
    document.body.appendChild(v);
    var eerste = rij.querySelector('.hoofd') || rij.querySelector('button');
    if (eerste) eerste.focus();
    return v;
  }

  function p(tekst, cls) {
    var el = document.createElement('p');
    el.textContent = L(tekst);
    if (cls) el.className = cls;
    return el;
  }

  /** De printer in het venster: los geopend kiest het kind (of de leerkracht) hem hier; in de app staat hij vast. */
  function printerRegel() {
    var maat = function (x) { return String(Math.round(x) / 10).replace('.', ','); };
    var tekst = function (q) { return L(q.naam) + (q.id === 'standaard' ? '' : ' (' + maat(q.x) + ' × ' + maat(q.y) + ' cm)'); };
    if (vastGezet) return p(L('Printer: ') + tekst(printer));
    var lab = document.createElement('label');
    lab.className = 'kind-printerkeuze';
    lab.appendChild(document.createTextNode(L('Printer: ')));
    var sel = document.createElement('select');
    PRINTERS.forEach(function (q) {
      var o = document.createElement('option');
      o.value = q.id;
      o.textContent = tekst(q);
      if (q.id === printer.id) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () {
      kiesPrinter(sel.value);
      try { localStorage.setItem('ontwerp.printer', sel.value); } catch (e) { /* geen opslag */ }
      naarDePrinter(); // opnieuw controleren op de nieuwe plaat
    });
    lab.appendChild(sel);
    return lab;
  }

  async function naarDePrinter() {
    var c;
    try { c = controleerPrint(); } catch (e) { console.error(e); c = { ok: true, regels: [] }; }
    var lijst = c.regels.map(function (r) { return p(r.tekst, r.niveau === 'fout' ? 'kind-fout' : 'kind-letop'); });
    var fix = c.regels.some(function (r) { return r.fix === 'drop'; });
    if (!c.ok) {
      venster('Nog niet te printen', lijst.concat(c.regels.some(function (r) { return r.code === 'te-groot'; }) ? [printerRegel()] : []), [
        fix ? { tekst: 'Neerzetten', hoofd: true, doe: function () { app.editor.select(app.editor.doc.nodes.map(function (n) { return n.id; })); app.editor.dropToWorkplane(); } } : null,
        { tekst: 'Terug naar mijn ontwerp', hoofd: !fix },
      ].filter(Boolean));
      return;
    }
    var kl = gebruikteKleuren();
    var kleurRegel = kl.length ? p(L('Kleuren: ') + kl.map(function (k) { return k.naam; }).join(', ')) : null;
    if (kleurRegel) {
      kleurRegel.className = 'kind-kleurregel';
      kl.forEach(function (k) { var v = document.createElement('span'); v.className = 'kind-stip'; v.style.background = k.kleur; v.title = k.naam; kleurRegel.appendChild(v); });
    }
    var maat = c.maat ? p(L('Grootte: ') + [c.maat[0], c.maat[1], c.maat[2]].map(function (x) { return String(Math.round(x / 10 * 10) / 10).replace('.', ','); }).join(' × ') + ' cm') : null;
    venster(lijst.length ? 'Bijna goed' : 'Je ontwerp kan geprint worden', [maat, kleurRegel, printerRegel()].concat(lijst).concat([p('Je krijgt een bestand. Je leerkracht zet het op de 3D-printer.')]).filter(Boolean), [
      { tekst: 'Bewaar het bestand', hoofd: true, doe: async function () {
        try { var b = await printbestand(); bewaar(b); melden('geprint', { naam: b.naam }); } catch (e) { venster('Dat lukte niet', [p(String(e && e.message || e))], [{ tekst: 'Oké', hoofd: true }]); }
      } },
      { tekst: 'Nog niet' },
    ]);
  }

  /* ------------------------------------------------------------------ nakijken */
  function rond(x) { return Math.round(x * 10) / 10; }

  /** Wat er op het werkvlak staat, zo dat een les het kan nakijken. */
  function uitkomst() {
    var ed = app.editor;
    var soortVan = function (n) { return n.type === 'group' ? 'groep' : n.kind; };
    var vorm = function (n, ouderKleur) {
      var b = ed.bounds([n], true);
      var eigen = ouderKleur || n.color;
      var o = {
        soort: soortVan(n), naam: n.name || soortNaam(n) || n.kind, gat: !!n.hole, kleur: n.color || null,
        filament: n.hole || !eigen ? null : filamentVan(eigen) + 1,
        maat: b.isEmpty() ? [0, 0, 0] : [rond(b.max.x - b.min.x), rond(b.max.y - b.min.y), rond(b.max.z - b.min.z)],
        onder: b.isEmpty() ? 0 : rond(b.min.z),
      };
      if (n.kind === 'text') o.tekst = String((n.params && n.params.text) || '');
      /* Gespiegeld (de determinant van de draaiing is negatief) en gedraaid (niet recht op de assen). */
      var m = n.matrix || [];
      if (m.length === 16) {
        var det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
        if (det < 0) o.gespiegeld = true;
        var schuin = [m[1], m[2], m[4], m[6], m[8], m[9]].some(function (x) { return Math.abs(x) > 1e-3; });
        if (schuin) o.gedraaid = true;
      }
      if ((n.round || 0) > 0 || (n.fillet || 0) > 0) o.afgerond = true;
      if (n.kind === 'extrusion') o.geschetst = n.params && n.params.mode === 'revolve' ? 'gedraaid' : 'getrokken';
      if (n.type === 'group') o.delen = (n.children || []).map(function (c) { return vorm(c, n.multicolor ? ouderKleur : eigen); });
      return o;
    };
    var top = ed.doc.nodes.filter(function (n) { return !n.hidden; });
    var alle = [];
    (function loop(ns) { ns.forEach(function (n) { alle.push(n); if (n.children) loop(n.children); }); })(top);
    var teksten = alle.filter(function (n) { return n.kind === 'text'; }).map(function (n) { return String(n.params.text || ''); });
    var gaten = alle.filter(function (n) { return n.hole; }).length;
    var groepMetGat = alle.some(function (n) { return n.type === 'group' && (n.children || []).some(function (c) { return c.hole; }); });
    var c = null;
    try { c = controleerPrint(); } catch (e) { /* zonder vaste-stofkern alleen de vormen */ }
    return {
      ok: !!(c && c.ok),
      vormen: top.map(function (n) { return vorm(n, null); }),
      aantal: top.length,
      soorten: alle.filter(function (n) { return n.type !== 'group'; }).map(function (n) { return n.kind; }),
      gaten: gaten,
      gatGemaakt: groepMetGat, // een gat dat echt in een vorm zit (samengevoegd)
      teksten: teksten,
      maat: c && c.maat ? c.maat.map(rond) : null,
      printer: { id: printer.id, naam: printer.naam, x: printer.x, y: printer.y, z: printer.z },
      kleuren: gebruikteKleuren(),
      print: c ? { ok: c.ok, problemen: c.regels.map(function (r) { return r.code; }), gram: c.gram == null ? null : rond(c.gram), delen: c.delen } : null,
    };
  }

  /* ------------------------------------------------------------------ laden en project */
  function project() {
    var ed = app.editor;
    /* Als object (de app bewaart JSON); laser, CNC en notities heeft een kind niet. */
    var d = JSON.parse(lib.doc.serializeDoc(ed.doc));
    delete d.laser; delete d.cnc; delete d.vcnc;
    return { editor: 'ontwerp', formaat: 'dabble', data: d };
  }

  async function laad(pr) {
    var data = pr && pr.data;
    var d = data ? lib.doc.deserializeDoc(typeof data === 'string' ? data : JSON.stringify(data)) : lib.doc.newDoc(L('Mijn ontwerp'));
    if (!d.name) d.name = L('Mijn ontwerp');
    await app._loadDoc(d, 'les');
    zetWerkvlak();
    app.dirty = false;
    return {};
  }

  var melder = null;
  function melden(soort, extra) { if (melder) melder(soort, extra || {}); }
  var wachtGewijzigd = null;
  function gewijzigd() {
    clearTimeout(wachtGewijzigd);
    wachtGewijzigd = setTimeout(function () { wijzigLuisteraars.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }, 600);
  }

  /* ------------------------------------------------------------------ koppeling met de app */
  function koppel(a, l) {
    app = a;
    lib = l;
    var wacht = setInterval(function () {
      if (!app.editor || !app.btn || !document.querySelector('.topbar')) return;
      clearInterval(wacht);
      ruimOp();
      klaar().then(zetWerkvlak);
      if (app.shapes) app.shapes.render();
      var w = wachtrij; wachtrij = [];
      w.forEach(function (f) { f(); });
    }, 50);
  }

  /** Wacht tot de app er staat én het eerste ontwerp open is. */
  function klaar() {
    return new Promise(function (res) {
      var kijk = function () { if (app && app.editor && app.editor.doc && app.designId) res(); else setTimeout(kijk, 80); };
      if (app && app.btn) kijk(); else wachtrij.push(kijk);
    });
  }

  window.OntwerpKind = {
    vormen: vormen,
    gevorderd: gevorderd,
    categorieen: categorieen,
    menu: menu,
    params: params,
    soortNaam: soortNaam,
    app: koppel,
    gewijzigd: gewijzigd,
    kleuren: function () { return FILAMENTEN.map(function (f) { return { naam: f.naam, kleur: f.kleur.toLowerCase() }; }); },
    kleurKop: function () { return L('Kies een kleur'); },
    kleurNieuw: kleurNieuw,
    taal: TAAL,
    api: {
      klaar: klaar,
      laad: laad,
      project: project,
      beperk: beperk,
      instellingen: instellingen,
      uitkomst: uitkomst,
      bewaarOntwerp: bewaarOntwerp,
      printbestand: printbestand,
      opWijziging: function (f) { wijzigLuisteraars.push(f); },
      melder: function (f) { melder = f; },
      VORMEN: VORMEN.map(function (v) { return v[0]; }),
      alleVormen: function () { return alleIds(); },
      PRINTERS: PRINTERS,
    },
  };
})();
