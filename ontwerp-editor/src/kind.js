/*
 * 3D-ontwerpen: de kinderlaag over DabbleCAD (Apache-2.0). Gewoon script, geladen vóór de app.
 *
 * - Zet de instellingen van DabbleCAD voor een kind (licht, geen welkomstvenster, automatisch bewaren).
 * - Alle vormen van DabbleCAD in Nederlandse categorieën (Basisvormen eerst); een les kan ze beperken, ook tot vormen
 *   buiten de basis. Geen tekenvensters (krabbel, schets, reliëf uit een foto): die zijn er niet in kindertaal.
 * - Een vaste bouwplaat per 3D-printer (PRINTERS): de leerkracht kiest die in de app (Leerbrug `instellingen`), los
 *   met ?printer=<id>. Het werkvlak krijgt de maat van de plaat, de controle kijkt of het erop past.
 * - Een rustig rechtermuismenu met alleen wat een kind gebruikt.
 * - Verbergt wat een kind niet nodig heeft (laser, CNC, versies, zoeken, instellingen, de meeste gereedschappen).
 * - Eén hoofdknop "Naar de printer": eerst een controle in kindertaal, dan een 3MF- of STL-bestand.
 * - window.OntwerpKind.api voor brug.js: laden, project, beperken en nakijken.
 */
