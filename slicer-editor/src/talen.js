// De teksten van de slicer in de vijf talen van de app (22-12-2026). Per zin: [nl, en, de, fr, es].
//
// Welke taal: `?taal=` (of `?lang=`) in het adres; anders de site waar de slicer in staat (oefenen.app = nl,
// learnbits.app = en, üben.app = de, entrainer.app = fr, repasar.app = es); anders Nederlands. De app geeft de slicer
// geen taal mee en zet `no-referrer` op het iframe. Daarom kijkt de slicer bij het eerste bericht via Leerbrug nog eens
// naar de oorsprong van de app (`app.js › maakBrug`).
//
// Zonder browser te gebruiken (de test in Node): dan Nederlands. Een `{plekje}` wordt ingevuld; de test eist dat elke
// taal dezelfde plekjes heeft. Merknamen (AMS, Bambuddy, G-code, 3MF) blijven staan.
export const TALEN = ['nl', 'en', 'de', 'fr', 'es'];

export const T = {
  // de pagina (data-t in index.html)
  paginatitel: ['Slicer: printklaar maken', 'Slicer: get ready to print', 'Slicer: druckfertig machen', "Slicer : préparer l'impression", 'Slicer: preparar la impresión'],
  ontwerpen: ['Ontwerpen', 'Designs', 'Entwürfe', 'Créations', 'Diseños'],
  hulpLinks: ['Sleep een ontwerp naar de printplaat, of sleep hier 3MF- of STL-bestanden heen.', 'Drag a design onto the print plate, or drop 3MF or STL files here.', 'Zieh einen Entwurf auf die Druckplatte oder lege hier 3MF- oder STL-Dateien ab.', 'Faites glisser une création sur le plateau, ou déposez ici des fichiers 3MF ou STL.', 'Arrastra un diseño a la placa de impresión o suelta aquí archivos 3MF o STL.'],
  bestandenKiezen: ['Bestanden kiezen…', 'Choose files…', 'Dateien auswählen…', 'Choisir des fichiers…', 'Elegir archivos…'],
  printplaat: ['Printplaat', 'Print plate', 'Druckplatte', 'Plateau', 'Placa'],
  drieHulp: ['Bekijk de plaat van alle kanten: sleep om te draaien, scroll om te zoomen', 'See the plate from every side: drag to turn, scroll to zoom', 'Sieh dir die Platte von allen Seiten an: Ziehen dreht, Scrollen zoomt', 'Regardez le plateau de tous les côtés : glisser pour tourner, défiler pour zoomer', 'Mira la placa desde todos los lados: arrastra para girar, usa la rueda para acercar'],
  lagen: ['Lagen', 'Layers', 'Schichten', 'Couches', 'Capas'],
  plaatVanBoven: ['Printplaat van boven', 'Print plate from above', 'Druckplatte von oben', 'Plateau vu du dessus', 'Placa vista desde arriba'],
  draai: ['Draai', 'Turn', 'Drehen', 'Tourner', 'Girar'],
  draaiHulp: ['Draai een kwartslag (R)', 'Turn a quarter turn (R)', 'Um eine Vierteldrehung drehen (R)', "Tourner d'un quart de tour (R)", 'Girar un cuarto de vuelta (R)'],
  maat: ['Maat', 'Size', 'Größe', 'Taille', 'Tamaño'],
  maatHulp: ['Maak het ontwerp groter of kleiner; de verhoudingen blijven gelijk', 'Make the design bigger or smaller; the proportions stay the same', 'Mach den Entwurf größer oder kleiner; die Proportionen bleiben gleich', 'Agrandir ou réduire la création ; les proportions ne changent pas', 'Haz el diseño más grande o más pequeño; las proporciones no cambian'],
  pas: ['Laat passen', 'Make it fit', 'Einpassen', 'Adapter au plateau', 'Ajustar a la placa'],
  pasHulp: ['Zo groot als het op de plaat past', 'As big as the plate allows', 'So groß, wie es auf die Platte passt', 'Aussi grand que le plateau le permet', 'Tan grande como permita la placa'],
  eraf: ['Van de plaat', 'Remove from plate', 'Von der Platte nehmen', 'Retirer du plateau', 'Quitar de la placa'],
  erafHulp: ['Haal van de plaat (Delete)', 'Take it off the plate (Delete)', 'Von der Platte nehmen (Entf)', 'Retirer du plateau (Suppr)', 'Quitar de la placa (Supr)'],
  lagenBekijken: ['Lagen bekijken', 'View layers', 'Schichten ansehen', 'Voir les couches', 'Ver las capas'],
  lagenDrieHulp: ['Alle lagen tot hier, van alle kanten: sleep om te draaien', 'All layers up to here, from every side: drag to turn', 'Alle Schichten bis hier, von allen Seiten: Ziehen dreht', "Toutes les couches jusqu'ici, de tous les côtés : glisser pour tourner", 'Todas las capas hasta aquí, desde todos los lados: arrastra para girar'],
  vanBoven: ['Van boven', 'From above', 'Von oben', 'Vue du dessus', 'Desde arriba'],
  vanBovenHulp: ['Deze laag van boven, de lagen eronder licht', 'This layer from above, the layers below it faded', 'Diese Schicht von oben, die Schichten darunter blass', 'Cette couche vue du dessus, celles du dessous en clair', 'Esta capa desde arriba, las de debajo más claras'],
  laag: ['Laag', 'Layer', 'Schicht', 'Couche', 'Capa'],
  printerEnPrinten: ['Printer en printen', 'Printer and printing', 'Drucker und Drucken', 'Imprimante et impression', 'Impresora e impresión'],
  printer: ['Printer', 'Printer', 'Drucker', 'Imprimante', 'Impresora'],
  materiaal: ['Materiaal', 'Material', 'Material', 'Matériau', 'Material'],
  kwaliteit: ['Kwaliteit', 'Quality', 'Qualität', 'Qualité', 'Calidad'],
  standaard: ['Standaard', 'Standard', 'Standard', 'Standard', 'Estándar'],
  fijn: ['Fijn (trager)', 'Fine (slower)', 'Fein (langsamer)', 'Fine (plus lente)', 'Fina (más lenta)'],
  steun: ['Ondersteuning', 'Supports', 'Stützstruktur', 'Supports', 'Soportes'],
  rand: ['Rand (brim)', 'Brim', 'Rand (Brim)', 'Bordure (brim)', 'Borde (brim)'],
  kleuren: ['Kleuren', 'Colours', 'Farben', 'Couleurs', 'Colores'],
  filamentwisselaar: ['Filamentwisselaar', 'Filament changer', 'Filamentwechsler', 'Changeur de filament', 'Cambiador de filamento'],
  eenKleurKeuze: ['Print alles in één kleur', 'Print everything in one colour', 'Alles in einer Farbe drucken', "Tout imprimer d'une seule couleur", 'Imprimir todo en un solo color'],
  spoelInVulling: ['Spoelen in de vulling (minder afval)', 'Flush into the infill (less waste)', 'In die Füllung spülen (weniger Abfall)', 'Purger dans le remplissage (moins de déchets)', 'Purgar en el relleno (menos residuos)'],
  allesErop: ['Zet alles erop', 'Place everything', 'Alles auf die Platte', 'Tout placer', 'Colocar todo'],
  maakPrintklaar: ['Maak printklaar', 'Prepare for printing', 'Druckfertig machen', "Préparer l'impression", 'Preparar impresión'],
  printen: ['printen,', 'of printing,', 'Druckzeit,', "d'impression,", 'de impresión,'],
  vanPla: ['PLA', 'of PLA', 'PLA', 'de PLA', 'de PLA'],
  gcodeHulp: ['Een losse G-code print met de externe spoel; filament kiezen op de printer kan dan niet', 'A plain G-code file prints from the external spool; you cannot choose the filament on the printer', 'Eine reine G-Code-Datei druckt von der externen Spule; das Filament lässt sich dann nicht am Drucker wählen', "Un simple fichier G-code imprime avec la bobine externe ; on ne peut pas choisir le filament sur l'imprimante", 'Un archivo G-code suelto imprime con la bobina externa; no se puede elegir el filamento en la impresora'],
  gcodeBewaren: ['Alleen de G-code bewaren (zonder filament kiezen)', 'Save only the G-code (no choice of filament)', 'Nur den G-Code speichern (ohne Filamentauswahl)', 'Enregistrer seulement le G-code (sans choix du filament)', 'Guardar solo el G-code (sin elegir filamento)'],
  viaBambuddy: ['Stuur naar de printer via Bambuddy', 'Send to the printer through Bambuddy', 'Über Bambuddy an den Drucker senden', "Envoyer à l'imprimante avec Bambuddy", 'Enviar a la impresora con Bambuddy'],
  bronnen: ['Bronnen en licenties', 'Sources and licences', 'Quellen und Lizenzen', 'Sources et licences', 'Fuentes y licencias'],

  // printer en filamentwisselaar
  h2d: ['De H2D heeft twee spuitkoppen; die kan deze slicer nog niet uitrekenen. Bewaar het ontwerp als 3MF en open het in Bambu Studio.', 'The H2D has two nozzles, which this slicer cannot handle yet. Save the design as 3MF and open it in Bambu Studio.', 'Der H2D hat zwei Düsen; das kann dieser Slicer noch nicht berechnen. Speichere den Entwurf als 3MF und öffne ihn in Bambu Studio.', 'La H2D a deux buses ; ce slicer ne sait pas encore les calculer. Enregistrez la création en 3MF et ouvrez-la dans Bambu Studio.', 'La H2D tiene dos boquillas y este slicer aún no puede calcularlas. Guarda el diseño como 3MF y ábrelo en Bambu Studio.'],
  profielWeg: ['Het printerprofiel ontbreekt: {id}', 'The printer profile is missing: {id}', 'Das Druckerprofil fehlt: {id}', "Le profil de l'imprimante est introuvable : {id}", 'Falta el perfil de la impresora: {id}'],
  plaatmaat: ['{naam}: plaat {b} × {d} mm, hoogte {h} mm', '{naam}: plate {b} × {d} mm, height {h} mm', '{naam}: Platte {b} × {d} mm, Höhe {h} mm', '{naam} : plateau {b} × {d} mm, hauteur {h} mm', '{naam}: placa {b} × {d} mm, altura {h} mm'],
  geenWissel: ['Geen (één kleur)', 'None (one colour)', 'Keiner (eine Farbe)', 'Aucun (une couleur)', 'Ninguno (un color)'],
  geenWisselNooit: ['Geen (deze printer print in één kleur)', 'None (this printer prints in one colour)', 'Keiner (dieser Drucker druckt in einer Farbe)', "Aucun (cette imprimante imprime d'une seule couleur)", 'Ninguno (esta impresora imprime en un color)'],
  wisselMetSloten: ['{naam} ({n} sloten)', '{naam} ({n} slots)', '{naam} ({n} Slots)', '{naam} ({n} emplacements)', '{naam} ({n} ranuras)'],
  meerKleuren1: ['Eén ontwerp heeft meer kleuren.', 'One design has several colours.', 'Ein Entwurf hat mehrere Farben.', 'Une création a plusieurs couleurs.', 'Un diseño tiene varios colores.'],
  meerKleurenN: ['{n} ontwerpen hebben meer kleuren.', '{n} designs have several colours.', '{n} Entwürfe haben mehrere Farben.', '{n} créations ont plusieurs couleurs.', '{n} diseños tienen varios colores.'],
  zonderWissel: ['Zonder {naam} wordt alles in één kleur geprint (het filament dat erin zit).', 'Without {naam}, everything is printed in one colour (the filament that is loaded).', 'Ohne {naam} wird alles in einer Farbe gedruckt (mit dem eingelegten Filament).', "Sans {naam}, tout est imprimé d'une seule couleur (celle du filament chargé).", 'Sin {naam}, todo se imprime en un color (el del filamento cargado).'],
  nooitWissel: ['Deze printer heeft geen filamentwisselaar: dan wordt alles in één kleur geprint (het filament dat erin zit).', 'This printer has no filament changer, so everything is printed in one colour (the filament that is loaded).', 'Dieser Drucker hat keinen Filamentwechsler: Alles wird in einer Farbe gedruckt (mit dem eingelegten Filament).', "Cette imprimante n'a pas de changeur de filament : tout est imprimé d'une seule couleur (celle du filament chargé).", 'Esta impresora no tiene cambiador de filamento: todo se imprime en un color (el del filamento cargado).'],
  heeftWissel: ['Heeft de printer een {naam}? Kies hem hier, dan print hij de kleuren van de ontwerpen.', 'Does the printer have {naam}? Choose it here to print the colours of the designs.', 'Hat der Drucker {naam}? Wähle es hier, dann druckt er die Farben der Entwürfe.', "L'imprimante a-t-elle {naam} ? Choisissez-le ici pour imprimer les couleurs des créations.", '¿La impresora tiene {naam}? Elígelo aquí para imprimir los colores de los diseños.'],
  printtEenKleur: ['Deze printer print in één kleur.', 'This printer prints in one colour.', 'Dieser Drucker druckt in einer Farbe.', "Cette imprimante imprime d'une seule couleur.", 'Esta impresora imprime en un solo color.'],
  allesEenKleur: ['Alles wordt in één kleur geprint: geen wissels en geen prime tower.', 'Everything is printed in one colour: no filament changes and no prime tower.', 'Alles wird in einer Farbe gedruckt: keine Wechsel und kein Reinigungsturm.', "Tout est imprimé d'une seule couleur : aucun changement et pas de tour de purge.", 'Todo se imprime en un solo color: sin cambios y sin torre de purga.'],
  kiesSpoel: ['Op de printer kies je welke spoel.', 'You choose the spool on the printer.', 'Welche Spule, wählst du am Drucker.', "Vous choisissez la bobine sur l'imprimante.", 'La bobina se elige en la impresora.'],
  watInSlot: ['Wat zit er in elk slot? Klik op een kleur om hem te veranderen. Ontwerpen met dezelfde kleur delen een slot.', 'What is in each slot? Click a colour to change it. Designs with the same colour share a slot.', 'Was steckt in jedem Slot? Klicke auf eine Farbe, um sie zu ändern. Entwürfe mit derselben Farbe teilen sich einen Slot.', "Qu'y a-t-il dans chaque emplacement ? Cliquez sur une couleur pour la changer. Les créations de même couleur partagent un emplacement.", '¿Qué hay en cada ranura? Haz clic en un color para cambiarlo. Los diseños del mismo color comparten ranura.'],
  metToren: ['Achter op de plaat komt een prime tower (om te spoelen bij elke wissel).', 'A prime tower goes at the back of the plate (to flush at every change).', 'Hinten auf die Platte kommt ein Reinigungsturm (zum Spülen bei jedem Wechsel).', "Une tour de purge est ajoutée à l'arrière du plateau (pour purger à chaque changement).", 'Al fondo de la placa va una torre de purga (para limpiar en cada cambio).'],
  slot: ['Slot {n}', 'Slot {n}', 'Slot {n}', 'Emplacement {n}', 'Ranura {n}'],
  slotMetNaam: ['Slot {n} ({naam})', 'Slot {n} ({naam})', 'Slot {n} ({naam})', 'Emplacement {n} ({naam})', 'Ranura {n} ({naam})'],
  slotKleur: ['Kleur van slot {n}', 'Colour of slot {n}', 'Farbe von Slot {n}', "Couleur de l'emplacement {n}", 'Color de la ranura {n}'],
  slotNaam: ['Naam van slot {n}', 'Name of slot {n}', 'Name von Slot {n}', "Nom de l'emplacement {n}", 'Nombre de la ranura {n}'],
  naamVoorbeeld: ['naam (bv. rood)', 'name (e.g. red)', 'Name (z. B. Rot)', 'nom (ex. rouge)', 'nombre (p. ej., rojo)'],
  leeg: ['leeg', 'empty', 'leer', 'vide', 'vacía'],
  hoePrinten: ['Hoe {naam} printen', 'How to print {naam}', 'Wie {naam} gedruckt wird', 'Comment imprimer {naam}', 'Cómo imprimir {naam}'],
  zijnKleur: ['in zijn kleur', 'in its own colour', 'in seiner Farbe', 'dans sa couleur', 'en su color'],
  zijnKleuren: ['in zijn kleuren', 'in its own colours', 'in seinen Farben', 'dans ses couleurs', 'en sus colores'],
  allesInSlot: ['alles in slot {n}', 'all in slot {n}', 'alles in Slot {n}', "tout dans l'emplacement {n}", 'todo en la ranura {n}'],
  allesInSlotNaam: ['alles in slot {n} ({naam})', 'all in slot {n} ({naam})', 'alles in Slot {n} ({naam})', "tout dans l'emplacement {n} ({naam})", 'todo en la ranura {n} ({naam})'],
  slotVoor: ['Slot voor {kleur} in {naam}', 'Slot for {kleur} in {naam}', 'Slot für {kleur} in {naam}', 'Emplacement pour {kleur} dans {naam}', 'Ranura para {kleur} en {naam}'],

  // de plaat
  toren: ['toren', 'tower', 'Turm', 'tour', 'torre'],
  opDePlaat: ['op de plaat', 'on the plate', 'auf der Platte', 'sur le plateau', 'en la placa'],
  pastNietMeer: ['past niet meer', 'no room left', 'passt nicht mehr', 'plus de place', 'ya no cabe'],
  ligtBuiten: ['ligt (deels) buiten de plaat', 'is (partly) off the plate', 'liegt (teilweise) neben der Platte', 'dépasse du plateau', 'se sale de la placa'],
  botst: ['botst met een ander ontwerp', 'overlaps another design', 'überschneidet einen anderen Entwurf', 'touche une autre création', 'choca con otro diseño'],
  verklein: ['Verklein tot {p} % zodat het past', 'Shrink to {p}% so it fits', 'Auf {p} % verkleinern, damit es passt', 'Réduire à {p} % pour que ça rentre', 'Reducir al {p} % para que quepa'],
  pastAlleen: ['{naam} past nu op een lege plaat, maar niet samen met de andere ontwerpen. Haal er een van de plaat, of maak voor {naam} nog een printopdracht.', '{naam} now fits on an empty plate, but not together with the other designs. Take one off the plate, or make another print job for {naam}.', '{naam} passt jetzt auf eine leere Platte, aber nicht zusammen mit den anderen Entwürfen. Nimm einen von der Platte oder mach für {naam} einen eigenen Druckauftrag.', "{naam} tient maintenant sur un plateau vide, mais pas avec les autres créations. Retirez-en une, ou faites une autre impression pour {naam}.", '{naam} ya cabe en una placa vacía, pero no junto con los demás diseños. Quita uno de la placa o haz otra impresión para {naam}.'],
  nietGoed1: ['Eén ontwerp ligt niet goed: rood = botst of valt buiten de plaat. Versleep of draai het.', 'One design is not placed well: red = overlapping or off the plate. Drag or turn it.', 'Ein Entwurf liegt nicht richtig: Rot = überschneidet sich oder liegt neben der Platte. Verschiebe oder drehe ihn.', 'Une création est mal placée : rouge = elle en touche une autre ou dépasse du plateau. Déplacez-la ou tournez-la.', 'Un diseño no está bien colocado: rojo = choca o se sale de la placa. Muévelo o gíralo.'],
  nietGoedN: ['{n} ontwerpen liggen niet goed: rood = botst of valt buiten de plaat. Versleep of draai ze.', '{n} designs are not placed well: red = overlapping or off the plate. Drag or turn them.', '{n} Entwürfe liegen nicht richtig: Rot = überschneidet sich oder liegt neben der Platte. Verschiebe oder drehe sie.', "{n} créations sont mal placées : rouge = elles se touchent ou dépassent du plateau. Déplacez-les ou tournez-les.", '{n} diseños no están bien colocados: rojo = chocan o se salen de la placa. Muévelos o gíralos.'],
  opPlaat1: ['1 ontwerp op de plaat.', '1 design on the plate.', '1 Entwurf auf der Platte.', '1 création sur le plateau.', '1 diseño en la placa.'],
  opPlaatN: ['{n} ontwerpen op de plaat.', '{n} designs on the plate.', '{n} Entwürfe auf der Platte.', '{n} créations sur le plateau.', '{n} diseños en la placa.'],
  sleepErop: ['Sleep een ontwerp naar de plaat, of kies "Zet alles erop".', 'Drag a design onto the plate, or choose “Place everything”.', 'Zieh einen Entwurf auf die Platte oder wähle „Alles auf die Platte“.', 'Faites glisser une création sur le plateau, ou choisissez « Tout placer ».', 'Arrastra un diseño a la placa o elige «Colocar todo».'],
  nogGeen: ['Nog geen ontwerpen.', 'No designs yet.', 'Noch keine Entwürfe.', 'Pas encore de créations.', 'Todavía no hay diseños.'],
  over1: ['Past niet meer: 1 ontwerp ({namen}).', 'No room left for 1 design ({namen}).', 'Passt nicht mehr: 1 Entwurf ({namen}).', 'Plus de place pour 1 création ({namen}).', 'Ya no cabe 1 diseño ({namen}).'],
  overN: ['Past niet meer: {n} ontwerpen ({namen}).', 'No room left for {n} designs ({namen}).', 'Passt nicht mehr: {n} Entwürfe ({namen}).', 'Plus de place pour {n} créations ({namen}).', 'Ya no caben {n} diseños ({namen}).'],
  teGroot: ['Te groot voor deze plaat? Kies links "Verklein".', 'Too big for this plate? Choose “Shrink” on the left.', 'Zu groß für diese Platte? Wähle links „verkleinern“.', 'Trop grand pour ce plateau ? Choisissez « Réduire » à gauche.', '¿Demasiado grande para esta placa? Elige «Reducir» a la izquierda.'],
  restLater: ['Maak voor de rest nog een printopdracht.', 'Make another print job for the rest.', 'Mach für den Rest einen weiteren Druckauftrag.', 'Faites une autre impression pour le reste.', 'Haz otra impresión para el resto.'],
  dezeLater: ['{naam} past niet meer op deze plaat. Maak daarvoor nog een printopdracht.', 'There is no room for {naam} on this plate. Make another print job for it.', '{naam} passt nicht mehr auf diese Platte. Mach dafür einen weiteren Druckauftrag.', "Il n'y a plus de place pour {naam} sur ce plateau. Faites une autre impression pour elle.", '{naam} ya no cabe en esta placa. Haz otra impresión para este diseño.'],

  // printklaar maken
  nietsOpPlaat: ['Er ligt nog niets op de plaat.', 'There is nothing on the plate yet.', 'Es liegt noch nichts auf der Platte.', "Il n'y a encore rien sur le plateau.", 'Todavía no hay nada en la placa.'],
  ligtFout: ['Niet alles ligt goed op de plaat (rood). Versleep of draai het eerst.', 'Not everything is placed well (red). Drag or turn it first.', 'Nicht alles liegt richtig auf der Platte (rot). Verschiebe oder drehe es zuerst.', "Tout n'est pas bien placé (rouge). Déplacez ou tournez d'abord.", 'No todo está bien colocado (rojo). Muévelo o gíralo primero.'],
  slicerLaden: ['De slicer laden…', 'Loading the slicer…', 'Slicer wird geladen…', 'Chargement du slicer…', 'Cargando el slicer…'],
  rekenen: ['Rekenen', 'Calculating', 'Berechnen', 'Calcul', 'Calculando'],
  stapLagen: ['lagen maken', 'making layers', 'Schichten berechnen', 'création des couches', 'creando capas'],
  stapWanden: ['wanden', 'walls', 'Wände', 'parois', 'paredes'],
  stapVulling: ['vulling', 'infill', 'Füllung', 'remplissage', 'relleno'],
  stapSteun: ['ondersteuning', 'supports', 'Stützstruktur', 'supports', 'soportes'],
  stapGcode: ['G-code schrijven', 'writing G-code', 'G-Code schreiben', 'écriture du G-code', 'escribiendo G-code'],
  geenUitkomst: ['De slicer gaf geen uitkomst.', 'The slicer gave no result.', 'Der Slicer hat kein Ergebnis geliefert.', "Le slicer n'a donné aucun résultat.", 'El slicer no ha dado ningún resultado.'],
  uurMin: ['{u} uur {m} min', '{u} h {m} min', '{u} Std. {m} Min.', '{u} h {m} min', '{u} h {m} min'],
  min: ['{m} min', '{m} min', '{m} Min.', '{m} min', '{m} min'],
  gram: ['{g} gram', '{g} grams', '{g} Gramm', '{g} grammes', '{g} gramos'],
  kleur1: ['1 kleur', '1 colour', '1 Farbe', '1 couleur', '1 color'],
  kleurN: ['{n} kleuren', '{n} colours', '{n} Farben', '{n} couleurs', '{n} colores'],
  wissel1: ['1 wissel', '1 change', '1 Wechsel', '1 changement', '1 cambio'],
  wisselN: ['{n} wissels', '{n} changes', '{n} Wechsel', '{n} changements', '{n} cambios'],
  extraWissel: ['Extra voor het wisselen: {g} gram (spoelen en toren).', 'Extra for the changes: {g} grams (flushing and tower).', 'Zusätzlich für die Wechsel: {g} Gramm (Spülen und Turm).', 'En plus pour les changements : {g} grammes (purge et tour).', 'Extra por los cambios: {g} gramos (purga y torre).'],
  extraWisselTijd: ['Extra voor het wisselen: {g} gram (spoelen en toren), ongeveer {tijd}.', 'Extra for the changes: {g} grams (flushing and tower), about {tijd}.', 'Zusätzlich für die Wechsel: {g} Gramm (Spülen und Turm), etwa {tijd}.', 'En plus pour les changements : {g} grammes (purge et tour), environ {tijd}.', 'Extra por los cambios: {g} gramos (purga y torre), unos {tijd}.'],
  geprintEenKleur: ['In één kleur geprint (zo gekozen).', 'Printed in one colour (your choice).', 'In einer Farbe gedruckt (so gewählt).', "Imprimé d'une seule couleur (votre choix).", 'Impreso en un solo color (así elegido).'],
  geprintEenSlot: ['Alles in één slot geprint.', 'Everything printed from one slot.', 'Alles aus einem Slot gedruckt.', "Tout est imprimé avec un seul emplacement.", 'Todo impreso desde una sola ranura.'],
  geprintGeenWissel: ['In één kleur geprint (geen filamentwisselaar gekozen).', 'Printed in one colour (no filament changer chosen).', 'In einer Farbe gedruckt (kein Filamentwechsler gewählt).', "Imprimé d'une seule couleur (aucun changeur de filament choisi).", 'Impreso en un solo color (sin cambiador de filamento elegido).'],
  bewaar3mf: ['Bewaar printbestand (.gcode.3mf)', 'Save print file (.gcode.3mf)', 'Druckdatei speichern (.gcode.3mf)', "Enregistrer le fichier d'impression (.gcode.3mf)", 'Guardar archivo de impresión (.gcode.3mf)'],
  bewaarGcode: ['Bewaar G-code', 'Save G-code', 'G-Code speichern', 'Enregistrer le G-code', 'Guardar G-code'],
  hulpBambu: ['Zet het bestand op de microSD-kaart of USB-stick van de printer en kies het op het scherm. Daar kies je ook welke spoel of welk AMS-slot elk filament krijgt. Of open het in Bambu Studio en druk op Print.', 'Put the file on the printer’s microSD card or USB stick and choose it on the screen. There you also choose the spool or AMS slot for each filament. Or open it in Bambu Studio and print from there.', 'Kopiere die Datei auf die microSD-Karte oder den USB-Stick des Druckers und wähle sie am Bildschirm aus. Dort legst du auch fest, welche Spule oder welchen AMS-Slot jedes Filament bekommt. Oder öffne sie in Bambu Studio und drucke von dort.', "Copiez le fichier sur la carte microSD ou la clé USB de l'imprimante et choisissez-le à l'écran. Vous y choisissez aussi la bobine ou l'emplacement AMS de chaque filament. Ou ouvrez-le dans Bambu Studio et imprimez de là.", 'Copia el archivo en la tarjeta microSD o la memoria USB de la impresora y elígelo en la pantalla. Allí también eliges la bobina o la ranura AMS de cada filamento. O ábrelo en Bambu Studio e imprime desde allí.'],
  hulpAnder: ['Zet het bestand op de SD-kaart of USB-stick van de {naam}, of open het in het eigen printprogramma.', 'Put the file on the SD card or USB stick of the {naam}, or open it in the printer’s own software.', 'Kopiere die Datei auf die SD-Karte oder den USB-Stick (Drucker: {naam}) oder öffne sie im Programm des Herstellers.', "Copiez le fichier sur la carte SD ou la clé USB de l'imprimante {naam}, ou ouvrez-le dans son propre logiciel.", 'Copia el archivo en la tarjeta SD o la memoria USB de la impresora {naam}, o ábrelo en su propio programa.'],
  opdrachtNaam: ['printopdracht-{n}-ontwerpen', 'print-job-{n}-designs', 'Druckauftrag-{n}-Entwürfe', 'impression-{n}-créations', 'impresión-{n}-diseños'],
  opdracht: ['printopdracht', 'print-job', 'Druckauftrag', 'impression', 'impresión'],
  eerstPrintklaar: ['Maak het eerst printklaar.', 'Prepare it for printing first.', 'Mach es zuerst druckfertig.', "Préparez d'abord l'impression.", 'Prepara primero la impresión.'],
  laagVan: ['{n} van {tot}', '{n} of {tot}', '{n} von {tot}', '{n} sur {tot}', '{n} de {tot}'],

  // 3D en bestanden
  drieLukteNiet: ['De 3D-weergave kon niet laden. Herlaad de pagina en probeer het opnieuw.', 'The 3D view could not load. Reload the page and try again.', 'Die 3D-Ansicht konnte nicht geladen werden. Lade die Seite neu und versuche es noch einmal.', "La vue 3D n'a pas pu se charger. Rechargez la page et réessayez.", 'No se pudo cargar la vista 3D. Recarga la página e inténtalo de nuevo.'],
  drieLabel: ['De printplaat in 3D: sleep om te draaien, scroll om te zoomen', 'The print plate in 3D: drag to turn, scroll to zoom', 'Die Druckplatte in 3D: Ziehen dreht, Scrollen zoomt', 'Le plateau en 3D : glisser pour tourner, défiler pour zoomer', 'La placa en 3D: arrastra para girar, usa la rueda para acercar'],
  drieUitleg: ['Sleep om te draaien · scroll of knijp om te zoomen · rechts slepen om te schuiven', 'Drag to turn · scroll or pinch to zoom · right-drag to move', 'Ziehen dreht · Scrollen oder zwei Finger zoomen · Rechts ziehen verschiebt', 'Glisser pour tourner · défiler ou pincer pour zoomer · clic droit et glisser pour déplacer', 'Arrastra para girar · rueda o pellizco para acercar · arrastra con el botón derecho para mover'],
  beginbeeld: ['Beginbeeld', 'Reset view', 'Startansicht', 'Vue de départ', 'Vista inicial'],
  alleen3mf: ['{naam}: alleen 3MF- en STL-bestanden.', '{naam}: only 3MF and STL files.', '{naam}: nur 3MF- und STL-Dateien.', '{naam} : seulement des fichiers 3MF et STL.', '{naam}: solo archivos 3MF y STL.'],
  geenVorm: ['{naam}: er staat geen vorm in dit bestand', '{naam}: there is no shape in this file', '{naam}: In dieser Datei ist keine Form', "{naam} : il n'y a aucune forme dans ce fichier", '{naam}: no hay ninguna forma en este archivo'],
  geen3d: ['geen 3D-model in dit 3MF-bestand', 'no 3D model in this 3MF file', 'kein 3D-Modell in dieser 3MF-Datei', 'aucun modèle 3D dans ce fichier 3MF', 'no hay ningún modelo 3D en este archivo 3MF'],

  // Bambuddy
  bbUitleg: ['Voor scholen met een eigen Bambuddy-server en Developer Mode op de printer. Adres en sleutel blijven op deze computer.', 'For schools with their own Bambuddy server and Developer Mode on the printer. The address and key stay on this computer.', 'Für Schulen mit eigenem Bambuddy-Server und Developer Mode am Drucker. Adresse und Schlüssel bleiben auf diesem Computer.', "Pour les écoles avec leur propre serveur Bambuddy et le Developer Mode sur l'imprimante. L'adresse et la clé restent sur cet ordinateur.", 'Para colegios con su propio servidor Bambuddy y el Developer Mode en la impresora. La dirección y la clave se quedan en este ordenador.'],
  bbAdres: ['Adres van Bambuddy', 'Bambuddy address', 'Adresse von Bambuddy', 'Adresse de Bambuddy', 'Dirección de Bambuddy'],
  bbSleutel: ['API-sleutel', 'API key', 'API-Schlüssel', 'Clé API', 'Clave API'],
  bbOphalen: ['Printers ophalen', 'Get printers', 'Drucker abrufen', 'Récupérer les imprimantes', 'Obtener impresoras'],
  bbEerst: ['(eerst ophalen)', '(get them first)', '(zuerst abrufen)', "(à récupérer d'abord)", '(obtener primero)'],
  bbMeteen: ['Meteen starten als de printer vrij is', 'Start as soon as the printer is free', 'Sofort starten, wenn der Drucker frei ist', "Démarrer dès que l'imprimante est libre", 'Empezar en cuanto la impresora esté libre'],
  bbStuur: ['Stuur naar Bambuddy', 'Send to Bambuddy', 'An Bambuddy senden', 'Envoyer à Bambuddy', 'Enviar a Bambuddy'],
  bbOpen: ['Bambuddy openen', 'Open Bambuddy', 'Bambuddy öffnen', 'Ouvrir Bambuddy', 'Abrir Bambuddy'],
  bbWat: ['Wat is Bambuddy?', 'What is Bambuddy?', 'Was ist Bambuddy?', "Qu'est-ce que Bambuddy ?", '¿Qué es Bambuddy?'],
  bbPrinterNr: ['printer {n}', 'printer {n}', 'Drucker {n}', 'imprimante {n}', 'impresora {n}'],
  bbAntwoord: ['Bambuddy antwoordde {code}', 'Bambuddy answered {code}', 'Bambuddy hat mit {code} geantwortet', 'Bambuddy a répondu {code}', 'Bambuddy respondió {code}'],
  bbVerbinding: ['Deze browser kon Bambuddy op {adres} niet bereiken. Mogelijke oorzaken: de computer zit niet op het schoolnetwerk; de browser blokkeert een http-adres vanaf deze https-pagina (Safari en Firefox doen dat altijd, Chrome vraagt eerst toestemming); of Bambuddy staat niet achter een proxy die deze pagina toelaat (CORS, zie de handleiding). Je kunt altijd het bestand bewaren en het in Bambuddy zelf uploaden.', 'This browser could not reach Bambuddy at {adres}. Possible causes: the computer is not on the school network; the browser blocks an http address from this https page (Safari and Firefox always do, Chrome asks for permission first); or Bambuddy is not behind a proxy that allows this page (CORS, see the manual). You can always save the file and upload it in Bambuddy yourself.', 'Dieser Browser konnte Bambuddy unter {adres} nicht erreichen. Mögliche Ursachen: Der Computer ist nicht im Schulnetz; der Browser blockiert eine http-Adresse von dieser https-Seite aus (Safari und Firefox immer, Chrome fragt zuerst); oder Bambuddy steht nicht hinter einem Proxy, der diese Seite zulässt (CORS, siehe Anleitung). Du kannst die Datei immer speichern und selbst in Bambuddy hochladen.', "Ce navigateur n'a pas pu joindre Bambuddy à l'adresse {adres}. Causes possibles : l'ordinateur n'est pas sur le réseau de l'école ; le navigateur bloque une adresse http depuis cette page https (toujours avec Safari et Firefox, Chrome demande d'abord) ; ou Bambuddy n'est pas derrière un proxy qui autorise cette page (CORS, voir le manuel). Vous pouvez toujours enregistrer le fichier et l'envoyer vous-même dans Bambuddy.", 'Este navegador no pudo conectar con Bambuddy en {adres}. Posibles causas: el ordenador no está en la red del colegio; el navegador bloquea una dirección http desde esta página https (Safari y Firefox siempre, Chrome pide permiso primero); o Bambuddy no está detrás de un proxy que permita esta página (CORS, consulta el manual). Siempre puedes guardar el archivo y subirlo tú a Bambuddy.'],
  bbWeigert: ['Bambuddy weigert de sleutel. Maak in Bambuddy bij de instellingen een API-sleutel die de status mag lezen en de wachtrij en de bibliotheek mag beheren.', 'Bambuddy refuses the key. In the Bambuddy settings, make an API key that may read the status and manage the queue and the library.', 'Bambuddy lehnt den Schlüssel ab. Erstelle in den Einstellungen von Bambuddy einen API-Schlüssel, der den Status lesen und die Warteschlange und die Bibliothek verwalten darf.', "Bambuddy refuse la clé. Dans les réglages de Bambuddy, créez une clé API qui peut lire l'état et gérer la file d'attente et la bibliothèque.", 'Bambuddy rechaza la clave. En los ajustes de Bambuddy, crea una clave API que pueda leer el estado y gestionar la cola y la biblioteca.'],
  bbVulIn: ['Vul het adres in, bijvoorbeeld http://192.168.1.20:8000', 'Enter the address, for example http://192.168.1.20:8000', 'Gib die Adresse ein, zum Beispiel http://192.168.1.20:8000', "Saisissez l'adresse, par exemple http://192.168.1.20:8000", 'Escribe la dirección, por ejemplo http://192.168.1.20:8000'],
  bbBezigOphalen: ['Printers ophalen…', 'Getting printers…', 'Drucker werden abgerufen…', 'Récupération des imprimantes…', 'Obteniendo impresoras…'],
  bbGevonden1: ['1 printer gevonden.', '1 printer found.', '1 Drucker gefunden.', '1 imprimante trouvée.', '1 impresora encontrada.'],
  bbGevondenN: ['{n} printers gevonden.', '{n} printers found.', '{n} Drucker gefunden.', '{n} imprimantes trouvées.', '{n} impresoras encontradas.'],
  bbGeenPrinters: ['Bambuddy kent nog geen printers.', 'Bambuddy has no printers yet.', 'Bambuddy kennt noch keine Drucker.', "Bambuddy n'a pas encore d'imprimantes.", 'Bambuddy todavía no tiene impresoras.'],
  bbKiesEerst: ['Kies eerst een printer (Printers ophalen).', 'Choose a printer first (Get printers).', 'Wähle zuerst einen Drucker (Drucker abrufen).', "Choisissez d'abord une imprimante (Récupérer les imprimantes).", 'Elige primero una impresora (Obtener impresoras).'],
  bbMaken: ['Bestand maken…', 'Making the file…', 'Datei wird erstellt…', 'Création du fichier…', 'Creando el archivo…'],
  bbUploaden: ['Uploaden naar Bambuddy…', 'Uploading to Bambuddy…', 'Wird zu Bambuddy hochgeladen…', 'Envoi vers Bambuddy…', 'Subiendo a Bambuddy…'],
  bbGeenNummer: ['Bambuddy gaf geen bestandsnummer terug.', 'Bambuddy did not return a file number.', 'Bambuddy hat keine Dateinummer zurückgegeben.', "Bambuddy n'a pas renvoyé de numéro de fichier.", 'Bambuddy no devolvió ningún número de archivo.'],
  bbWachtrij: ['In de wachtrij zetten…', 'Adding to the queue…', 'Wird in die Warteschlange gestellt…', "Ajout à la file d'attente…", 'Añadiendo a la cola…'],
  bbKlaarMeteen: ['Verstuurd. Bambuddy start de print zodra de printer vrij is. Kijk of de plaat leeg en schoon is.', 'Sent. Bambuddy starts printing as soon as the printer is free. Check that the plate is empty and clean.', 'Gesendet. Bambuddy startet den Druck, sobald der Drucker frei ist. Prüfe, ob die Platte leer und sauber ist.', "Envoyé. Bambuddy lance l'impression dès que l'imprimante est libre. Vérifiez que le plateau est vide et propre.", 'Enviado. Bambuddy empezará a imprimir en cuanto la impresora esté libre. Comprueba que la placa esté vacía y limpia.'],
  bbKlaarWacht: ['Verstuurd. De print staat klaar in de wachtrij van Bambuddy; start hem daar als de plaat leeg en schoon is.', 'Sent. The print is waiting in the Bambuddy queue; start it there when the plate is empty and clean.', 'Gesendet. Der Druck wartet in der Warteschlange von Bambuddy; starte ihn dort, wenn die Platte leer und sauber ist.', "Envoyé. L'impression attend dans la file de Bambuddy ; lancez-la quand le plateau est vide et propre.", 'Enviado. La impresión espera en la cola de Bambuddy; iníciala allí cuando la placa esté vacía y limpia.'],
  bbVerstuurd: ['Verstuurd naar Bambuddy.', 'Sent to Bambuddy.', 'An Bambuddy gesendet.', 'Envoyé à Bambuddy.', 'Enviado a Bambuddy.'],
};

