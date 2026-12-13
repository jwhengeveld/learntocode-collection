/*
 * De taal van de editor (13-12-2026): `?taal=nl|en|de|fr|es` in het adres (de app kiest), anders Nederlands. Bepaalt de
 * trefwoorden die Hedy leest en kleurt (Hedy leest in elke taal ook de Engelse), de foutteksten (hedy_brug) en de
 * teksten hieronder. Ook stil.html en de vertaler (vertaler.js) krijgen `?taal=` mee.
 *
 * EUPL-1.2, net als de rest van deze editor.
 */
export type Taal = 'nl' | 'en' | 'de' | 'fr' | 'es';
export const TALEN: readonly Taal[] = ['nl', 'en', 'de', 'fr', 'es'];

export const TAAL: Taal = (() => {
  try {
    const t = new URLSearchParams(location.search).get('taal');
    if (t && (TALEN as readonly string[]).includes(t)) return t as Taal;
  } catch {
    /* geen adres */
  }
  return 'nl';
})();

/** Het Hedy-trefwoord `print` in de taal van de editor (uit de trefwoordbestanden van Hedy). */
const PRINT: Record<Taal, string> = { nl: 'print', en: 'print', de: 'drucke', fr: 'affiche', es: 'imprimir' };

type Sleutel =
  | 'voeruit'
  | 'stop'
  | 'laden'
  | 'bron'
  | 'code'
  | 'uitvoer'
  | 'jouwCode'
  | 'antwoord'
  | 'toets'
  | 'nietGestart'
  | 'nietGestartKort'
  | 'draait'
  | 'gestopt'
  | 'leeg'
  | 'regel'
  | 'nakijken'
  | 'teLang'
  | 'nul'
  | 'lijst'
  | 'zichzelf'
  | 'naam'
  | 'misLopen'
  | 'hierKomt';