(function () {
  'use strict';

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
  var vastGezet = false; // true als de app (de leerkracht) de printer kiest: dan kiest het kind niet zelf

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
  function params(soort, defs) {
    var basis = SOORT[soort] && ['box', 'cylinder', 'sphere', 'cone', 'text', 'heart', 'star', 'roof', 'pyramid', 'halfsphere', 'tube', 'ring', 'torus', 'wedge', 'polygon', 'roundroof'].indexOf(soort) >= 0;
    return defs.map(function (d) {
      var m = PARAMS.filter(function (x) { return x[0] === soort && x[1] === d.key; })[0];
      if (m) return Object.assign({}, d, { label: m[2] });
      if (!basis && ALGEMEEN[d.key] && d.type !== 'select' && d.type !== 'font') return Object.assign({}, d, { label: ALGEMEEN[d.key] });
      return null;
    }).filter(Boolean);
  }

  /*
   * Het rechtermuismenu: alleen wat een kind gebruikt. De labels zijn bij het bouwen al vertaald (nl.mjs); hier
   * vallen weg: boetseren, vlakken kiezen, eigen vormen bewaren, details, bundelen, doorzichtig, werkvlak op een vorm,
   * verbergen en hernoemen. Losse scheidingslijnen ruimen we op.
   */
  var MENU_WEG = { mesh: 1, star: 1, stats: 1, bundle: 1, eyeOff: 1, pencil: 1, workplane: 1, select: 0 };
  function menu(items) {
    var uit = [];
    items.forEach(function (it) {
      if (!it) return;
      if (it === 'sep') { if (uit.length && uit[uit.length - 1] !== 'sep') uit.push('sep'); return; }
      if (it.icon && MENU_WEG[it.icon]) return;
      if (it.shortcut === 'T' || it.shortcut === 'Shift+W' || it.shortcut === 'Ctrl+Shift+H') return;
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
  var metNaam = function (e) { return Object.assign({}, e, { name: NAAM[e.id] || e.name }); };
  /** De vormen in het paneel: in een les de vormen van de les, anders die van de gekozen categorie. */
  function vormen(cat, categorie) {
    catalogus = cat;
    var per = {};
    cat.forEach(function (e) { per[e.id] = e; });
    if (beperkt) return beperkt.filter(function (id) { return per[id]; }).map(function (id) { return metNaam(per[id]); });
    if (!categorie || categorie === 'basic') return VORMEN.filter(function (v) { return per[v[0]]; }).map(function (v) { return metNaam(per[v[0]]); });
    return cat.filter(function (e) { return !NIET[e.id] && !e.special && (categorie === 'all' || e.cat === categorie); }).map(metNaam);
  }
  /** Alle vormen die een les mag inzetten (catalogus-id's). */
  function alleIds() {
    return (lib && lib.shapes ? lib.shapes.CATALOG : catalogus).filter(function (e) { return !NIET[e.id] && !e.special; }).map(function (e) { return e.id; });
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
    return CATS.map(function (c) { return { id: c[0], name: c[1] }; });
  }

  /** Instellingen van de leerkracht: {printer: id | {naam, x, y, z}, bestand: '3mf' | 'stl'}. */
  function instellingen(i) {
    i = i || {};
    if (i.printer) { kiesPrinter(i.printer); vastGezet = true; }
    if (i.bestand === 'stl' || i.bestand === '3mf') BESTAND = i.bestand;
    return { printer: Object.assign({}, printer), bestand: BESTAND, printers: PRINTERS.map(function (p) { return Object.assign({}, p); }) };
  }

  /* ------------------------------------------------------------------ wat weg mag */
  var GEREEDSCHAP = ['duplicate', 'delete', 'undo', 'redo', 'drop', 'group', 'ungroup', 'align', 'mirror'];

  function ruimOp() {
    document.documentElement.classList.add('ontwerp-kind');
    Object.keys(app.btn || {}).forEach(function (id) {
      if (GEREEDSCHAP.indexOf(id) < 0) app.btn[id].classList.add('kind-weg');
    });
    var namen = { duplicate: 'Kopie', delete: 'Weg', drop: 'Neerzetten', group: 'Samenvoegen', ungroup: 'Uit elkaar', align: 'Uitlijnen', mirror: 'Spiegelen' };
    Object.keys(namen).forEach(function (id) { labelOp(app.btn[id], namen[id]); });
    // De hoofdknop.
    var bar = document.querySelector('.topbar');
    if (bar && !bar.querySelector('.kind-printer')) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'kind-printer';
      b.textContent = 'Naar de printer';
      b.title = 'Controleer je ontwerp en bewaar het als bestand voor de 3D-printer';
      b.addEventListener('click', function () { naarDePrinter(); });
      bar.appendChild(b);
    }
    if (app.nameInput) app.nameInput.title = 'De naam van je ontwerp';
  }

  function labelOp(knop, tekst) {
    if (!knop) return;
    knop.title = tekst;
    knop.setAttribute('aria-label', tekst);
    var span = knop.querySelector('span');
    if (span) span.textContent = tekst;
    else { var s = document.createElement('span'); s.className = 'kind-label'; s.textContent = tekst; knop.appendChild(s); }
  }

  /* ------------------------------------------------------------------ naar de printer */
  /** De controle van DabbleCAD, in kindertaal. Geeft {ok, regels: [{niveau, tekst, code}], maat}. */
  function controleerPrint() {
    var r = lib.printcheck.analyzePrint(app.editor, { bed: BED, minWall: MIN_WAND });
    var regels = [];
    var mm = function (x) { return String(Math.round(x * 10) / 10).replace('.', ','); };
    var maat = r.summary ? r.summary.size : null;
    r.items.forEach(function (it) {
      var t = it.title;
      if (it.level === 'ok') return;
      if (/^Nothing to print/.test(t)) regels.push({ niveau: 'fout', code: 'leeg', tekst: 'Er is nog niets om te printen. Sleep eerst een vorm op het werkvlak.' });
      else if (/floats/.test(t)) regels.push({ niveau: 'fout', code: 'zweeft', tekst: 'Je ontwerp zweeft boven de plaat. Kies Neerzetten, dan zakt het naar beneden.', fix: 'drop' });
      else if (/below the plate/.test(t)) regels.push({ niveau: 'let-op', code: 'onder', tekst: 'Een stuk zit onder de plaat. Kies Neerzetten, dan staat alles erop.', fix: 'drop' });
      else if (/not touch the plate/.test(t)) regels.push({ niveau: 'fout', code: 'los', tekst: 'Een deel hangt in de lucht. Zet het op de plaat, of laat het een ander deel raken.' });
      else if (/^Thin walls/.test(t)) regels.push({ niveau: 'let-op', code: 'dun', tekst: 'Een stuk is dunner dan ' + mm(MIN_WAND) + ' mm. Dat breekt snel. Maak het wat dikker.' });
      else if (/^Overhangs/.test(t)) regels.push({ niveau: 'let-op', code: 'overhang', tekst: 'Een stuk hangt schuin naar buiten. De printer heeft daar steun nodig. Vraag je leerkracht.' });
      else if (/^Too big/.test(t) || /^Fits only when turned/.test(t)) regels.push({ niveau: 'fout', code: 'te-groot', tekst: 'Je ontwerp is te groot voor de printer. Het mag hooguit ' + mm(BED.x / 10) + ' bij ' + mm(BED.y / 10) + ' cm zijn en ' + mm(BED.z / 10) + ' cm hoog.' + (maat ? ' Nu is het ' + mm(maat[0] / 10) + ' bij ' + mm(maat[1] / 10) + ' cm en ' + mm(maat[2] / 10) + ' cm hoog.' : '') });
      else if (/not a closed solid/.test(t)) regels.push({ niveau: 'fout', code: 'open', tekst: 'Een vorm is niet helemaal dicht. Haal hem weg en maak hem opnieuw.' });
    });
    return { ok: !regels.some(function (x) { return x.niveau === 'fout'; }), regels: regels, maat: maat, gram: r.summary ? r.summary.grams : null };
  }

  function bestandsnaam() {
    var n = (app.editor.doc.name || 'mijn-ontwerp').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return (n || 'mijn-ontwerp') + '.' + BESTAND;
  }

  /** Het printbestand (3MF of STL, zoals de leerkracht koos): {naam, data: ArrayBuffer, soort}. */
  async function printbestand() {
    var out = await lib.io.exportModel(app.editor, BESTAND, {});
    var data = out.data;
    var buf = data instanceof ArrayBuffer ? data : data.buffer ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : new TextEncoder().encode(String(data)).buffer;
    return { naam: bestandsnaam(), data: buf, soort: BESTAND };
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
    h.textContent = titel;
    kaart.appendChild(h);
    inhoud.forEach(function (el) { kaart.appendChild(el); });
    var rij = document.createElement('div');
    rij.className = 'kind-knoppen';
    knoppen.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = k.tekst;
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
    el.textContent = tekst;
    if (cls) el.className = cls;
    return el;
  }

  /** De printer in het venster: los geopend kiest het kind (of de leerkracht) hem hier; in de app staat hij vast. */
  function printerRegel() {
    var maat = function (x) { return String(Math.round(x) / 10).replace('.', ','); };
    var tekst = function (q) { return q.naam + (q.id === 'standaard' ? '' : ' (' + maat(q.x) + ' × ' + maat(q.y) + ' cm)'); };
    if (vastGezet) return p('Printer: ' + tekst(printer));
    var lab = document.createElement('label');
    lab.className = 'kind-printerkeuze';
    lab.appendChild(document.createTextNode('Printer: '));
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
    var maat = c.maat ? p('Grootte: ' + [c.maat[0], c.maat[1], c.maat[2]].map(function (x) { return String(Math.round(x / 10 * 10) / 10).replace('.', ','); }).join(' × ') + ' cm') : null;
    venster(lijst.length ? 'Bijna goed' : 'Je ontwerp kan geprint worden', [maat, printerRegel()].concat(lijst).concat([p('Je krijgt een bestand. Je leerkracht zet het op de 3D-printer.')]).filter(Boolean), [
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
    var vorm = function (n) {
      var b = ed.bounds([n], true);
      var o = {
        soort: soortVan(n), naam: n.name || soortNaam(n) || n.kind, gat: !!n.hole, kleur: n.color || null,
        maat: b.isEmpty() ? [0, 0, 0] : [rond(b.max.x - b.min.x), rond(b.max.y - b.min.y), rond(b.max.z - b.min.z)],
        onder: b.isEmpty() ? 0 : rond(b.min.z),
      };
      if (n.kind === 'text') o.tekst = String((n.params && n.params.text) || '');
      if (n.type === 'group') o.delen = (n.children || []).map(vorm);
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
      vormen: top.map(vorm),
      aantal: top.length,
      soorten: alle.filter(function (n) { return n.type !== 'group'; }).map(function (n) { return n.kind; }),
      gaten: gaten,
      gatGemaakt: groepMetGat, // een gat dat echt in een vorm zit (samengevoegd)
      teksten: teksten,
      maat: c && c.maat ? c.maat.map(rond) : null,
      printer: { id: printer.id, naam: printer.naam, x: printer.x, y: printer.y, z: printer.z },
      print: c ? { ok: c.ok, problemen: c.regels.map(function (r) { return r.code; }), gram: c.gram == null ? null : rond(c.gram) } : null,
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
    var d = data ? lib.doc.deserializeDoc(typeof data === 'string' ? data : JSON.stringify(data)) : lib.doc.newDoc('Mijn ontwerp');
    if (!d.name) d.name = 'Mijn ontwerp';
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
    categorieen: categorieen,
    menu: menu,
    params: params,
    soortNaam: soortNaam,
    app: koppel,
    gewijzigd: gewijzigd,
    api: {
      klaar: klaar,
      laad: laad,
      project: project,
      beperk: beperk,
      instellingen: instellingen,
      uitkomst: uitkomst,
      printbestand: printbestand,
      opWijziging: function (f) { wijzigLuisteraars.push(f); },
      melder: function (f) { melder = f; },
      VORMEN: VORMEN.map(function (v) { return v[0]; }),
      alleVormen: function () { return alleIds(); },
      PRINTERS: PRINTERS,
    },
  };
})();