let taal = 'nl';
export const huidigeTaal = () => taal;
export function zetTaal(t) {
  taal = TALEN.includes(t) ? t : 'nl';
  return taal;
}

/** Een zin in de taal van nu; `{plekje}` wordt ingevuld (een naam met een $ of { erin blijft zoals hij is). */
export function t(sleutel, vul = {}) {
  const zin = T[sleutel];
  if (!zin) throw new Error('geen tekst: ' + sleutel);
  return zin[TALEN.indexOf(taal)].replace(/\{(\w+)\}/g, (heel, k) => (k in vul ? String(vul[k]) : heel));
}
/** Enkelvoud of meervoud: `<sleutel>1` of `<sleutel>N`. */
export const tn = (sleutel, n, vul = {}) => t(sleutel + (n === 1 ? '1' : 'N'), { n, ...vul });
/** Een getal met de komma of punt van de taal. */
export const getal = (x, cijfers) => Number(x).toLocaleString(taal, cijfers == null ? { maximumFractionDigits: 2, useGrouping: false } : { minimumFractionDigits: cijfers, maximumFractionDigits: cijfers, useGrouping: false });

/** De taal van een site van de app (een host of een oorsprong), of null. Ook lokaal: learnbits.app.localhost. */
const SITES = { 'oefenen.app': 'nl', 'learnbits.app': 'en', 'xn--ben-goa.app': 'de', 'ueben.app': 'de', 'entrainer.app': 'fr', 'repasar.app': 'es' };
export function taalVanSite(ruw) {
  const host = String(ruw || '').toLowerCase().replace(/^https?:\/\//, '').split(/[/:]/)[0].replace(/\.localhost$/, '');
  for (const [d, x] of Object.entries(SITES)) if (host === d || host.endsWith('.' + d)) return x;
  return null;
}

/** De taal bij het openen: {taal, vast}. `vast`: hij staat in het adres, dan verandert de site er niets meer aan. */
export function taalBijOpenen({ zoek = '', inIframe = false, ouders = [], herkomst = '' } = {}) {
  const q = new URLSearchParams(zoek);
  const adres = (q.get('taal') || q.get('lang') || '').toLowerCase().slice(0, 2);
  if (TALEN.includes(adres)) return { taal: adres, vast: true };
  const site = inIframe ? taalVanSite(ouders[0]) || taalVanSite(herkomst) : taalVanSite(q.get('van')) || taalVanSite(herkomst);
  return { taal: site || 'nl', vast: false };
}

/** De vaste teksten van de pagina: data-t (tekst), data-t-title en data-t-label (aria-label). */
export function vertaalPagina(doc = document) {
  doc.documentElement.lang = taal;
  doc.title = t('paginatitel');
  for (const e of doc.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of doc.querySelectorAll('[data-t-title]')) e.title = t(e.dataset.tTitle);
  for (const e of doc.querySelectorAll('[data-t-label]')) e.setAttribute('aria-label', t(e.dataset.tLabel));
}