const TEKSTEN: Record<Taal, Record<Sleutel, string>> = {
  nl: {
    voeruit: 'Voer uit',
    stop: 'Stop',
    laden: 'Even laden…',
    bron: 'Bron',
    code: 'Code',
    uitvoer: 'Uitvoer',
    jouwCode: 'Jouw code',
    antwoord: 'Typ je antwoord',
    toets: 'Druk op een toets op je toetsenbord.',
    nietGestart: 'De editor kon niet opstarten. Laad de pagina opnieuw.',
    nietGestartKort: 'De editor kon niet opstarten.',
    draait: 'Je programma draait…',
    gestopt: 'Gestopt.',
    leeg: 'Je programma werkt, maar het laat niets zien. Gebruik `{print}` of teken iets.',
    regel: 'Regel {n}',
    nakijken: 'nakijken',
    teLang: 'Je programma duurt te lang. Zit er een herhaling in die nooit stopt?',
    nul: 'Je deelt door nul. Dat kan niet.',
    lijst: 'Je gebruikt een plek in een lijst die niet bestaat, of de lijst is leeg.',
    zichzelf: 'Je programma roept zichzelf te vaak aan.',
    naam: 'Je gebruikt een naam die nog geen waarde heeft.',
    misLopen: 'Er ging iets mis tijdens het uitvoeren van je programma.',
    hierKomt: 'Hier komt wat je programma doet',
  },
  en: {
    voeruit: 'Run',
    stop: 'Stop',
    laden: 'Loading…',
    bron: 'Source',
    code: 'Code',
    uitvoer: 'Output',
    jouwCode: 'Your code',
    antwoord: 'Type your answer',
    toets: 'Press a key on your keyboard.',
    nietGestart: 'The editor could not start. Reload the page.',
    nietGestartKort: 'The editor could not start.',
    draait: 'Your program is running…',
    gestopt: 'Stopped.',
    leeg: 'Your program works, but it does not show anything. Use `{print}` or draw something.',
    regel: 'Line {n}',
    nakijken: 'checking',
    teLang: 'Your program takes too long. Is there a loop that never stops?',
    nul: 'You are dividing by zero. That is not possible.',
    lijst: 'You use a place in a list that does not exist, or the list is empty.',
    zichzelf: 'Your program calls itself too often.',
    naam: 'You use a name that does not have a value yet.',
    misLopen: 'Something went wrong while running your program.',
    hierKomt: 'This is where you will see what your program does',
  },
  de: {
    voeruit: 'Ausführen',
    stop: 'Stopp',
    laden: 'Lädt…',
    bron: 'Quellcode',
    code: 'Code',
    uitvoer: 'Ausgabe',
    jouwCode: 'Dein Code',
    antwoord: 'Schreib deine Antwort',
    toets: 'Drück eine Taste auf deiner Tastatur.',
    nietGestart: 'Der Editor konnte nicht starten. Lade die Seite neu.',
    nietGestartKort: 'Der Editor konnte nicht starten.',
    draait: 'Dein Programm läuft…',
    gestopt: 'Gestoppt.',
    leeg: 'Dein Programm funktioniert, aber es zeigt nichts an. Benutze `{print}` oder zeichne etwas.',
    regel: 'Zeile {n}',
    nakijken: 'Überprüfen',
    teLang: 'Dein Programm dauert zu lange. Gibt es eine Wiederholung, die nie aufhört?',
    nul: 'Du teilst durch null. Das geht nicht.',
    lijst: 'Du benutzt eine Stelle in einer Liste, die es nicht gibt, oder die Liste ist leer.',
    zichzelf: 'Dein Programm ruft sich selbst zu oft auf.',
    naam: 'Du benutzt einen Namen, der noch keinen Wert hat.',
    misLopen: 'Beim Ausführen deines Programms ist etwas schiefgegangen.',
    hierKomt: 'Hier siehst du, was dein Programm macht',
  },
  fr: {
    voeruit: 'Exécuter',
    stop: 'Stop',
    laden: 'Chargement…',
    bron: 'Code source',
    code: 'Code',
    uitvoer: 'Résultat',
    jouwCode: 'Ton code',
    antwoord: 'Écris ta réponse',
    toets: 'Appuie sur une touche de ton clavier.',
    nietGestart: 'L’éditeur n’a pas pu démarrer. Recharge la page.',
    nietGestartKort: 'L’éditeur n’a pas pu démarrer.',
    draait: 'Ton programme tourne…',
    gestopt: 'Arrêté.',
    leeg: 'Ton programme marche, mais il n’affiche rien. Utilise `{print}` ou dessine quelque chose.',
    regel: 'Ligne {n}',
    nakijken: 'vérification',
    teLang: 'Ton programme dure trop longtemps. Y a-t-il une répétition qui ne s’arrête jamais ?',
    nul: 'Tu divises par zéro. Ce n’est pas possible.',
    lijst: 'Tu utilises une place dans une liste qui n’existe pas, ou la liste est vide.',
    zichzelf: 'Ton programme s’appelle lui-même trop souvent.',
    naam: 'Tu utilises un nom qui n’a pas encore de valeur.',
    misLopen: 'Quelque chose s’est mal passé pendant l’exécution de ton programme.',
    hierKomt: 'Ici tu verras ce que fait ton programme',
  },
  es: {
    voeruit: 'Ejecutar',
    stop: 'Parar',
    laden: 'Cargando…',
    bron: 'Código fuente',
    code: 'Código',
    uitvoer: 'Salida',
    jouwCode: 'Tu código',
    antwoord: 'Escribe tu respuesta',
    toets: 'Pulsa una tecla de tu teclado.',
    nietGestart: 'El editor no ha podido arrancar. Vuelve a cargar la página.',
    nietGestartKort: 'El editor no ha podido arrancar.',
    draait: 'Tu programa se está ejecutando…',
    gestopt: 'Parado.',
    leeg: 'Tu programa funciona, pero no muestra nada. Usa `{print}` o dibuja algo.',
    regel: 'Línea {n}',
    nakijken: 'comprobar',
    teLang: 'Tu programa tarda demasiado. ¿Hay alguna repetición que no se para nunca?',
    nul: 'Estás dividiendo entre cero. Eso no se puede.',
    lijst: 'Usas un sitio de una lista que no existe, o la lista está vacía.',
    zichzelf: 'Tu programa se llama a sí mismo demasiadas veces.',
    naam: 'Usas un nombre que todavía no tiene valor.',
    misLopen: 'Algo ha salido mal al ejecutar tu programa.',
    hierKomt: 'Aquí verás lo que hace tu programa',
  },
};

/** Een tekst in de taal van de editor; {n} en {print} worden ingevuld. */
export function T(sleutel: Sleutel, waarden: Record<string, string | number> = {}): string {
  const s = TEKSTEN[TAAL][sleutel] ?? TEKSTEN.nl[sleutel];
  return s.replace(/\{(\w+)\}/g, (h, k) => (k === 'print' ? PRINT[TAAL] : k in waarden ? String(waarden[k]) : h));
}

/** Voor de test: alle sleutels per taal. */
export const _TEKSTEN = TEKSTEN;
