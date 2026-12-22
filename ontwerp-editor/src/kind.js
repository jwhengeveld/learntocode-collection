/*
 * 3D-ontwerpen: de kinderlaag over DabbleCAD (Apache-2.0). Gewoon script, geladen vóór de app.
 *
 * - Zet de instellingen van DabbleCAD voor een kind (licht, geen welkomstvenster, automatisch bewaren).
 * - Vijf talen (13-12-2026): nl, en, de, fr, es (`?taal=`, anders de site, anders nl). Onze eigen teksten staan
 *   Nederlands in de code en in TEKST hieronder ([en, de, fr, es]), de printmeldingen in MELDING; de teksten van
 *   DabbleCAD zelf in src/nl.mjs en src/talen.mjs (de bouw zet ze als `__T("English", [nl, de, fr, es])` in de bundel).
 * - Alle vormen van DabbleCAD in eigen categorieën (Basisvormen eerst); een les kan ze beperken, ook tot vormen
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
 * - Eén hoofdknop "Naar de printer": eerst een controle in kindertaal, dan een 3MF- of STL-bestand. In de klas
 *   (`instellingen.printen = 'leerkracht'`) geen printbestand voor het kind maar "Stuur naar je leerkracht" (`insturen`).
 * - `plaatje()`: een klein beeld (≤ 4000 tekens) voor de galerij van de app.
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
   * herkomst, zoals merkbalk.js), anders Nederlands. Vijf talen sinds 13-12-2026: nl, en, de, fr, es (DabbleCAD is van
   * zichzelf Engels).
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
  var EN = TAAL === 'en';
  window.OntwerpTaal = TAAL;
  /* Plek in de rijen hieronder: TEKST = [en, de, fr, es], de bundel = [nl, de, fr, es]. */
  var KOLOM = { en: 0, de: 1, fr: 2, es: 3 }[TAAL];
  var BUNDEL = { nl: 0, de: 1, fr: 2, es: 3 }[TAAL];
  /* Vertaald → Engels, voor het rechtermuismenu (dat kiest op de Engelse tekst, in elke taal). */
  var ENGELS = {};
  /*
   * De teksten van DabbleCAD zelf: bij het bouwen `__T("English", ["nl", "de", "fr", "es"])` (scripts/bouw.mjs, met
   * src/nl.mjs en src/talen.mjs). Een losse Nederlandse tekst (oude vorm) geldt alleen voor nl. Ontbreekt er een, dan
   * Engels.
   */
  window.__T = function (en, t) {
    var uit = en;
    if (!EN && t != null) uit = typeof t === 'string' ? (NL ? t : en) : (t[BUNDEL] || en);
    if (uit !== en) ENGELS[uit] = en;
    return uit;
  };
  /*
   * Onze eigen teksten: Nederlands in de code, de andere talen uit deze lijst: [en, de, fr, es]. Ontbreekt een taal,
   * dan Engels, dan Nederlands. De vormnamen (VORMEN, NAMEN, SOORT) staan hier ook; in het Engels gebruiken we die van
   * DabbleCAD zelf. scripts/test.mjs eist dat elke rij vier talen heeft.
   */
  var TEKST = {
    // categorieën
    'Basisvormen': ['Basic shapes', 'Grundformen', 'Formes de base', 'Formas básicas'],
    'Meer vormen': ['More shapes', 'Mehr Formen', 'Plus de formes', 'Más formas'],
    'Symbolen': ['Symbols', 'Symbole', 'Symboles', 'Símbolos'],
    'Bouwen en techniek': ['Building and engineering', 'Bauen und Technik', 'Construction et technique', 'Construcción y técnica'],
    'Onderdelen op maat': ['Parts made to measure', 'Teile nach Maß', 'Pièces sur mesure', 'Piezas a medida'],
    'Letters en cijfers': ['Letters and numbers', 'Buchstaben und Zahlen', 'Lettres et chiffres', 'Letras y números'],
    'Voorbeelden': ['Examples', 'Beispiele', 'Exemples', 'Ejemplos'],
    'Alle vormen': ['All shapes', 'Alle Formen', 'Toutes les formes', 'Todas las formas'],
    // instellingen in het vormpaneel
    'Tekst': ['Text', 'Text', 'Texte', 'Texto'],
    'Afronding': ['Rounding', 'Abrundung', 'Arrondi', 'Redondeo'],
    'Punten': ['Points', 'Zacken', 'Branches', 'Puntas'],
    'Binnenkant': ['Inside', 'Innen', 'Intérieur', 'Interior'],
    'Wanddikte': ['Wall thickness', 'Wanddicke', 'Épaisseur de paroi', 'Grosor de pared'],
    'Dikte': ['Thickness', 'Dicke', 'Épaisseur', 'Grosor'],
    'Hoeken': ['Corners', 'Ecken', 'Coins', 'Esquinas'],
    'Bovenkant': ['Top', 'Oberseite', 'Dessus', 'Parte de arriba'],
    'Onderkant': ['Base', 'Unterseite', 'Dessous', 'Base'],
    'Tanden': ['Teeth', 'Zähne', 'Dents', 'Dientes'],
    'Windingen': ['Turns', 'Windungen', 'Tours', 'Vueltas'],
    'Opening': ['Opening', 'Öffnung', 'Ouverture', 'Abertura'],
    'Diepte': ['Depth', 'Tiefe', 'Profondeur', 'Profundidad'],
    'Gat in het midden': ['Hole in the middle', 'Loch in der Mitte', 'Trou au milieu', 'Agujero en el centro'],
    'Draaiing (°)': ['Twist (°)', 'Drehung (°)', 'Torsion (°)', 'Giro (°)'],
    'Bovenkant (%)': ['Top size (%)', 'Oberseite (%)', 'Dessus (%)', 'Parte de arriba (%)'],
    'Draaddikte': ['Wire thickness', 'Drahtdicke', 'Épaisseur du fil', 'Grosor del alambre'],
    'Schuine rand': ['Bevel', 'Schräge Kante', 'Biseau', 'Bisel'],
    'Straal': ['Radius', 'Radius', 'Rayon', 'Radio'],
    'Lettertype': ['Font', 'Schriftart', 'Police', 'Fuente'],
    'Draaihoek (°)': ['Spin angle (°)', 'Drehwinkel (°)', 'Angle de rotation (°)', 'Ángulo de giro (°)'],
    // gereedschap
    'Kopie': ['Copy', 'Kopie', 'Copie', 'Copia'],
    'Weg': ['Delete', 'Löschen', 'Supprimer', 'Borrar'],
    'Neerzetten': ['Drop', 'Absetzen', 'Poser', 'Apoyar'],
    'Samenvoegen': ['Group', 'Zusammenfügen', 'Assembler', 'Unir'],
    'Uit elkaar': ['Ungroup', 'Trennen', 'Séparer', 'Separar'],
    'Uitlijnen': ['Align', 'Ausrichten', 'Aligner', 'Alinear'],
    'Spiegelen': ['Mirror', 'Spiegeln', 'Symétrie', 'Reflejar'],
    'Overlap': ['Intersect', 'Überlappung', 'Commun', 'Común'],
    'Patroon': ['Pattern', 'Muster', 'Motif', 'Patrón'],
    'Meer': ['More', 'Mehr', 'Plus', 'Más'],
    'Meten': ['Measure', 'Messen', 'Mesurer', 'Medir'],
    // bovenbalk en menu Bestand
    '3D-ontwerpen': ['3D design', '3D-Design', 'Création 3D', 'Diseño 3D'],
    'Even laden…': ['Loading…', 'Einen Moment…', 'Chargement…', 'Cargando…'],
    'Bestand': ['File', 'Datei', 'Fichier', 'Archivo'],
    'Naar de printer': ['To the printer', 'Zum Drucker', 'Vers l’imprimante', 'A la impresora'],
    'Naar de printer…': ['To the printer…', 'Zum Drucker…', 'Vers l’imprimante…', 'A la impresora…'],
    'Controleer je ontwerp en stuur het naar je leerkracht': ['Check your design and send it to your teacher', 'Prüfe dein Design und schick es an deine Lehrkraft', 'Vérifie ta création et envoie-la à ton enseignant', 'Revisa tu diseño y envíalo a tu profe'],
    'Open uit Mijn werk…': ['Open from My work…', 'Aus Meine Werke öffnen…', 'Ouvrir depuis Mes travaux…', 'Abrir de Mis trabajos…'],
    'Je ontwerpen die vanzelf bewaard zijn': ['Your designs that were saved for you', 'Deine Designs, die von selbst gespeichert wurden', 'Tes créations enregistrées toutes seules', 'Tus diseños que se guardaron solos'],
    'Controleer je ontwerp en bewaar het als bestand voor de 3D-printer': ['Check your design and save it as a file for the 3D printer', 'Prüfe dein Design und speichere es als Datei für den 3D-Drucker', 'Vérifie ta création et enregistre-la comme fichier pour l’imprimante 3D', 'Revisa tu diseño y guárdalo como archivo para la impresora 3D'],
    'De naam van je ontwerp': ['The name of your design', 'Der Name deines Designs', 'Le nom de ta création', 'El nombre de tu diseño'],
    'Nieuw ontwerp': ['New design', 'Neues Design', 'Nouvelle création', 'Diseño nuevo'],
    'Open een ontwerp…': ['Open a design…', 'Design öffnen…', 'Ouvrir une création…', 'Abrir un diseño…'],
    'Een bestand dat eindigt op .dabble': ['A file that ends in .dabble', 'Eine Datei, die auf .dabble endet', 'Un fichier qui finit par .dabble', 'Un archivo que acaba en .dabble'],
    'Bewaar als bestand': ['Save as a file', 'Als Datei speichern', 'Enregistrer comme fichier', 'Guardar como archivo'],
    'Om mee te nemen of door te sturen': ['To take with you or send on', 'Zum Mitnehmen oder Weiterschicken', 'Pour l’emporter ou l’envoyer', 'Para llevártelo o enviarlo'],
    'Voeg een 3D-model toe…': ['Add a 3D model…', '3D-Modell hinzufügen…', 'Ajouter un modèle 3D…', 'Añadir un modelo 3D…'],
    'STL, 3MF of OBJ': ['STL, 3MF or OBJ', 'STL, 3MF oder OBJ', 'STL, 3MF ou OBJ', 'STL, 3MF u OBJ'],
    'Niveau': ['Level', 'Niveau', 'Niveau', 'Nivel'],
    'Basis': ['Basic', 'Einfach', 'Débutant', 'Básico'],
    'Verder': ['More', 'Mehr', 'Intermédiaire', 'Medio'],
    'Gevorderd': ['Advanced', 'Fortgeschritten', 'Avancé', 'Avanzado'],
    'Lagen': ['Layers', 'Ebenen', 'Calques', 'Capas'],
    'Binnenin kijken': ['Look inside', 'Hineinschauen', "Regarder à l'intérieur", 'Mirar por dentro'],
    'Op een vorm': ['On a shape', 'Auf eine Form', 'Sur une forme', 'Sobre una forma'],
    'Alles tonen': ['Show all', 'Alles zeigen', 'Tout montrer', 'Mostrar todo'],
    'Er zijn vormen verborgen. Die worden niet geprint. Kies Alles tonen om ze terug te zien.': ['Some shapes are hidden. They will not be printed. Choose Show all to see them again.', 'Einige Formen sind ausgeblendet. Sie werden nicht gedruckt. Wähle Alles zeigen, um sie wiederzusehen.', 'Des formes sont cachées. Elles ne seront pas imprimées. Choisis Tout montrer pour les revoir.', 'Hay formas ocultas. No se imprimirán. Elige Mostrar todo para volver a verlas.'],
    'Dat bestand lukt niet': ['That file does not work', 'Diese Datei geht nicht', 'Ce fichier ne marche pas', 'Ese archivo no funciona'],
    'Dit is geen ontwerp van 3D-ontwerpen. Kies een bestand dat eindigt op .dabble.': ['This is not a 3D design file. Choose a file that ends in .dabble.', 'Das ist keine Datei von 3D-Design. Wähle eine Datei, die auf .dabble endet.', "Ce n'est pas un fichier de Création 3D. Choisis un fichier qui finit par .dabble.", 'No es un archivo de Diseño 3D. Elige un archivo que acabe en .dabble.'],
    'Oké': ['OK', 'OK', 'OK', 'Vale'],
    'Te groot': ['Too big', 'Zu groß', 'Trop grand', 'Demasiado grande'],
    'Dit model is groter dan 15 MB. Kies een kleiner bestand.': ['This model is bigger than 15 MB. Choose a smaller file.', 'Dieses Modell ist größer als 15 MB. Wähle eine kleinere Datei.', 'Ce modèle fait plus de 15 Mo. Choisis un fichier plus petit.', 'Este modelo ocupa más de 15 MB. Elige un archivo más pequeño.'],
    // naar de printer
    'Nog niet te printen': ['Not ready to print yet', 'Noch nicht druckbar', 'Pas encore prêt à imprimer', 'Todavía no se puede imprimir'],
    'Terug naar mijn ontwerp': ['Back to my design', 'Zurück zu meinem Design', 'Retour à ma création', 'Volver a mi diseño'],
    'Bijna goed': ['Almost right', 'Fast richtig', 'Presque bon', 'Casi bien'],
    'Je ontwerp kan geprint worden': ['Your design can be printed', 'Dein Design kann gedruckt werden', 'Ta création peut être imprimée', 'Tu diseño se puede imprimir'],
    'Je krijgt een bestand. Je leerkracht zet het op de 3D-printer.': ['You get a file. Your teacher puts it on the 3D printer.', 'Du bekommst eine Datei. Deine Lehrkraft gibt sie an den 3D-Drucker.', 'Tu reçois un fichier. Ton enseignant le lance sur l’imprimante 3D.', 'Recibes un archivo. Tu profe lo pone en la impresora 3D.'],
    'Stuur naar je leerkracht': ['Send to your teacher', 'An deine Lehrkraft schicken', 'Envoyer à ton enseignant', 'Enviar a tu profe'],
    'Stuur je ontwerp naar je leerkracht. Je leerkracht zet het op de 3D-printer.': ['Send your design to your teacher. Your teacher puts it on the 3D printer.', 'Schick dein Design an deine Lehrkraft. Deine Lehrkraft gibt es an den 3D-Drucker.', 'Envoie ta création à ton enseignant. Ton enseignant la lance sur l’imprimante 3D.', 'Envía tu diseño a tu profe. Tu profe lo pone en la impresora 3D.'],
    'Controleer je ontwerp en stuur het naar je leerkracht': ['Check your design and send it to your teacher', 'Prüfe dein Design und schick es an deine Lehrkraft', 'Vérifie ta création et envoie-la à ton enseignant', 'Revisa tu diseño y envíaselo a tu profe'],
    'Bewaar het bestand': ['Save the file', 'Datei speichern', 'Enregistrer le fichier', 'Guardar el archivo'],
    'Nog niet': ['Not yet', 'Noch nicht', 'Pas encore', 'Todavía no'],
    'Dat lukte niet': ['That did not work', 'Das hat nicht geklappt', 'Ça n’a pas marché', 'No ha funcionado'],
    'Grootte: ': ['Size: ', 'Größe: ', 'Taille : ', 'Tamaño: '],
    'Printer: ': ['Printer: ', 'Drucker: ', 'Imprimante : ', 'Impresora: '],
    'Elke printer (18 × 18 cm)': ['Any printer (18 × 18 cm)', 'Jeder Drucker (18 × 18 cm)', 'Toute imprimante (18 × 18 cm)', 'Cualquier impresora (18 × 18 cm)'],
    'Eigen printer': ['Own printer', 'Eigener Drucker', 'Imprimante perso', 'Impresora propia'],
    'Mijn ontwerp': ['My design', 'Mein Design', 'Ma création', 'Mi diseño'],
    'Kies een kleur': ['Choose a colour', 'Wähle eine Farbe', 'Choisis une couleur', 'Elige un color'],
    'Kleuren: ': ['Colours: ', 'Farben: ', 'Couleurs : ', 'Colores: '],
    'Er staat nog niets om te printen': ['There is nothing to print yet', 'Es gibt noch nichts zu drucken', "Il n'y a encore rien à imprimer", 'Todavía no hay nada que imprimir'],
    'De printer print in de kleuren van je ontwerp.': ['The printer prints in the colours of your design.', 'Der Drucker druckt in den Farben deines Designs.', "L'imprimante imprime dans les couleurs de ta création.", 'La impresora imprime con los colores de tu diseño.'],
    // de standaardkleuren van de klas
    'wit': ['white', 'weiß', 'blanc', 'blanco'],
    'zwart': ['black', 'schwarz', 'noir', 'negro'],
    'rood': ['red', 'rot', 'rouge', 'rojo'],
    'blauw': ['blue', 'blau', 'bleu', 'azul'],
    'kleur ': ['colour ', 'Farbe ', 'couleur ', 'color '],
    // vormen: basis
    'Blok': ['Box', 'Würfel', 'Cube', 'Cubo'],
    'Cilinder': ['Cylinder', 'Zylinder', 'Cylindre', 'Cilindro'],
    'Bol': ['Sphere', 'Kugel', 'Sphère', 'Esfera'],
    'Kegel': ['Cone', 'Kegel', 'Cône', 'Cono'],
    'Gat (blok)': ['Box hole', 'Loch (Würfel)', 'Trou (cube)', 'Agujero (cubo)'],
    'Gat (rond)': ['Cylinder hole', 'Loch (rund)', 'Trou (rond)', 'Agujero (redondo)'],
    'Hart': ['Heart', 'Herz', 'Cœur', 'Corazón'],
    'Ster': ['Star', 'Stern', 'Étoile', 'Estrella'],
    'Dak': ['Roof', 'Dach', 'Toit', 'Tejado'],
    'Piramide': ['Pyramid', 'Pyramide', 'Pyramide', 'Pirámide'],
    'Halve bol': ['Half sphere', 'Halbkugel', 'Demi-sphère', 'Media esfera'],
    'Buis': ['Tube', 'Rohr', 'Tube', 'Tubo'],
    'Ring': ['Ring', 'Ring', 'Anneau', 'Anillo'],
    'Donut': ['Torus', 'Donut', 'Donut', 'Dónut'],
    'Wig': ['Wedge', 'Keil', 'Coin', 'Cuña'],
    'Veelhoek': ['Polygon', 'Vieleck', 'Polygone', 'Polígono'],
    'Rond dak': ['Round roof', 'Runddach', 'Toit rond', 'Tejado redondo'],
    // vormen: de rest van DabbleCAD
    'Bakje': ['Box shell', 'Schale', 'Barquette', 'Bandeja'],
    'Paraboloïde': ['Paraboloid', 'Paraboloid', 'Paraboloïde', 'Paraboloide'],
    'Twintigvlak': ['Icosahedron', 'Zwanzigflächner', 'Icosaèdre', 'Icosaedro'],
    'Diamant': ['Diamond', 'Diamant', 'Diamant', 'Diamante'],
    'Twaalfvlak': ['Dodecahedron', 'Zwölfflächner', 'Dodécaèdre', 'Dodecaedro'],
    'Achtvlak': ['Octahedron', 'Achtflächner', 'Octaèdre', 'Octaedro'],
    'Viervlak': ['Tetrahedron', 'Vierflächner', 'Tétraèdre', 'Tetraedro'],
    'Capsule': ['Capsule', 'Kapsel', 'Capsule', 'Cápsula'],
    'Ruitprisma': ['Diamond prism', 'Rautenprisma', 'Prisme losange', 'Prisma de rombo'],
    'Ei': ['Egg', 'Ei', 'Œuf', 'Huevo'],
    'Kom': ['Bowl', 'Schüssel', 'Bol', 'Cuenco'],
    'Beker': ['Cup', 'Becher', 'Gobelet', 'Vaso'],
    'Open doos': ['Open box', 'Offene Kiste', 'Boîte ouverte', 'Caja abierta'],
    'Veer': ['Spring', 'Feder', 'Ressort', 'Muelle'],
    'Knoop': ['Torus knot', 'Knoten', 'Nœud', 'Nudo'],
    'Ster met 6 punten': ['6-point star', 'Stern mit 6 Zacken', 'Étoile à 6 branches', 'Estrella de 6 puntas'],
    'Zon': ['Burst', 'Sonne', 'Soleil', 'Sol'],
    'Zeshoek': ['Hexagonal prism', 'Sechseck', 'Hexagone', 'Hexágono'],
    'Driehoek': ['Triangular prism', 'Dreieck', 'Triangle', 'Triángulo'],
    'Afgeknotte kegel': ['Truncated cone', 'Kegelstumpf', 'Cône tronqué', 'Cono truncado'],
    'Rond blok': ['Rounded box', 'Runder Würfel', 'Cube arrondi', 'Cubo redondeado'],
    'Ronde cilinder': ['Rounded cylinder', 'Runder Zylinder', 'Cylindre arrondi', 'Cilindro redondeado'],
    'Pijl': ['Arrow', 'Pfeil', 'Flèche', 'Flecha'],
    'Plus': ['Plus', 'Plus', 'Plus', 'Más'],
    'Maan': ['Moon', 'Mond', 'Lune', 'Luna'],
    'Bliksem': ['Lightning', 'Blitz', 'Éclair', 'Rayo'],
    'Druppel': ['Drop', 'Tropfen', 'Goutte', 'Gota'],
    'Tekstballon': ['Speech bubble', 'Sprechblase', 'Bulle', 'Bocadillo'],
    'Sleuf': ['Rounded slot', 'Schlitz', 'Fente', 'Ranura'],
    'Trapezium': ['Trapezoid', 'Trapez', 'Trapèze', 'Trapecio'],
    'Parallellogram': ['Parallelogram', 'Parallelogramm', 'Parallélogramme', 'Paralelogramo'],
    'Halve cirkel': ['Semicircle', 'Halbkreis', 'Demi-cercle', 'Semicírculo'],
    'Kwart cirkel': ['Quarter circle', 'Viertelkreis', 'Quart de cercle', 'Cuarto de círculo'],
    'Tandwiel': ['Gear', 'Zahnrad', 'Roue dentée', 'Engranaje'],
    'Moer (plat)': ['Hex nut', 'Mutter (flach)', 'Écrou (plat)', 'Tuerca (plana)'],
    'Sluitring': ['Washer', 'Unterlegscheibe', 'Rondelle', 'Arandela'],
    'Trap': ['Stairs', 'Treppe', 'Escalier', 'Escalera'],
    'Boog': ['Arch', 'Bogen', 'Arche', 'Arco'],
    'L-profiel': ['L bracket', 'L-Profil', 'Profilé en L', 'Perfil en L'],
    'U-profiel': ['U channel', 'U-Profil', 'Profilé en U', 'Perfil en U'],
    'T-profiel': ['T beam', 'T-Profil', 'Profilé en T', 'Perfil en T'],
    'I-profiel': ['I beam', 'I-Profil', 'Profilé en I', 'Perfil en I'],
    'Z-profiel': ['Z profile', 'Z-Profil', 'Profilé en Z', 'Perfil en Z'],
    'Bout': ['Bolt', 'Schraube', 'Vis', 'Tornillo'],
    'Moer': ['Nut', 'Mutter', 'Écrou', 'Tuerca'],
    'Afstandsbus': ['Standoff', 'Abstandshalter', 'Entretoise', 'Separador'],
    'Scharnier': ['Hinge', 'Scharnier', 'Charnière', 'Bisagra'],
    'Klikclip': ['Snap clip', 'Klick-Clip', 'Clip à pression', 'Clip a presión'],
    'Doos met deksel': ['Box with lid', 'Kiste mit Deckel', 'Boîte avec couvercle', 'Caja con tapa'],
    'Tandwiel op maat': ['Custom gear', 'Zahnrad nach Maß', 'Roue dentée sur mesure', 'Engranaje a medida'],
    'Tandheugel': ['Gear rack', 'Zahnstange', 'Crémaillère', 'Cremallera'],
    'Rasterbakje': ['Grid bin', 'Rasterkästchen', 'Bac à grille', 'Cajita de rejilla'],
    'Rasterplaat': ['Grid base', 'Rasterplatte', 'Plaque à grille', 'Placa de rejilla'],
    'Draaiknop': ['Knob', 'Drehknopf', 'Bouton rotatif', 'Botón giratorio'],
    'Hoeksteun': ['Bracket', 'Winkel', 'Équerre', 'Escuadra'],
    'Honingraat': ['Vent panel', 'Wabenmuster', 'Nid d’abeilles', 'Panal'],
    'Schroefgat': ['Screw hole', 'Schraubenloch', 'Trou de vis', 'Agujero de tornillo'],
    'Riemschijf': ['Pulley', 'Riemenscheibe', 'Poulie', 'Polea'],
    'Spiraalveer': ['Coil spring', 'Spiralfeder', 'Ressort en spirale', 'Muelle en espiral'],
    'Projectdoos': ['Enclosure', 'Gehäuse', 'Boîtier', 'Caja de proyecto'],
    'Wandhaak': ['Wall hook', 'Wandhaken', 'Crochet mural', 'Gancho de pared'],
    'Kabelclip': ['Cable clip', 'Kabelclip', 'Clip à câble', 'Clip para cables'],
    'Vaas': ['Vase', 'Vase', 'Vase', 'Jarrón'],
    'Bout en moer': ['Bolt and nut', 'Schraube und Mutter', 'Vis et écrou', 'Tornillo y tuerca'],
    'Dobbelsteen': ['Dice', 'Spielwürfel', 'Dé', 'Dado'],
    'Mok': ['Mug', 'Tasse', 'Tasse', 'Taza'],
    'Naambordje': ['Name tag', 'Namensschild', 'Porte-nom', 'Placa con nombre'],
    'Huis': ['House', 'Haus', 'Maison', 'Casa'],
    'Tafel': ['Table', 'Tisch', 'Table', 'Mesa'],
    'Raket': ['Rocket', 'Rakete', 'Fusée', 'Cohete'],
    'Sleutelhanger': ['Key tag', 'Schlüsselanhänger', 'Porte-clés', 'Llavero'],
    'Sneeuwpop': ['Snowman', 'Schneemann', 'Bonhomme de neige', 'Muñeco de nieve'],
    'Eigen vorm tekenen': ['Draw your own shape', 'Eigene Form zeichnen', 'Dessiner ta forme', 'Dibujar tu forma'],
    // soortnamen (vormpaneel, statusbalk)
    'Groep': ['Group', 'Gruppe', 'Groupe', 'Grupo'],
    'Profiel': ['Profile', 'Profil', 'Profilé', 'Perfil'],
    'Vlakke vorm': ['Flat shape', 'Flache Form', 'Forme plate', 'Forma plana'],
    'Eigen vorm': ['Own shape', 'Eigene Form', 'Forme perso', 'Forma propia'],
    'Ingeladen vorm': ['Imported shape', 'Geladene Form', 'Forme importée', 'Forma importada'],
  };
  /** Een eigen tekst in de taal: de taal zelf, anders Engels, anders Nederlands. Wat ontbreekt staat in MIST (test). */
  var MIST = {};
  var L = function (s) {
    if (NL) return s;
    var r = TEKST[s];
    if (!r) MIST[s] = 1;
    return (r && (r[KOLOM] || r[0])) || s;
  };
  /** Een vormnaam: in het Engels die van DabbleCAD zelf (null), anders uit TEKST. */
  var vormNaam = function (s) { return EN || !s ? null : L(s); };
  /** Een getal met een komma (nl, de, fr, es) of een punt (en). */
  var getal = function (x) { var s = String(Math.round(x * 10) / 10); return EN ? s : s.replace('.', ','); };
  /* De meldingen van de printcontrole, met getallen erin: [nl, en, de, fr, es]. */
  var MELDING = {
    leeg: [
      function () { return 'Er is nog niets om te printen. Sleep eerst een vorm op het werkvlak.'; },
      function () { return 'There is nothing to print yet. First drag a shape onto the workplane.'; },
      function () { return 'Es gibt noch nichts zu drucken. Zieh zuerst eine Form auf die Arbeitsebene.'; },
      function () { return "Il n'y a encore rien à imprimer. Fais d'abord glisser une forme sur le plan de travail."; },
      function () { return 'Todavía no hay nada que imprimir. Primero arrastra una forma al plano de trabajo.'; },
    ],
    zweeft: [
      function () { return 'Je ontwerp zweeft boven de plaat. Kies Neerzetten, dan zakt het naar beneden.'; },
      function () { return 'Your design floats above the plate. Choose Drop and it moves down.'; },
      function () { return 'Dein Design schwebt über der Platte. Wähle Absetzen, dann sinkt es nach unten.'; },
      function () { return 'Ta création flotte au-dessus du plateau. Choisis Poser et elle descend.'; },
      function () { return 'Tu diseño flota sobre la placa. Elige Apoyar y bajará.'; },
    ],
    onder: [
      function () { return 'Een stuk zit onder de plaat. Kies Neerzetten, dan staat alles erop.'; },
      function () { return 'A part is below the plate. Choose Drop and everything stands on it.'; },
      function () { return 'Ein Teil ist unter der Platte. Wähle Absetzen, dann steht alles darauf.'; },
      function () { return 'Une partie est sous le plateau. Choisis Poser et tout sera dessus.'; },
      function () { return 'Una parte está debajo de la placa. Elige Apoyar y todo quedará encima.'; },
    ],
    los: [
      function () { return 'Een deel hangt in de lucht. Zet het op de plaat, of laat het een ander deel raken.'; },
      function () { return 'A part is hanging in the air. Put it on the plate, or let it touch another part.'; },
      function () { return 'Ein Teil hängt in der Luft. Stell es auf die Platte oder lass es ein anderes Teil berühren.'; },
      function () { return "Une partie flotte en l'air. Pose-la sur le plateau ou fais-lui toucher une autre partie."; },
      function () { return 'Una parte está en el aire. Ponla sobre la placa o haz que toque otra parte.'; },
    ],
    dun: [
      function (m) { return 'Een stuk is dunner dan ' + m.min + ' mm. Dat breekt snel. Maak het wat dikker.'; },
      function (m) { return 'A part is thinner than ' + m.min + ' mm. That breaks easily. Make it a bit thicker.'; },
      function (m) { return 'Ein Teil ist dünner als ' + m.min + ' mm. Das bricht schnell. Mach es etwas dicker.'; },
      function (m) { return 'Une partie fait moins de ' + m.min + ' mm. Ça casse vite. Rends-la un peu plus épaisse.'; },
      function (m) { return 'Una parte mide menos de ' + m.min + ' mm. Se rompe fácilmente. Hazla un poco más gruesa.'; },
    ],
    overhang: [
      function () { return 'Een stuk hangt schuin naar buiten. De printer heeft daar steun nodig. Vraag je leerkracht.'; },
      function () { return 'A part sticks out at an angle. The printer needs support there. Ask your teacher.'; },
      function () { return 'Ein Teil steht schräg nach außen. Der Drucker braucht dort eine Stütze. Frag deine Lehrkraft.'; },
      function () { return "Une partie dépasse en biais. L'imprimante a besoin d'un support à cet endroit. Demande à ton enseignant."; },
      function () { return 'Una parte sobresale inclinada. La impresora necesita un soporte ahí. Pregunta a tu profe.'; },
    ],
    teGroot: [
      function (m) { return 'Je ontwerp is te groot voor de printer. Het mag hooguit ' + m.x + ' bij ' + m.y + ' cm zijn en ' + m.z + ' cm hoog.' + (m.nu ? ' Nu is het ' + m.nu[0] + ' bij ' + m.nu[1] + ' cm en ' + m.nu[2] + ' cm hoog.' : ''); },
      function (m) { return 'Your design is too big for the printer. It may be at most ' + m.x + ' by ' + m.y + ' cm and ' + m.z + ' cm high.' + (m.nu ? ' Now it is ' + m.nu[0] + ' by ' + m.nu[1] + ' cm and ' + m.nu[2] + ' cm high.' : ''); },
      function (m) { return 'Dein Design ist zu groß für den Drucker. Es darf höchstens ' + m.x + ' mal ' + m.y + ' cm groß und ' + m.z + ' cm hoch sein.' + (m.nu ? ' Jetzt ist es ' + m.nu[0] + ' mal ' + m.nu[1] + ' cm groß und ' + m.nu[2] + ' cm hoch.' : ''); },
      function (m) { return "Ta création est trop grande pour l'imprimante. Elle peut faire au maximum " + m.x + ' sur ' + m.y + ' cm et ' + m.z + ' cm de haut.' + (m.nu ? ' Là, elle fait ' + m.nu[0] + ' sur ' + m.nu[1] + ' cm et ' + m.nu[2] + ' cm de haut.' : ''); },
      function (m) { return 'Tu diseño es demasiado grande para la impresora. Puede medir como mucho ' + m.x + ' por ' + m.y + ' cm y ' + m.z + ' cm de alto.' + (m.nu ? ' Ahora mide ' + m.nu[0] + ' por ' + m.nu[1] + ' cm y ' + m.nu[2] + ' cm de alto.' : ''); },
    ],
    open: [
      function () { return 'Een vorm is niet helemaal dicht. Haal hem weg en maak hem opnieuw.'; },
      function () { return 'A shape is not completely closed. Delete it and make it again.'; },
      function () { return 'Eine Form ist nicht ganz geschlossen. Lösch sie und mach sie neu.'; },
      function () { return "Une forme n'est pas complètement fermée. Supprime-la et refais-la."; },
      function () { return 'Una forma no está del todo cerrada. Bórrala y hazla otra vez.'; },
    ],
  };
  var MELDING_KOLOM = { nl: 0, en: 1, de: 2, fr: 3, es: 4 }[TAAL];
  var melding = function (code, m) { var r = MELDING[code]; return (r[MELDING_KOLOM] || r[1])(m || {}); };
  /* De taal op de pagina zelf: <html lang>, de titel en het laadscherm. */
  document.documentElement.lang = TAAL;
  document.title = L('3D-ontwerpen');
  document.addEventListener('DOMContentLoaded', function () {
    var logo = document.querySelector('.boot-logo'), sub = document.querySelector('.boot-sub');
    if (logo) logo.textContent = L('3D-ontwerpen');
    if (sub) sub.textContent = L('Even laden…');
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
   * Wie het printbestand maakt (13-12-2026, besluit eigenaar): 'zelf' (los geopend, de openbare editor: het kind bewaart
   * het 3MF/STL) of 'leerkracht' (in de klas: het kind stuurt het ontwerp naar de leerkracht, gebeurtenis `insturen`).
   * Het ontwerpbestand (.dabble) bewaren mag altijd.
   */
  var PRINTEN = 'zelf';
  /* In de app met een galerij (15-12-2026): Bestand › Open uit Mijn werk… meldt `open-eigen`, de app toont de lijst. */
  var EIGEN_WERK = false;

  /*
   * De kleuren van de klas: de filamenten die de leerkracht heeft (in de AMS, CFS of MMU, of op de plank). In het
   * printbestand is filament n = de n-de kleur van deze lijst (Bambu Studio: extruder n).
   */
  var STANDAARD_FILAMENTEN = [{ naam: L('wit'), kleur: '#FFFFFF' }, { naam: L('zwart'), kleur: '#1A1A1A' }, { naam: L('rood'), kleur: '#E53935' }, { naam: L('blauw'), kleur: '#1E88E5' }];
  var MAX_FILAMENTEN = 16;
  var FILAMENTEN = STANDAARD_FILAMENTEN.slice();
  function zetFilamenten(lijst) {
    var goed = (Array.isArray(lijst) ? lijst : []).filter(function (f) { return f && /^#?[0-9a-f]{6}$/i.test(String(f.kleur || '')); }).slice(0, MAX_FILAMENTEN)
      .map(function (f, i) { var k = String(f.kleur); return { naam: String(f.naam || L('kleur ') + (i + 1)).slice(0, 24), kleur: '#' + k.replace('#', '').toUpperCase() }; });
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
  /*
   * Drie niveaus (21-12-2026, de eigenaar): basis, verder (lagen, werkvlak op een vorm, liniaal, raster, binnenin
   * kijken) en gevorderd. Een les zet het niveau vast; bij vrij gebruik kiest het kind het zelf, boven in beeld.
   */
  var NIVEAUS = [['basis', 'Basis'], ['verder', 'Verder'], ['gevorderd', 'Gevorderd']];
  var isNiveau = function (m) { return NIVEAUS.some(function (n) { return n[0] === m; }); };
  var bewaardNiveau = function () { try { var m = localStorage.getItem('ontwerp.modus'); return isNiveau(m) ? m : null; } catch (e) { return null; } };
  if (los) modus = bewaardNiveau() || modus;
  try { var m = new URLSearchParams(location.search).get('modus'); if (isNiveau(m)) modus = m; } catch (e) { /* oud */ }
  var gevorderd = function () { return modus === 'gevorderd'; };
  var verder = function () { return modus !== 'basis'; };
  /* Een werkvlak kiezen en daar met Neerzetten (D) een vorm op zetten, zoals in Tinkercad: bij vrij gebruik op elk
     niveau (22-12-2026, de eigenaar), in een les vanaf Verder. */
  var werkvlakMag = function () { return verder() || (!modusVast && !beperkt); };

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
  /* Schetsen ook in de stand Basis bij vrij bouwen (18-12-2026, de eigenaar: "in de vrij bouwen editor van leerlingen
     ontbreekt de zelf een vorm tekenen"): `instellingen.schetsen`. */
  var SCHETSEN = false;
  var schetsMag = function () { return gevorderd() || SCHETSEN; };
  var mag = function (e) { return !(NIET[e.id] && !(schetsMag() && e.id === 'sketch')) && (!e.special || (schetsMag() && e.special === 'sketch')); };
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
    if (EN) return null; /* DabbleCAD noemt ze zelf, in het Engels */
    if (n.type === 'group') return L('Groep');
    if (n.hole && (n.kind === 'box' || n.kind === 'cylinder')) return L(n.kind === 'box' ? 'Gat (blok)' : 'Gat (rond)');
    /* de onderdelen op maat (bout, scharnier, …) hebben de soort van hun catalogus-id zonder 'gen-' */
    return vormNaam(SOORT[n.kind] || NAMEN['gen-' + n.kind]);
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
   * verbergen en hernoemen (die laatste vier horen bij Verder). Losse scheidingslijnen ruimen we op.
   */
  /* Op de Engelse tekst (ENGELS: vertaald → Engels), zodat het in elke taal werkt. */
  var MEER_MAG = ['Lay flat on a face…', 'Bend, twist or taper…', 'Paste here'];
  /* Vlakken kiezen opent het boetseerpaneel (Engels, met veel knoppen): niet voor kinderen. */
  var MENU_WEG_TEKST = ['Select faces'];
  var MENU_WEG = { mesh: 1, star: 1, stats: 1, bundle: 1, select: 0 };
  var MENU_VERDER = { eyeOff: 1, pencil: 1 };
  function menu(items) {
    var uit = [];
    items.forEach(function (it) {
      if (!it) return;
      if (it === 'sep') { if (uit.length && uit[uit.length - 1] !== 'sep') uit.push('sep'); return; }
      if (it.icon && (MENU_WEG[it.icon] || (MENU_VERDER[it.icon] && !verder()) || (it.icon === 'workplane' && !werkvlakMag()))) return;
      if (!verder() && (it.shortcut === 'T' || it.shortcut === 'Ctrl+Shift+H')) return;
      /* Uit Meer gereedschap alleen wat vertaald is (de rest opent Engelse vensters). */
      var en = ENGELS[it.label] || it.label;
      if (/…$/.test(it.label || '') && MEER_MAG.indexOf(en) < 0 && it.icon !== 'pencil') return;
      if (MENU_WEG_TEKST.indexOf(en) >= 0) return;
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
    /* Vanaf Verder: r liniaal, w werkvlak, c op een vorm zetten, x binnenin kijken. Verbergen (Ctrl+H) kan alleen als
       het kind het ook weer terug kan vinden, in Lagen. */
    if (!mod && k === 'w' && werkvlakMag()) return;
    if (!mod && verder() && ['r', 'c', 'x'].indexOf(k) >= 0) return;
    if (mod && k === 'h' && verder()) return;
    if ((mod && ['k', 'o', 'e', 'n', 'p', ',', 'h'].indexOf(k) >= 0) || (!tekstveld && !mod && ['?', 'x', 'u', 'n', 'r', 'w', 'c', 'i', 'b'].indexOf(k) >= 0)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);

  var app = null, lib = null, wachtrij = [], wijzigLuisteraars = [];

  var catalogus = [];
  var metNaam = function (e) { var n = vormNaam(NAAM[e.id]); return n ? Object.assign({}, e, { name: n }) : e; };
  /** De vormen in het paneel: in een les de vormen van de les, anders die van de gekozen categorie. */
  function vormen(cat, categorie) {
    catalogus = cat;
    var per = {};
    cat.forEach(function (e) { per[e.id] = e; });
    if (beperkt) return beperkt.filter(function (id) { return per[id]; }).map(function (id) { return metNaam(per[id]); });
    if (!categorie || categorie === 'basic') {
      var basis = VORMEN.filter(function (v) { return per[v[0]]; }).map(function (v) { return metNaam(per[v[0]]); });
      return schetsMag() && per.sketch ? [metNaam(per.sketch)].concat(basis) : basis;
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
    toonKiezer();
    return { vormen: (beperkt || VORMEN.map(function (v) { return v[0]; })).slice() };
  }

  function categorieen() {
    return CATS.map(function (c) { return { id: c[0], name: L(c[1]) }; });
  }

  /** Instellingen van de leerkracht: {printer: id | {naam, x, y, z}, bestand: '3mf' | 'stl', modus, filamenten: [{naam, kleur}], printen: 'leerkracht' | 'zelf', schetsen: bool}. */
  function instellingen(i) {
    i = i || {};
    if (i.filamenten) zetFilamenten(i.filamenten);
    if (i.printer) { kiesPrinter(i.printer); vastGezet = true; }
    if (i.bestand === 'stl' || i.bestand === '3mf') BESTAND = i.bestand;
    if (isNiveau(i.modus)) zetModus(i.modus, true);
    if (i.printen === 'leerkracht' || i.printen === 'zelf') PRINTEN = i.printen;
    if (typeof i.eigenWerk === 'boolean') EIGEN_WERK = i.eigenWerk;
    if (typeof i.schetsen === 'boolean') { SCHETSEN = i.schetsen; if (app && app.shapes) app.shapes.render(); }
    return { printer: Object.assign({}, printer), bestand: BESTAND, modus: modus, printen: PRINTEN, printers: PRINTERS.map(function (p) { return Object.assign({}, p); }), filamenten: FILAMENTEN.map(function (f) { return Object.assign({}, f); }) };
  }

  /* ------------------------------------------------------------------ wat weg mag */
  var GEREEDSCHAP = ['duplicate', 'delete', 'undo', 'redo', 'drop', 'group', 'ungroup', 'align', 'mirror'];
  var GEREEDSCHAP_VERDER = ['outliner', 'section', 'cruise'];
  var GEREEDSCHAP_GEVORDERD = ['intersect', 'pattern', 'more', 'measure'];

  /** Alles tonen: alleen als er iets verborgen is, op elk niveau (anders raakt een vorm zoek). */
  function werkToonAlles() {
    if (app && app.btn && app.btn.showall) app.btn.showall.classList.toggle('kind-weg', !aantalVerborgen());
  }
  function aantalVerborgen() { return app.editor.doc.nodes.filter(function (n) { return n.hidden; }).length; }

  /** Wat bij een hoger niveau hoort, gaat uit als het kind (of een les) naar Basis gaat. */
  function hulpUit() {
    if (verder() || !app || !app.editor) return;
    if (app.outliner && app.outliner.classList.contains('open')) app.toggleOutliner();
    if (app.section && app.section.on) app.section.set(false);
    if (app.editor.cruise) { app.editor.cruise = false; app.editor.emit('tool'); }
    if (app.editor.tool === 'ruler') app.editor.setTool('select');
    if (app.editor.ruler) { app.editor.ruler = null; app.gizmo.refresh(); }
    app._updateBanner();
  }

  /**
   * Vrij gebruik of een les? Een les stuurt altijd `beperk` mee (ook leeg) en houdt zijn eigen niveau; zonder `beperk`
   * is het vrij, en dan gaat de keuze van het kind voor op het niveau waarmee de app begint. `instellingen.niveaus`
   * (true of false) gaat voor.
   */
  function vrijGebruik(isVrij, i) {
    var kies = i && typeof i.niveaus === 'boolean' ? i.niveaus : isVrij;
    if (kies) zetModus(bewaardNiveau() || (i && isNiveau(i.modus) ? i.modus : modus), true);
    else if (!(i && isNiveau(i.modus))) zetModus('basis', true);
    modusVast = !kies;
    toonKiezer();
  }
  function toonKiezer() {
    document.documentElement.classList.toggle('kind-werkvlak', werkvlakMag());
    if (!werkvlakMag() && app && app.editor) {
      if (app.editor.tool === 'workplane') app.editor.setTool('select');
      if (app.editor.hasFrame) app.editor.setFrame(null);
    }
    var k = document.querySelector('.kind-niveau');
    if (!k) return;
    k.hidden = modusVast || !!beperkt;
    k.value = modus;
  }

  /** Basis, Verder of Gevorderd: het gereedschap, het vormpaneel en de vormen. */
  function zetModus(m, vast) {
    if (!isNiveau(m)) return modus;
    modus = m;
    if (vast) modusVast = true;
    document.documentElement.classList.toggle('kind-gevorderd', gevorderd());
    document.documentElement.classList.toggle('kind-verder', verder());
    if (app && app.btn) {
      Object.keys(app.btn).forEach(function (id) {
        var aan = GEREEDSCHAP.indexOf(id) >= 0 || (verder() && GEREEDSCHAP_VERDER.indexOf(id) >= 0) || (gevorderd() && GEREEDSCHAP_GEVORDERD.indexOf(id) >= 0);
        app.btn[id].classList.toggle('kind-weg', !aan);
      });
      if (app.shapes) app.shapes.render();
      if (app.inspector && app.inspector.render) app.inspector.render();
      hulpUit();
      werkToonAlles();
    }
    toonKiezer();
    return modus;
  }

  function ruimOp() {
    document.documentElement.classList.add('ontwerp-kind');
    zetModus(modus);
    var namen = { duplicate: 'Kopie', delete: 'Weg', drop: 'Neerzetten', group: 'Samenvoegen', ungroup: 'Uit elkaar', align: 'Uitlijnen', mirror: 'Spiegelen', intersect: 'Overlap', pattern: 'Patroon', more: 'Meer', measure: 'Meten', outliner: 'Lagen', section: 'Binnenin kijken', cruise: 'Op een vorm', showall: 'Alles tonen' };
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
      var kn = document.createElement('select');
      kn.className = 'kind-niveau';
      kn.setAttribute('data-qa', 'kind-niveau');
      kn.setAttribute('aria-label', L('Niveau'));
      kn.title = L('Niveau');
      NIVEAUS.forEach(function (n) { var o = document.createElement('option'); o.value = n[0]; o.textContent = L(n[1]); kn.appendChild(o); });
      kn.addEventListener('change', function () {
        zetModus(kn.value);
        /* Alleen wat het kind zelf koos, onthouden we. */
        try { localStorage.setItem('ontwerp.modus', modus); } catch (e) { /* geen opslag */ }
        kn.blur();
      });
      bar.appendChild(kn);
      bar.appendChild(bk);
      toonKiezer();
    }
    app.editor.on('doc', werkToonAlles);
    app.editor.on('selection', werkToonAlles);
    /* Naar de printer staat sinds 15-12-2026 in het menu Bestand, bij openen en bewaren (de eigenaar). */
    document.documentElement.classList.toggle('kind-in-app', !los);
    if (app.nameInput) app.nameInput.title = L('De naam van je ontwerp');
    document.title = L('3D-ontwerpen');
  }

  function printerUitleg() {
    return PRINTEN === 'leerkracht' ? 'Controleer je ontwerp en stuur het naar je leerkracht' : 'Controleer je ontwerp en bewaar het als bestand voor de 3D-printer';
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
      if (extra && extra.qa) b.setAttribute('data-qa', extra.qa);
      b.addEventListener('click', function () { m.remove(); doe(); });
      m.appendChild(b);
    };
    var lijn = function () { var l = document.createElement('hr'); m.appendChild(l); };
    item('Naar de printer…', naarDePrinter, { uitleg: printerUitleg(), qa: 'kind-printer' });
    lijn();
    if (los) item('Nieuw ontwerp', nieuwOntwerp);
    if (EIGEN_WERK) item('Open uit Mijn werk…', function () { melden('open-eigen', {}); }, { uitleg: 'Je ontwerpen die vanzelf bewaard zijn', qa: 'kind-open-eigen' });
    item('Open een ontwerp…', openOntwerp, { uitleg: 'Een bestand dat eindigt op .dabble' });
    item('Bewaar als bestand', bewaarOntwerp, { uitleg: 'Om mee te nemen of door te sturen' });
    item('Voeg een 3D-model toe…', voegModelToe, { uitleg: 'STL, 3MF of OBJ' });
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
    var mm = getal;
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
    var n = (app.editor.doc.name || L('Mijn ontwerp')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return (n || 'ontwerp') + '.' + BESTAND;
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

  /* ------------------------------------------------------------------ plaatje voor de galerij */
  /*
   * Een klein beeld van het ontwerp (13-12-2026) voor de galerij van de app: brugbericht `plaatje`. Een eigen
   * renderer, los van het werkvlak: alleen de massieve vormen (geen raster, plaat, gaten of knoppen), in een vaste
   * schuine kijkhoek (zoals de tegels in het vormpaneel), op een lichte achtergrond. Het resultaat is een data-URL
   * (webp, anders jpeg) van hooguit `max` tekens: eerst de kwaliteit omlaag, dan kleiner.
   */
  var PLAATJE_MAX = 4000;
  var plaatjeR = null;
  function plaatje(opt) {
    opt = opt || {};
    var T = lib.THREE;
    var breed = Math.max(32, Math.min(640, Math.round(Number(opt.breed) || 160)));
    var hoog = Math.max(24, Math.min(480, Math.round(Number(opt.hoog) || 120)));
    var max = Math.max(500, Math.min(PLAATJE_MAX, Number(opt.max) || PLAATJE_MAX));
    var kwaliteit = Math.max(0.1, Math.min(0.95, Number(opt.kwaliteit) || 0.72));
    var R = 2; // twee keer zo groot renderen en verkleinen: zachte randen
    if (!plaatjeR) {
      plaatjeR = new T.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
      plaatjeR.setPixelRatio(1);
    }
    plaatjeR.setSize(breed * R, hoog * R, false);
    plaatjeR.setClearColor(0xe9eef4, 1);
    var scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0x8a8f99, 1.35));
    var licht = new T.DirectionalLight(0xffffff, 1.7);
    licht.position.set(-0.6, -1, 1.6);
    scene.add(licht);
    var mat = new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0.03, vertexColors: true, color: 0xffffff });
    var doos = new T.Box3(), geos = [];
    lijstVan(app.editor).forEach(function (n) {
      var g = lib.geometry.bakedWorldGeometry(n, true);
      geos.push(g);
      g.computeBoundingBox();
      doos.union(g.boundingBox);
      scene.add(new T.Mesh(g, mat));
    });
    if (doos.isEmpty()) doos.set(new T.Vector3(-20, -20, 0), new T.Vector3(20, 20, 20));
    var bol = doos.getBoundingSphere(new T.Sphere());
    var asp = breed / hoog;
    var cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, bol.radius * 8 + 50);
    cam.up.set(0, 0, 1);
    var richting = new T.Vector3(0.55, -0.95, 0.62).normalize();
    cam.position.copy(bol.center).addScaledVector(richting, bol.radius * 4 + 20);
    cam.lookAt(bol.center);
    cam.updateMatrixWorld(true);
    /* strak om de hoeken van de doos (in beeld), met een rand van 8% */
    var inv = cam.matrixWorldInverse, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    [doos.min, doos.max].forEach(function (a) { [doos.min, doos.max].forEach(function (b) { [doos.min, doos.max].forEach(function (c) {
      var v = new T.Vector3(a.x, b.y, c.z).applyMatrix4(inv);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }); }); });
    var mx = (x0 + x1) / 2, my = (y0 + y1) / 2, hw = Math.max((x1 - x0) / 2, ((y1 - y0) / 2) * asp, 1) * 1.08;
    cam.left = mx - hw; cam.right = mx + hw; cam.top = my + hw / asp; cam.bottom = my - hw / asp;
    cam.updateProjectionMatrix();
    plaatjeR.render(scene, cam);
    geos.forEach(function (g) { g.dispose(); });
    mat.dispose();
    /* verkleinen naar een 2D-canvas en inpakken tot het past */
    var c = document.createElement('canvas');
    var teken = function (w, h) {
      c.width = w; c.height = h;
      var ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(plaatjeR.domElement, 0, 0, w, h);
    };
    var w = breed, h = hoog, uit = null;
    for (var ronde = 0; ronde < 8 && !uit; ronde++) {
      teken(w, h);
      var webp = c.toDataURL('image/webp', 0.5).indexOf('data:image/webp') === 0;
      var mime = webp ? 'image/webp' : 'image/jpeg';
      for (var q = kwaliteit; q >= 0.2 && !uit; q -= 0.1) {
        var d = c.toDataURL(mime, q);
        if (d.length <= max) uit = d;
      }
      w = Math.max(24, Math.round(w * 0.8)); h = Math.max(18, Math.round(h * 0.8));
    }
    return { plaatje: uit, breed: c.width, hoog: c.height };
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
      if (k.qa) b.setAttribute('data-qa', k.qa);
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

  /** Een alinea met een eigen tekst (vertaald), of met `ruw` een tekst die al klaar is (melding, foutmelding). */
  function p(tekst, cls, ruw) {
    var el = document.createElement('p');
    el.textContent = ruw ? tekst : L(tekst);
    if (cls) el.className = cls;
    return el;
  }

  /** De printer in het venster: los geopend kiest het kind (of de leerkracht) hem hier; in de app staat hij vast. */
  function printerRegel() {
    var maat = function (x) { return getal(x / 10); };
    /* merknamen blijven zoals ze zijn; alleen 'Elke printer' en 'Eigen printer' zijn van ons */
    var tekst = function (q) { return (TEKST[q.naam] ? L(q.naam) : q.naam) + (q.id === 'standaard' ? '' : ' (' + maat(q.x) + ' × ' + maat(q.y) + ' cm)'); };
    if (vastGezet) return p(L('Printer: ') + tekst(printer), null, true);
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
    var lijst = c.regels.map(function (r) { return p(r.tekst, r.niveau === 'fout' ? 'kind-fout' : 'kind-letop', true); });
    /* Wat verborgen is, wordt niet geprint: dat hoort het kind te weten. */
    if (aantalVerborgen()) lijst.push(p('Er zijn vormen verborgen. Die worden niet geprint. Kies Alles tonen om ze terug te zien.', 'kind-letop'));
    var fix = c.regels.some(function (r) { return r.fix === 'drop'; });
    if (!c.ok) {
      venster('Nog niet te printen', lijst.concat(c.regels.some(function (r) { return r.code === 'te-groot'; }) ? [printerRegel()] : []), [
        fix ? { tekst: 'Neerzetten', hoofd: true, doe: function () {
          /* Op de printplaat, niet op een werkvlak dat het kind op een vorm koos. */
          app.editor.setFrame(null);
          app.editor.select(app.editor.doc.nodes.map(function (n) { return n.id; })); app.editor.dropToWorkplane(); } } : null,
        { tekst: 'Terug naar mijn ontwerp', hoofd: !fix },
      ].filter(Boolean));
      return;
    }
    var kl = gebruikteKleuren();
    var kleurRegel = kl.length ? p(L('Kleuren: ') + kl.map(function (k) { return k.naam; }).join(', '), null, true) : null;
    if (kleurRegel) {
      kleurRegel.className = 'kind-kleurregel';
      kl.forEach(function (k) { var v = document.createElement('span'); v.className = 'kind-stip'; v.style.background = k.kleur; v.title = k.naam; kleurRegel.appendChild(v); });
    }
    var maat = c.maat ? p(L('Grootte: ') + [c.maat[0], c.maat[1], c.maat[2]].map(function (x) { return getal(x / 10); }).join(' × ') + ' cm', null, true) : null;
    var titel = lijst.length ? 'Bijna goed' : 'Je ontwerp kan geprint worden';
    var regels = [maat, kleurRegel, printerRegel()].concat(lijst);
    if (PRINTEN === 'leerkracht') {
      /* In de klas print alleen de leerkracht: het kind stuurt het ontwerp, de app doet het echte insturen. */
      venster(titel, regels.concat([p('Stuur je ontwerp naar je leerkracht. Je leerkracht zet het op de 3D-printer.')]).filter(Boolean), [
        { tekst: 'Stuur naar je leerkracht', hoofd: true, qa: 'kind-insturen', doe: function () { melden('insturen', { naam: app.editor.doc.name || L('Mijn ontwerp') }); } },
        { tekst: 'Nog niet' },
      ]);
      return;
    }
    venster(titel, regels.concat([p('Je krijgt een bestand. Je leerkracht zet het op de 3D-printer.')]).filter(Boolean), [
      { tekst: 'Bewaar het bestand', hoofd: true, doe: async function () {
        try { var b = await printbestand(); bewaar(b); melden('geprint', { naam: b.naam }); } catch (e) { venster('Dat lukte niet', [p(String(e && e.message || e), null, true)], [{ tekst: 'Oké', hoofd: true }]); }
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
      verborgen: aantalVerborgen(),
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
    /* De app geeft een leeg ontwerp mee met de Nederlandse standaardnaam: in de taal van het kind. */
    if (!d.name || d.name === 'Mijn ontwerp') d.name = L('Mijn ontwerp');
    /* Een melding die nog wacht, hoort bij het vorige ontwerp. */
    clearTimeout(wachtGewijzigd);
    wachtGewijzigd = null;
    await app._loadDoc(d, 'les');
    zetWerkvlak();
    app.dirty = false;
    /* Een ander ontwerp: de doorsnede en het gereedschap van het vorige gaan uit. */
    if (app.section && app.section.on) app.section.set(false);
    werkToonAlles();
    return {};
  }

  var melder = null;
  function melden(soort, extra) { if (melder) melder(soort, extra || {}); }
  var wachtGewijzigd = null;
  function gewijzigd() {
    clearTimeout(wachtGewijzigd);
    wachtGewijzigd = setTimeout(meldGewijzigd, 600);
  }
  function meldGewijzigd() {
    clearTimeout(wachtGewijzigd);
    wachtGewijzigd = null;
    wijzigLuisteraars.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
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

  /**
   * "Laat zien waar" (markeer {palet}): de tegel van een vorm in het vormpaneel (catalogus-id, `cylinder-hole`) of een
   * knop (`knop.duplicate`) gloeit met een label. Geeft het element terug, of null als het niet in beeld te krijgen is.
   */
  function wijsElement(id) {
    if (!app || typeof id !== 'string') return null;
    if (id.indexOf('knop.') === 0) {
      var k = app.btn && app.btn[id.slice(5)];
      return k && !k.classList.contains('kind-weg') ? k : null;
    }
    var naam = vormNaam(NAAM[id]) || (catalogus.filter(function (e) { return e.id === id; })[0] || {}).name;
    if (!naam) return null;
    var tegels = Array.prototype.slice.call(document.querySelectorAll('.shape-tile'));
    var t = tegels.filter(function (x) { return x.getAttribute('aria-label') === naam; })[0];
    if (t) t.scrollIntoView({ block: 'nearest' });
    return t || null;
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
    ontwerpNaam: function () { return L('Mijn ontwerp'); },
    kleurNieuw: kleurNieuw,
    taal: TAAL,
    /* Voor de test: eigen teksten die in de gekozen taal ontbraken (sinds het laden). */
    mist: function () { return Object.keys(MIST); },
    api: {
      klaar: klaar,
      laad: laad,
      project: project,
      beperk: beperk,
      instellingen: instellingen,
      vrijGebruik: vrijGebruik,
      uitkomst: uitkomst,
      bewaarOntwerp: bewaarOntwerp,
      naarDePrinter: naarDePrinter,
      printbestand: printbestand,
      plaatje: plaatje,
      wijsElement: wijsElement,
      printen: function () { return PRINTEN; },
      opWijziging: function (f) { wijzigLuisteraars.push(f); },
      /* Een wachtende melding meteen sturen (Leerbrug `meldNu`). */
      meldNu: function () { if (wachtGewijzigd) meldGewijzigd(); },
      melder: function (f) { melder = f; },
      VORMEN: VORMEN.map(function (v) { return v[0]; }),
      alleVormen: function () { return alleIds(); },
      PRINTERS: PRINTERS,
    },
  };
})();
