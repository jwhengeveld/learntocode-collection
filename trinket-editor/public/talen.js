/*
 * Trinket-editor: de eigen teksten in vijf talen (nl, en, de, fr, es). De app kiest de taal met `?taal=` in de url
 * (alleen nl|en|de|fr|es, anders nl). Laad dit bestand vóór python.js en editor.js.
 *
 * TrinketTaal.T(sleutel, waarden) → tekst; {naam} wordt vervangen door waarden.naam. Ontbreekt een zin in de taal,
 * dan Engels, dan Nederlands. Code (Python, HTML, functienamen tussen backticks) wordt nooit vertaald; de Engelse
 * foutsoort en het bericht van Skulpt komen er in python.js gewoon achter.
 *
 * Vertaalregels: voor kinderen van 6-12, kort en vriendelijk, informeel (du / tu / tú), Spaans van Spanje.
 * Placeholders en backticks laten staan. Elke zin staat hieronder als één regel: sleutel, nl, en, de, fr, es.
 */
(function () {
  'use strict';

  var TALEN = ['nl', 'en', 'de', 'fr', 'es'];
  var W = { nl: {}, en: {}, de: {}, fr: {}, es: {} };
  function R(sleutel, nl, en, de, fr, es) {
    W.nl[sleutel] = nl; W.en[sleutel] = en; W.de[sleutel] = de; W.fr[sleutel] = fr; W.es[sleutel] = es;
  }

  /* ---------- Schil (index.html, editor.js, html.js) ---------- */
  R('titel', 'Code-editor', 'Code editor', 'Code-Editor', 'Éditeur de code', 'Editor de código');
  R('aria.bestanden', 'Bestanden', 'Files', 'Dateien', 'Fichiers', 'Archivos');
  R('aria.code', 'Code', 'Code', 'Code', 'Code', 'Código');
  R('aria.uitvoer', 'Uitvoer', 'Output', 'Ausgabe', 'Résultat', 'Resultado');
  R('knop.voeruit', 'Voer uit', 'Run', 'Starten', 'Lancer', 'Ejecutar');
  R('knop.voeruitTitel', 'Voer uit (Ctrl+Enter)', 'Run (Ctrl+Enter)', 'Starten (Strg+Enter)', 'Lancer (Ctrl+Entrée)', 'Ejecutar (Ctrl+Intro)');
  R('knop.stop', 'Stop', 'Stop', 'Stopp', 'Arrêter', 'Parar');
  R('knop.ok', 'OK', 'OK', 'OK', 'OK', 'OK');
  R('leeg', 'Hier komt wat je programma doet', 'What your program does appears here', 'Hier erscheint, was dein Programm macht', 'Ici s\'affiche ce que fait ton programme', 'Aquí aparece lo que hace tu programa');
  R('titel.voorvertoning', 'Voorvertoning', 'Preview', 'Vorschau', 'Aperçu', 'Vista previa');
  R('titel.nakijken', 'Nakijken', 'Checking', 'Prüfen', 'Vérification', 'Revisión');
  R('fout.pythonLaden', 'Python kon niet laden. Laad de pagina opnieuw.', 'Python could not load. Reload the page.', 'Python konnte nicht laden. Lade die Seite neu.', 'Python n\'a pas pu se charger. Recharge la page.', 'Python no se ha podido cargar. Vuelve a cargar la página.');
  R('fout.nakijkenLaden', 'Nakijken kon niet laden.', 'Checking could not load.', 'Das Prüfen konnte nicht laden.', 'La vérification n\'a pas pu se charger.', 'La revisión no se ha podido cargar.');
  R('fout.modus', "modus moet 'python' of 'html' zijn", "mode must be 'python' or 'html'", "Modus muss 'python' oder 'html' sein", "le mode doit être 'python' ou 'html'", "el modo debe ser 'python' o 'html'");
  R('fout.bestandsnaam', 'ongeldige bestandsnaam: {naam}', 'invalid file name: {naam}', 'ungültiger Dateiname: {naam}', 'nom de fichier non valide : {naam}', 'nombre de archivo no válido: {naam}');
  R('fout.draaitAl', 'Er draait al een programma.', 'A program is already running.', 'Es läuft schon ein Programm.', 'Un programme est déjà en cours.', 'Ya hay un programa en marcha.');
  R('melding.gestopt', 'Gestopt.', 'Stopped.', 'Gestoppt.', 'Arrêté.', 'Parado.');
  R('melding.regel', 'Regel {regel}: {tekst}', 'Line {regel}: {tekst}', 'Zeile {regel}: {tekst}', 'Ligne {regel} : {tekst}', 'Línea {regel}: {tekst}');
  // JS-fout in de voorvertoning: "… (regel 3)"
  R('web.regel', 'regel', 'line', 'Zeile', 'ligne', 'línea');

  /* ---------- Brug (antwoorden aan de app) ---------- */
  R('brug.bestanden', 'bestanden moet {naam: inhoud} zijn', 'files must be {name: content}', 'Dateien müssen {Name: Inhalt} sein', 'les fichiers doivent être {nom: contenu}', 'los archivos deben ser {nombre: contenido}');
  R('brug.teVeel', 'te veel bestanden', 'too many files', 'zu viele Dateien', 'trop de fichiers', 'demasiados archivos');
  R('brug.inhoud', 'inhoud van {naam} moet tekst zijn', 'content of {naam} must be text', 'Inhalt von {naam} muss Text sein', 'le contenu de {naam} doit être du texte', 'el contenido de {naam} debe ser texto');
  R('brug.project', 'project hoort niet bij trinket', 'project does not belong to trinket', 'Projekt gehört nicht zu trinket', 'le projet n\'appartient pas à trinket', 'el proyecto no pertenece a trinket');

  /* ---------- Voorbeelden (leeg geladen): alleen de teksten in de code ---------- */
  R('vb.pyBegin',
    "naam = input('Hoe heet je? ')\nprint('Hallo ' + naam + '!')",
    "name = input('What is your name? ')\nprint('Hello ' + name + '!')",
    "name = input('Wie heißt du? ')\nprint('Hallo ' + name + '!')",
    "nom = input(\"Comment tu t'appelles ? \")\nprint('Bonjour ' + nom + ' !')",
    "nombre = input('¿Cómo te llamas? ')\nprint('¡Hola ' + nombre + '!')");
  R('vb.kop', 'Mijn pagina', 'My page', 'Meine Seite', 'Ma page', 'Mi página');
  R('vb.alinea', 'Hallo wereld!', 'Hello world!', 'Hallo Welt!', 'Bonjour le monde !', '¡Hola, mundo!');
  R('vb.metJs', ' (met JavaScript)', ' (with JavaScript)', ' (mit JavaScript)', ' (avec JavaScript)', ' (con JavaScript)');

  /* ---------- Python-foutuitleg (python.js). {soort} = soort.* met lidwoord, {Soort} = met hoofdletter ---------- */
  R('soort.int', 'een getal', 'a number', 'eine Zahl', 'un nombre', 'un número');
  R('soort.float', 'een kommagetal', 'a decimal number', 'eine Kommazahl', 'un nombre à virgule', 'un número decimal');
  R('soort.str', 'een tekst', 'a text', 'ein Text', 'un texte', 'un texto');
  R('soort.list', 'een lijst', 'a list', 'eine Liste', 'une liste', 'una lista');
  R('soort.dict', 'een woordenboek', 'a dictionary', 'ein Wörterbuch', 'un dictionnaire', 'un diccionario');
  R('soort.NoneType', 'niets (None)', 'nothing (None)', 'nichts (None)', 'rien (None)', 'nada (None)');
  R('soort.bool', 'een waar/niet waar-waarde (True/False)', 'a true/false value (True/False)', 'ein Wahrheitswert (True/False)', 'une valeur vrai/faux (True/False)', 'un valor verdadero/falso (True/False)');
  R('soort.anders', 'een `{t}`', 'a `{t}`', 'ein `{t}`', 'un `{t}`', 'un `{t}`');

  // Syntaxfouten (Skulpt zegt meestal alleen "bad input"; syntaxUitleg kijkt zelf naar de regel)
  R('py.unindent',
    'Deze regel springt niet even ver in als de regels erboven. Zet hem precies onder het blok waar hij bij hoort.',
    'This line is not indented as far as the lines above. Put it exactly under the block it belongs to.',
    'Diese Zeile ist nicht so weit eingerückt wie die Zeilen darüber. Setz sie genau unter den Block, zu dem sie gehört.',
    'Cette ligne n\'est pas décalée autant que les lignes au-dessus. Place-la juste sous le bloc auquel elle appartient.',
    'Esta línea no tiene la misma sangría que las de arriba. Ponla justo debajo del bloque al que pertenece.');
  R('py.returnBuiten',
    '`return` kan alleen binnen een functie (onder `def`).',
    '`return` only works inside a function (under `def`).',
    '`return` geht nur in einer Funktion (unter `def`).',
    '`return` ne marche que dans une fonction (sous `def`).',
    '`return` solo funciona dentro de una función (debajo de `def`).');
  R('py.eofHaakje',
    'Er staat een haakje open dat nergens sluit. Tel de haakjes ( en ).',
    'A bracket is opened but never closed. Count the brackets ( and ).',
    'Eine Klammer ist offen und wird nirgends geschlossen. Zähl die Klammern ( und ).',
    'Une parenthèse est ouverte et ne se ferme nulle part. Compte les parenthèses ( et ).',
    'Hay un paréntesis abierto que no se cierra en ningún sitio. Cuenta los paréntesis ( y ).');
  R('py.naDubbelePuntRegel',
    'Na een regel met een dubbele punt hoort nog een regel die inspringt (4 spaties).',
    'After a line with a colon, there must be another line that is indented (4 spaces).',
    'Nach einer Zeile mit Doppelpunkt muss noch eine eingerückte Zeile kommen (4 Leerzeichen).',
    'Après une ligne avec deux-points, il faut encore une ligne décalée (4 espaces).',
    'Después de una línea con dos puntos tiene que venir otra línea con sangría (4 espacios).');
  R('py.eindeOnbegrepen',
    'Python begrijpt het einde van je programma niet. Staan alle haakjes en aanhalingstekens dicht?',
    'Python does not understand the end of your program. Are all brackets and quotes closed?',
    'Python versteht das Ende deines Programms nicht. Sind alle Klammern und Anführungszeichen zu?',
    'Python ne comprend pas la fin de ton programme. Est-ce que toutes les parenthèses et tous les guillemets sont fermés ?',
    'Python no entiende el final de tu programa. ¿Están cerrados todos los paréntesis y comillas?');
  R('py.tekstOpen',
    'Een tekst begint met {teken} maar sluit niet. Zet aan het eind hetzelfde aanhalingsteken.',
    'A text starts with {teken} but does not end. Put the same quote mark at the end.',
    'Ein Text beginnt mit {teken}, wird aber nicht geschlossen. Setz am Ende dasselbe Anführungszeichen.',
    'Un texte commence par {teken} mais ne se ferme pas. Mets le même guillemet à la fin.',
    'Un texto empieza con {teken} pero no se cierra. Pon la misma comilla al final.');
  R('py.haakjeVorige',
    'Op regel {regel} staat een haakje open dat niet sluit.',
    'On line {regel} a bracket is opened but not closed.',
    'In Zeile {regel} ist eine Klammer offen, die nicht geschlossen wird.',
    'À la ligne {regel}, une parenthèse est ouverte mais pas fermée.',
    'En la línea {regel} hay un paréntesis abierto que no se cierra.');
  R('py.haakjeOpen',
    'Er staat een haakje open dat niet sluit. Tel de haakjes ( en ).',
    'A bracket is opened but not closed. Count the brackets ( and ).',
    'Eine Klammer ist offen und wird nicht geschlossen. Zähl die Klammern ( und ).',
    'Une parenthèse est ouverte mais pas fermée. Compte les parenthèses ( et ).',
    'Hay un paréntesis abierto que no se cierra. Cuenta los paréntesis ( y ).');
  R('py.haakjeTeVeel',
    'Er staat een haakje te veel dicht.',
    'There is one closing bracket too many.',
    'Hier ist eine Klammer zu viel geschlossen.',
    'Il y a une parenthèse fermante en trop.',
    'Sobra un paréntesis de cierre.');
  R('py.printHaakjes',
    'In Python 3 gaat alles wat je print tussen haakjes: `print(...)`.',
    'In Python 3, everything you print goes between brackets: `print(...)`.',
    'In Python 3 kommt alles, was du ausgibst, in Klammern: `print(...)`.',
    'En Python 3, tout ce que tu affiches va entre parenthèses : `print(...)`.',
    'En Python 3, todo lo que imprimes va entre paréntesis: `print(...)`.');
  R('py.elifLeeg',
    'Na `elif` hoort een voorwaarde. Wil je "anders", gebruik dan `else:`.',
    'After `elif` comes a condition. Do you mean "otherwise"? Then use `else:`.',
    'Nach `elif` kommt eine Bedingung. Meinst du "sonst"? Dann nimm `else:`.',
    'Après `elif`, il faut une condition. Tu veux dire « sinon » ? Alors utilise `else:`.',
    'Después de `elif` va una condición. ¿Quieres decir «si no»? Entonces usa `else:`.');
  R('py.isIs',
    'Om te vergelijken gebruik je `==` (twee is-tekens). Eén `=` stopt een waarde in een variabele.',
    'To compare, use `==` (two equals signs). One `=` puts a value into a variable.',
    'Zum Vergleichen nimmst du `==` (zwei Gleichheitszeichen). Ein `=` speichert einen Wert in einer Variablen.',
    'Pour comparer, utilise `==` (deux signes égal). Un seul `=` range une valeur dans une variable.',
    'Para comparar, usa `==` (dos signos de igual). Un solo `=` guarda un valor en una variable.');
  R('py.elseVoorwaarde',
    'Na `else` komt geen voorwaarde, alleen een dubbele punt: `else:`.',
    'After `else` there is no condition, only a colon: `else:`.',
    'Nach `else` kommt keine Bedingung, nur ein Doppelpunkt: `else:`.',
    'Après `else`, pas de condition, seulement deux-points : `else:`.',
    'Después de `else` no va ninguna condición, solo dos puntos: `else:`.');
  R('py.dubbelePunt',
    'Aan het eind van deze regel hoort een dubbele punt `:`.',
    'This line needs a colon `:` at the end.',
    'Am Ende dieser Zeile fehlt ein Doppelpunkt `:`.',
    'À la fin de cette ligne, il faut deux-points `:`.',
    'Al final de esta línea van dos puntos `:`.');
  R('py.inspringen',
    'Na een regel met een dubbele punt moet de volgende regel inspringen (4 spaties).',
    'After a line with a colon, the next line must be indented (4 spaces).',
    'Nach einer Zeile mit Doppelpunkt muss die nächste Zeile eingerückt sein (4 Leerzeichen).',
    'Après une ligne avec deux-points, la ligne suivante doit être décalée (4 espaces).',
    'Después de una línea con dos puntos, la siguiente línea debe tener sangría (4 espacios).');
  R('py.teVeelIn',
    'Deze regel springt in, maar daar is geen reden voor. Haal de spaties vooraan weg.',
    'This line is indented, but there is no reason for it. Remove the spaces at the start.',
    'Diese Zeile ist eingerückt, aber dafür gibt es keinen Grund. Lösch die Leerzeichen am Anfang.',
    'Cette ligne est décalée, mais il n\'y a pas de raison. Enlève les espaces au début.',
    'Esta línea tiene sangría, pero no hace falta. Quita los espacios del principio.');
  R('py.elseOnderIf',
    '`{woord}` hoort direct onder een `if`, even ver ingesprongen.',
    '`{woord}` belongs directly under an `if`, indented just as far.',
    '`{woord}` gehört direkt unter ein `if`, genauso weit eingerückt.',
    '`{woord}` va juste sous un `if`, décalé de la même façon.',
    '`{woord}` va justo debajo de un `if`, con la misma sangría.');
  R('py.onvolledig',
    'Deze regel is niet compleet.',
    'This line is not complete.',
    'Diese Zeile ist nicht vollständig.',
    'Cette ligne n\'est pas complète.',
    'Esta línea no está completa.');
  R('py.schuin',
    'Er staan schuine aanhalingstekens in deze regel. Gebruik gewone: \' of ".',
    'This line has curly quote marks. Use plain ones: \' or ".',
    'In dieser Zeile stehen schräge Anführungszeichen. Nimm gerade: \' oder ".',
    'Cette ligne contient des guillemets courbes. Utilise des guillemets droits : \' ou ".',
    'En esta línea hay comillas curvas. Usa comillas rectas: \' o ".');
  R('py.regelOnbegrepen',
    'Python begrijpt deze regel niet. Kijk naar haakjes, aanhalingstekens, de dubbele punt en het inspringen.',
    'Python does not understand this line. Check the brackets, quotes, the colon and the indentation.',
    'Python versteht diese Zeile nicht. Schau dir Klammern, Anführungszeichen, den Doppelpunkt und das Einrücken an.',
    'Python ne comprend pas cette ligne. Vérifie les parenthèses, les guillemets, les deux-points et le décalage.',
    'Python no entiende esta línea. Revisa los paréntesis, las comillas, los dos puntos y la sangría.');

  // TypeError
  R('py.plakken',
    'Je plakt tekst en een getal aan elkaar. Maak van het getal tekst met `str()`, of gebruik een f-string. Komt het getal uit `input()`? Dat is tekst: maak er een getal van met `int()`.',
    'You are sticking text and a number together. Turn the number into text with `str()`, or use an f-string. Does the number come from `input()`? That is text: turn it into a number with `int()`.',
    'Du klebst Text und eine Zahl zusammen. Mach aus der Zahl Text mit `str()` oder nimm einen f-String. Kommt die Zahl aus `input()`? Das ist Text: Mach mit `int()` eine Zahl daraus.',
    'Tu colles du texte et un nombre. Transforme le nombre en texte avec `str()`, ou utilise une f-string. Le nombre vient de `input()` ? C\'est du texte : transforme-le en nombre avec `int()`.',
    'Estás pegando texto y un número. Convierte el número en texto con `str()` o usa una f-string. ¿El número viene de `input()`? Eso es texto: conviértelo en número con `int()`.');
  R('py.rekenen',
    'Rekenen kan alleen met getallen. Komt de waarde uit `input()`? Maak er eerst een getal van met `int()`.',
    'You can only do maths with numbers. Does the value come from `input()`? Turn it into a number first with `int()`.',
    'Rechnen geht nur mit Zahlen. Kommt der Wert aus `input()`? Mach zuerst mit `int()` eine Zahl daraus.',
    'On ne peut calculer qu\'avec des nombres. La valeur vient de `input()` ? Transforme-la d\'abord en nombre avec `int()`.',
    'Solo se puede calcular con números. ¿El valor viene de `input()`? Conviértelo primero en número con `int()`.');
  R('py.none',
    'Hier staat `None`: niets. Geeft je functie wel iets terug met `return`?',
    'This is `None`: nothing. Does your function give something back with `return`?',
    'Hier steht `None`: nichts. Gibt deine Funktion mit `return` etwas zurück?',
    'Ici, il y a `None` : rien. Est-ce que ta fonction renvoie bien quelque chose avec `return` ?',
    'Aquí hay `None`: nada. ¿Tu función devuelve algo con `return`?');
  R('py.nietAanroepbaar',
    'Dit is {soort}, geen functie, maar je zet er haakjes achter. Heeft een variabele dezelfde naam als een functie?',
    'This is {soort}, not a function, but you put brackets after it. Does a variable have the same name as a function?',
    'Das ist {soort}, keine Funktion, aber du setzt Klammern dahinter. Hat eine Variable denselben Namen wie eine Funktion?',
    'C\'est {soort}, pas une fonction, mais tu mets des parenthèses après. Une variable a-t-elle le même nom qu\'une fonction ?',
    'Esto es {soort}, no una función, pero le pones paréntesis detrás. ¿Hay una variable con el mismo nombre que una función?');
  R('py.aantalArgs',
    '`{functie}` verwacht {verwacht} waarde(n) tussen de haakjes, maar krijgt er {gekregen}.',
    '`{functie}` expects {verwacht} value(s) between the brackets, but gets {gekregen}.',
    '`{functie}` erwartet {verwacht} Wert(e) in den Klammern, bekommt aber {gekregen}.',
    '`{functie}` attend {verwacht} valeur(s) entre les parenthèses, mais en reçoit {gekregen}.',
    '`{functie}` espera {verwacht} valor(es) entre los paréntesis, pero recibe {gekregen}.');
  R('py.teWeinigArgs',
    'De functie krijgt minder waarden tussen de haakjes dan hij nodig heeft.',
    'The function gets fewer values between the brackets than it needs.',
    'Die Funktion bekommt weniger Werte in den Klammern, als sie braucht.',
    'La fonction reçoit moins de valeurs entre les parenthèses qu\'il ne lui en faut.',
    'La función recibe menos valores entre los paréntesis de los que necesita.');
  R('py.nietDoorlopen',
    'Door {soort} kun je niet heen lopen. Wil je een aantal keer herhalen? Gebruik `range(...)`.',
    'You cannot loop through {soort}. Do you want to repeat something a few times? Use `range(...)`.',
    '{Soort} lässt sich nicht Stück für Stück durchgehen. Willst du etwas ein paar Mal wiederholen? Nimm `range(...)`.',
    'Tu ne peux pas parcourir {soort}. Tu veux répéter quelque chose plusieurs fois ? Utilise `range(...)`.',
    'No puedes recorrer {soort}. ¿Quieres repetir algo varias veces? Usa `range(...)`.');
  R('py.len',
    '`len()` werkt op tekst en lijsten, niet op een getal.',
    '`len()` works on text and lists, not on a number.',
    '`len()` funktioniert mit Text und Listen, nicht mit einer Zahl.',
    '`len()` marche avec du texte et des listes, pas avec un nombre.',
    '`len()` funciona con textos y listas, no con un número.');
  R('py.strToewijzen',
    'Je kunt één letter van een tekst niet veranderen. Maak een nieuwe tekst.',
    'You cannot change one letter of a text. Make a new text.',
    'Du kannst nicht einen einzelnen Buchstaben in einem Text ändern. Mach einen neuen Text.',
    'Tu ne peux pas changer une seule lettre d\'un texte. Crée un nouveau texte.',
    'No puedes cambiar una sola letra de un texto. Crea un texto nuevo.');
  R('py.tuple',
    'Een tuple (met ronde haakjes) kun je niet veranderen. Gebruik een lijst met [ ].',
    'You cannot change a tuple (with round brackets). Use a list with [ ].',
    'Ein Tupel (mit runden Klammern) kannst du nicht ändern. Nimm eine Liste mit [ ].',
    'Tu ne peux pas modifier un tuple (avec des parenthèses). Utilise une liste avec [ ].',
    'No puedes cambiar una tupla (con paréntesis). Usa una lista con [ ].');
  R('py.vergelijken',
    'Je vergelijkt tekst met een getal. Maak ze eerst hetzelfde, bijvoorbeeld met `int()`.',
    'You are comparing text with a number. Make them the same kind first, for example with `int()`.',
    'Du vergleichst Text mit einer Zahl. Mach sie zuerst gleich, zum Beispiel mit `int()`.',
    'Tu compares du texte avec un nombre. Rends-les d\'abord du même type, par exemple avec `int()`.',
    'Estás comparando texto con un número. Haz primero que sean del mismo tipo, por ejemplo con `int()`.');
  R('py.vermenigvuldigen',
    'Tekst of een lijst kun je alleen keer een heel getal doen.',
    'You can only multiply text or a list by a whole number.',
    'Text oder eine Liste kannst du nur mit einer ganzen Zahl malnehmen.',
    'Tu ne peux multiplier du texte ou une liste que par un nombre entier.',
    'Un texto o una lista solo se puede multiplicar por un número entero.');
  R('py.lijstPlus',
    'Bij een lijst kun je alleen een lijst optellen. Eén ding erbij? Gebruik `.append(...)`.',
    'You can only add a list to a list. Adding one thing? Use `.append(...)`.',
    'Zu einer Liste kannst du nur eine Liste addieren. Nur ein Ding dazu? Nimm `.append(...)`.',
    'À une liste, tu ne peux ajouter qu\'une liste. Juste un élément en plus ? Utilise `.append(...)`.',
    'A una lista solo puedes sumarle otra lista. ¿Solo quieres añadir una cosa? Usa `.append(...)`.');
  R('py.index',
    'De plek in een lijst of tekst moet een heel getal zijn. Komt hij uit `input()`? Gebruik `int()`.',
    'The position in a list or text must be a whole number. Does it come from `input()`? Use `int()`.',
    'Die Stelle in einer Liste oder einem Text muss eine ganze Zahl sein. Kommt sie aus `input()`? Nimm `int()`.',
    'La position dans une liste ou un texte doit être un nombre entier. Elle vient de `input()` ? Utilise `int()`.',
    'La posición en una lista o un texto tiene que ser un número entero. ¿Viene de `input()`? Usa `int()`.');
  R('py.typeAnders',
    'Deze bewerking past niet bij dit soort waarde (tekst, getal of lijst).',
    'This operation does not fit this kind of value (text, number or list).',
    'Dieser Befehl passt nicht zu dieser Art von Wert (Text, Zahl oder Liste).',
    'Cette opération ne va pas avec ce type de valeur (texte, nombre ou liste).',
    'Esta operación no encaja con este tipo de valor (texto, número o lista).');

  // NameError
  R('py.naamOnbekend',
    'Python kent deze naam niet.',
    'Python does not know this name.',
    'Python kennt diesen Namen nicht.',
    'Python ne connaît pas ce nom.',
    'Python no conoce este nombre.');
  R('py.hoofdletter',
    'Python let op hoofdletters: schrijf `{naam}`.',
    'Python cares about capital letters: write `{naam}`.',
    'Python achtet auf Groß- und Kleinschreibung: Schreib `{naam}`.',
    'Python fait attention aux majuscules : écris `{naam}`.',
    'Python distingue mayúsculas y minúsculas: escribe `{naam}`.');
  R('py.nietGekend',
    '`{naam}` kent Python (nog) niet. Is het goed gespeld? Is het een variabele, geef hem dan eerst een waarde. Bedoel je tekst, zet er dan aanhalingstekens omheen.',
    'Python does not know `{naam}` (yet). Is it spelled right? If it is a variable, give it a value first. If you mean text, put quotes around it.',
    'Python kennt `{naam}` (noch) nicht. Ist es richtig geschrieben? Ist es eine Variable, dann gib ihr zuerst einen Wert. Meinst du Text, dann setz Anführungszeichen drumherum.',
    'Python ne connaît pas (encore) `{naam}`. C\'est bien écrit ? Si c\'est une variable, donne-lui d\'abord une valeur. Si tu veux dire du texte, mets des guillemets autour.',
    'Python no conoce (todavía) `{naam}`. ¿Está bien escrito? Si es una variable, dale primero un valor. Si quieres decir texto, ponle comillas alrededor.');

  // Overige fouten
  R('py.tab',
    'Vooraan de regel staan tabs en spaties door elkaar. Gebruik alleen spaties.',
    'The start of the line mixes tabs and spaces. Use only spaces.',
    'Am Zeilenanfang sind Tabs und Leerzeichen gemischt. Nimm nur Leerzeichen.',
    'Au début de la ligne, il y a des tabulations et des espaces mélangés. Utilise seulement des espaces.',
    'Al principio de la línea hay tabuladores y espacios mezclados. Usa solo espacios.');
  R('py.int',
    '`int()` kan van \'{tekst}\' geen heel getal maken. Alleen cijfers, zonder letters, spaties of komma.',
    '`int()` cannot make a whole number from \'{tekst}\'. Only digits, without letters, spaces or commas.',
    '`int()` kann aus \'{tekst}\' keine ganze Zahl machen. Nur Ziffern, ohne Buchstaben, Leerzeichen oder Komma.',
    '`int()` ne peut pas faire un nombre entier avec \'{tekst}\'. Seulement des chiffres, sans lettres, espaces ni virgule.',
    '`int()` no puede convertir \'{tekst}\' en un número entero. Solo cifras, sin letras, espacios ni comas.');
  R('py.float',
    '`float()` kan van deze tekst geen getal maken. Gebruik een punt, geen komma: 2.5',
    '`float()` cannot make a number from this text. Use a dot, not a comma: 2.5',
    '`float()` kann aus diesem Text keine Zahl machen. Nimm einen Punkt, kein Komma: 2.5',
    '`float()` ne peut pas faire un nombre avec ce texte. Utilise un point, pas une virgule : 2.5',
    '`float()` no puede convertir este texto en un número. Usa un punto, no una coma: 2.5');
  R('py.math',
    'Deze berekening kan niet, bijvoorbeeld de wortel van een negatief getal.',
    'This calculation is not possible, for example the square root of a negative number.',
    'Diese Rechnung geht nicht, zum Beispiel die Wurzel aus einer negativen Zahl.',
    'Ce calcul est impossible, par exemple la racine carrée d\'un nombre négatif.',
    'Este cálculo no se puede hacer, por ejemplo la raíz cuadrada de un número negativo.');
  R('py.randint',
    'Bij `random.randint(a, b)` moet het eerste getal kleiner zijn dan het tweede.',
    'In `random.randint(a, b)` the first number must be smaller than the second.',
    'Bei `random.randint(a, b)` muss die erste Zahl kleiner sein als die zweite.',
    'Dans `random.randint(a, b)`, le premier nombre doit être plus petit que le second.',
    'En `random.randint(a, b)` el primer número tiene que ser menor que el segundo.');
  R('py.nietInLijst',
    'Die waarde staat niet in de lijst.',
    'That value is not in the list.',
    'Dieser Wert steht nicht in der Liste.',
    'Cette valeur n\'est pas dans la liste.',
    'Ese valor no está en la lista.');
  R('py.waardeAnders',
    'Deze waarde kan hier niet.',
    'This value does not work here.',
    'Dieser Wert geht hier nicht.',
    'Cette valeur ne marche pas ici.',
    'Este valor no vale aquí.');
  R('py.nul',
    'Je deelt door nul. Dat kan niet, ook niet in Python.',
    'You are dividing by zero. That is not possible, not even in Python.',
    'Du teilst durch null. Das geht nicht, auch nicht in Python.',
    'Tu divises par zéro. C\'est impossible, même en Python.',
    'Estás dividiendo entre cero. Eso no se puede, tampoco en Python.');
  R('py.strIndex',
    'Die plek in de tekst bestaat niet. Tellen begint bij 0.',
    'That position in the text does not exist. Counting starts at 0.',
    'Diese Stelle im Text gibt es nicht. Gezählt wird ab 0.',
    'Cette position dans le texte n\'existe pas. On compte à partir de 0.',
    'Esa posición del texto no existe. Se empieza a contar desde 0.');
  R('py.popLeeg',
    'De lijst is leeg; er valt niets uit te halen.',
    'The list is empty; there is nothing to take out.',
    'Die Liste ist leer; da gibt es nichts herauszunehmen.',
    'La liste est vide : il n\'y a rien à retirer.',
    'La lista está vacía: no hay nada que sacar.');
  R('py.lijstIndex',
    'Die plek in de lijst bestaat niet. Tellen begint bij 0, dus de laatste plek is `len(lijst) - 1`.',
    'That position in the list does not exist. Counting starts at 0, so the last position is `len(my_list) - 1`.',
    'Diese Stelle in der Liste gibt es nicht. Gezählt wird ab 0, also ist die letzte Stelle `len(liste) - 1`.',
    'Cette position dans la liste n\'existe pas. On compte à partir de 0, donc la dernière position est `len(liste) - 1`.',
    'Esa posición de la lista no existe. Se empieza a contar desde 0, así que la última posición es `len(lista) - 1`.');
  R('py.sleutelNaam',
    '`{sleutel}` staat niet in het woordenboek.',
    '`{sleutel}` is not in the dictionary.',
    '`{sleutel}` steht nicht im Wörterbuch.',
    '`{sleutel}` n\'est pas dans le dictionnaire.',
    '`{sleutel}` no está en el diccionario.');
  R('py.sleutel',
    'Die sleutel staat niet in het woordenboek.',
    'That key is not in the dictionary.',
    'Dieser Schlüssel steht nicht im Wörterbuch.',
    'Cette clé n\'est pas dans le dictionnaire.',
    'Esa clave no está en el diccionario.');
  R('py.schildpad',
    'De schildpad kent `{attr}` niet. Kijk hoe je het spelt, bijvoorbeeld `forward`, `left`, `right`, `color`, `penup`.',
    'The turtle does not know `{attr}`. Check the spelling, for example `forward`, `left`, `right`, `color`, `penup`.',
    'Die Schildkröte kennt `{attr}` nicht. Prüf, wie du es schreibst, zum Beispiel `forward`, `left`, `right`, `color`, `penup`.',
    'La tortue ne connaît pas `{attr}`. Vérifie l\'orthographe, par exemple `forward`, `left`, `right`, `color`, `penup`.',
    'La tortuga no conoce `{attr}`. Revisa cómo lo escribes, por ejemplo `forward`, `left`, `right`, `color`, `penup`.');
  R('py.attr',
    '{Soort} kent `{attr}` niet. Is het goed gespeld?',
    '{Soort} does not know `{attr}`. Is it spelled right?',
    '{Soort} kennt `{attr}` nicht. Ist es richtig geschrieben?',
    '{Soort} ne connaît pas `{attr}`. C\'est bien écrit ?',
    '{Soort} no conoce `{attr}`. ¿Está bien escrito?');
  R('py.attrAnders',
    'Dit ding kent die functie of eigenschap niet.',
    'This thing does not know that function or property.',
    'Dieses Ding kennt diese Funktion oder Eigenschaft nicht.',
    'Cet objet ne connaît pas cette fonction ou propriété.',
    'Esta cosa no conoce esa función o propiedad.');
  R('py.importNaam',
    '`{module}` is er hier niet. Je kunt bijvoorbeeld `turtle`, `random`, `math` en `time` gebruiken, of een eigen bestand.',
    '`{module}` is not available here. You can use, for example, `turtle`, `random`, `math` and `time`, or your own file.',
    '`{module}` gibt es hier nicht. Du kannst zum Beispiel `turtle`, `random`, `math` und `time` benutzen oder eine eigene Datei.',
    '`{module}` n\'existe pas ici. Tu peux utiliser par exemple `turtle`, `random`, `math` et `time`, ou ton propre fichier.',
    '`{module}` no está disponible aquí. Puedes usar, por ejemplo, `turtle`, `random`, `math` y `time`, o un archivo tuyo.');
  R('py.import',
    'Die module is er hier niet. Je kunt bijvoorbeeld `turtle`, `random`, `math` en `time` gebruiken, of een eigen bestand.',
    'That module is not available here. You can use, for example, `turtle`, `random`, `math` and `time`, or your own file.',
    'Dieses Modul gibt es hier nicht. Du kannst zum Beispiel `turtle`, `random`, `math` und `time` benutzen oder eine eigene Datei.',
    'Ce module n\'existe pas ici. Tu peux utiliser par exemple `turtle`, `random`, `math` et `time`, ou ton propre fichier.',
    'Ese módulo no está disponible aquí. Puedes usar, por ejemplo, `turtle`, `random`, `math` y `time`, o un archivo tuyo.');
  R('py.recursie',
    'Een functie roept zichzelf steeds opnieuw aan en stopt nooit.',
    'A function keeps calling itself and never stops.',
    'Eine Funktion ruft sich immer wieder selbst auf und hört nie auf.',
    'Une fonction s\'appelle elle-même encore et encore et ne s\'arrête jamais.',
    'Una función se llama a sí misma una y otra vez y nunca para.');
  R('py.unboundNaam',
    'In je functie verander je `{naam}` voordat die daar een waarde heeft. Geef de waarde mee tussen de haakjes en geef het resultaat terug met `return`.',
    'In your function you change `{naam}` before it has a value there. Pass the value in between the brackets and give the result back with `return`.',
    'In deiner Funktion änderst du `{naam}`, bevor es dort einen Wert hat. Gib den Wert in den Klammern mit und gib das Ergebnis mit `return` zurück.',
    'Dans ta fonction, tu modifies `{naam}` avant qu\'elle ait une valeur à cet endroit. Passe la valeur entre les parenthèses et renvoie le résultat avec `return`.',
    'En tu función cambias `{naam}` antes de que tenga un valor ahí. Pasa el valor entre los paréntesis y devuelve el resultado con `return`.');
  R('py.unbound',
    'In je functie verander je een variabele voordat die daar een waarde heeft. Geef de waarde mee tussen de haakjes en geef het resultaat terug met `return`.',
    'In your function you change a variable before it has a value there. Pass the value in between the brackets and give the result back with `return`.',
    'In deiner Funktion änderst du eine Variable, bevor sie dort einen Wert hat. Gib den Wert in den Klammern mit und gib das Ergebnis mit `return` zurück.',
    'Dans ta fonction, tu modifies une variable avant qu\'elle ait une valeur à cet endroit. Passe la valeur entre les parenthèses et renvoie le résultat avec `return`.',
    'En tu función cambias una variable antes de que tenga un valor ahí. Pasa el valor entre los paréntesis y devuelve el resultado con `return`.');
  R('py.overflow',
    'Dit getal wordt te groot.',
    'This number is getting too big.',
    'Diese Zahl wird zu groß.',
    'Ce nombre devient trop grand.',
    'Este número se hace demasiado grande.');
  R('py.assert',
    'Een `assert` klopt niet.',
    'An `assert` is not true.',
    'Ein `assert` stimmt nicht.',
    'Un `assert` n\'est pas vrai.',
    'Un `assert` no se cumple.');
  R('py.timeout',
    'Je programma duurde te lang. Zit er een herhaling in die nooit stopt?',
    'Your program took too long. Is there a loop that never stops?',
    'Dein Programm hat zu lange gedauert. Gibt es eine Schleife, die nie aufhört?',
    'Ton programme a pris trop de temps. Y a-t-il une boucle qui ne s\'arrête jamais ?',
    'Tu programa ha tardado demasiado. ¿Hay algún bucle que no para nunca?');
  R('py.misgegaan',
    'Er ging iets mis.',
    'Something went wrong.',
    'Etwas ist schiefgegangen.',
    'Quelque chose s\'est mal passé.',
    'Algo ha salido mal.');

  /* ---------- Taalkeuze en T() ---------- */
  var gevraagd = '';
  try { gevraagd = new URLSearchParams(location.search).get('taal') || ''; } catch (e) { /* geen location (test) */ }
  var taal = TALEN.indexOf(gevraagd) >= 0 ? gevraagd : 'nl';

  function T(sleutel, waarden) {
    var s = W[taal][sleutel];
    if (s === undefined) s = W.en[sleutel];
    if (s === undefined) s = W.nl[sleutel];
    if (s === undefined) return sleutel;
    if (!waarden) return s;
    // Eén keer vervangen: tekst uit de code van het kind (bv. '{x}') wordt niet opnieuw vervangen.
    return s.replace(/\{(\w+)\}/g, function (heel, k) {
      return Object.prototype.hasOwnProperty.call(waarden, k) ? String(waarden[k]) : heel;
    });
  }

  /* Statische HTML vertalen: data-t (tekst), data-t-title, data-t-aria (aria-label), data-t-leeg (data-leeg). */
  function vertaalPagina(doc) {
    doc = doc || document;
    doc.documentElement.lang = taal;
    doc.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = T(el.getAttribute('data-t')); });
    doc.querySelectorAll('[data-t-title]').forEach(function (el) { el.title = T(el.getAttribute('data-t-title')); });
    doc.querySelectorAll('[data-t-aria]').forEach(function (el) { el.setAttribute('aria-label', T(el.getAttribute('data-t-aria'))); });
    doc.querySelectorAll('[data-t-leeg]').forEach(function (el) { el.setAttribute('data-leeg', T(el.getAttribute('data-t-leeg'))); });
  }

  window.TrinketTaal = { taal: taal, talen: TALEN.slice(), T: T, woorden: W, vertaalPagina: vertaalPagina };
  if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = taal;
})();
