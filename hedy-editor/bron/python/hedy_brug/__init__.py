"""De brug tussen de editor (JavaScript, in een Web Worker) en de Hedy-transpiler (Python, in Pyodide).

Dit bestand valt onder de EUPL-1.2, net als het hedy-pakket waar het mee samen draait (zie bron.html).

vertaal(code, level, taal='nl') geeft een JSON-tekst terug (taal: nl, en, de, fr of es; de trefwoorden en de foutteksten
volgen de taal, en Hedy leest in elke taal ook de Engelse trefwoorden):
  {"ok": true, "python": "...", "turtle": bool, "pressed": bool, "clear": bool, "music": bool, "sleep": bool,
   "commands": [...], "regels": [[py_van, py_tot, hedy_regel], ...], "waarschuwing"?: {...}}
  {"ok": false, "fout": {"code": "Var Undefined", "regel": 2, "tekst": "..."}, "commands": []}
De foutteksten komen uit Hedy's eigen vertalingen (messages.po), zie foutteksten-<taal>.json, plus EIGEN hieronder waar
Hedy's vertaling ontbreekt of niet goed loopt.
"""
import json
import os
import re
import warnings

warnings.filterwarnings('ignore')

import hedy  # noqa: E402
from hedy import exceptions, external  # noqa: E402
from hedy import error as hedy_error  # noqa: E402
from hedy import translation as hedy_translation  # noqa: E402

HIER = os.path.dirname(__file__)
TALEN = ('nl', 'en', 'de', 'fr', 'es')

# Eigen teksten: waar messages.po niets heeft, of waar de Hedy-tekst een taalfout bevat of niet loopt voor een kind.
# Woorden tussen {} vult Hedy zelf in (trefwoorden in de taal van de code, regelnummers, namen).
EIGEN = {
    'nl': {
        'Empty Program': 'Je programma is nog leeg. Typ eerst een commando, bijvoorbeeld `{print}`.',
        'Nested Function': 'Je mag geen functie maken binnen een andere functie.',
        'Function Undefined': 'Je gebruikt de functie `{name}`, maar die heb je nog niet gemaakt met `{define}`.',
        'Access Before Assign': 'Je gebruikt de variabele `{name}` op regel {access_line_number}, maar je geeft hem pas later een waarde. Zet de regel met `{is}` hoger.',
        'Cyclic Var Definition': 'Je gebruikt de variabele `{variable}` rechts van `{is}`, maar hij heeft nog geen waarde. Geef hem eerst een waarde.',
        'Lonely Text': 'Op regel {line_number} staat tekst zonder commando. Zet er een commando voor, bijvoorbeeld `{print}`.',
        'Too Many Indents': 'Op regel {line_number} staan te veel spaties: {leading_spaces} is te veel.',
        'Unused Variable': 'Je maakte de variabele `{variable_name}` op regel {line_number}, maar je gebruikt hem nergens.',
        'Invalid Error Skipped': 'Er zit een fout in je programma.',
    },
    'en': {
        'Missing Command': 'It looks like you forgot a command on line {line_number}.',
        'Missing Inner Command': 'It looks like you forgot to fill in the `{command}` command on line {line_number}.',
        'Empty Program': 'Your program is still empty. Type a command first, for example `{print}`.',
        'Nested Function': 'You cannot make a function inside another function.',
        'Function Undefined': 'You use the function `{name}`, but you have not made it yet with `{define}`.',
        'Access Before Assign': 'You use the variable `{name}` on line {access_line_number}, but you only give it a value later. Move the line with `{is}` up.',
        'Cyclic Var Definition': 'You use the variable `{variable}` to the right of `{is}`, but it has no value yet. Give it a value first.',
        'Lonely Text': 'Line {line_number} has text without a command. Put a command in front of it, for example `{print}`.',
        'Too Many Indents': 'Line {line_number} has too many spaces: {leading_spaces} is too many.',
        'Unused Variable': 'You made the variable `{variable_name}` on line {line_number}, but you never use it.',
        'Invalid Error Skipped': 'There is a mistake in your program.',
    },
    'de': {
        'Has Blanks': 'Dein Code ist noch nicht fertig: Es gibt noch Lücken, die du mit Code füllen musst.',
        'Empty Program': 'Dein Programm ist noch leer. Schreib zuerst einen Befehl, zum Beispiel `{print}`.',
        'Nested Function': 'Du kannst keine Funktion in einer anderen Funktion erstellen.',
        'Function Undefined': 'Du benutzt die Funktion `{name}`, aber du hast sie noch nicht mit `{define}` erstellt.',
        'Access Before Assign': 'Du benutzt die Variable `{name}` in Zeile {access_line_number}, aber sie bekommt erst später einen Wert. Schieb die Zeile mit `{is}` weiter nach oben.',
        'Cyclic Var Definition': 'Du benutzt die Variable `{variable}` rechts von `{is}`, aber sie hat noch keinen Wert. Gib ihr zuerst einen Wert.',
        'Lonely Text': 'In Zeile {line_number} steht Text ohne Befehl. Schreib einen Befehl davor, zum Beispiel `{print}`.',
        'Too Many Indents': 'In Zeile {line_number} stehen zu viele Leerzeichen: {leading_spaces} sind zu viele.',
        'Too Few Indents': 'In Zeile {line_number} stehen zu wenige Leerzeichen ({leading_spaces}). Füge ein Leerzeichen hinzu.',
        'Unused Variable': 'Du hast die Variable `{variable_name}` in Zeile {line_number} erstellt, aber du benutzt sie nirgends.',
        'Invalid Error Skipped': 'In deinem Programm ist ein Fehler.',
        'Incomplete': 'Beim Befehl `{incomplete_command}` in Zeile {line_number} fehlt noch etwas. Kannst du es ergänzen?',
        'Missing Additional Command': 'Beim Befehl `{command}` in Zeile {line_number} fehlt etwas. Probier es mit `{missing_command}`.',
        'Missing Colon Error': 'Nach `{command}` gehört am Ende von Zeile {line_number} ein `:`.',
        'Missing Square Brackets': 'Um die Liste in Zeile {line_number} gehören eckige Klammern `[]`.',
        'Missing Variable': 'Vor `{command}` fehlt am Anfang der Zeile eine Variable.',
        'Misspelled At Command': 'In Zeile {line_number} ist `{invalid_argument}` falsch geschrieben. Schreib `{command}`.',
        'Non Decimal Variable': 'In Zeile {line_number} steht eine Zahl, die Hedy nicht kennt. Nimm eine normale Zahl, zum Beispiel 2.',
        'Runtime Value Error': '`{command}` hat einen Wert bekommen, der nicht geht: `{value}`. {tip}.',
        'Runtime Values Error': '`{command}` hat Werte bekommen, die nicht gehen: `{value}` und `{value}`. {tip}.',
        'Wrong Number of Arguments': 'Die Funktion {name} bekommt {used_number} Werte, braucht aber {defined_number}.',
    },
    'fr': {
        'Missing Command': 'On dirait que tu as oublié une commande à la ligne {line_number}.',
        'Missing Inner Command': 'On dirait que tu as oublié de compléter la commande `{command}` à la ligne {line_number}.',
        'Empty Program': 'Ton programme est encore vide. Écris d’abord une commande, par exemple `{print}`.',
        'Nested Function': 'Tu ne peux pas créer une fonction à l’intérieur d’une autre fonction.',
        'Function Undefined': 'Tu utilises la fonction `{name}`, mais tu ne l’as pas encore créée avec `{define}`.',
        'Access Before Assign': 'Tu utilises la variable `{name}` à la ligne {access_line_number}, mais elle ne reçoit sa valeur que plus tard. Remonte la ligne avec `{is}`.',
        'Cyclic Var Definition': 'Tu utilises la variable `{variable}` à droite de `{is}`, mais elle n’a pas encore de valeur. Donne-lui d’abord une valeur.',
        'Lonely Text': 'À la ligne {line_number}, il y a du texte sans commande. Mets une commande devant, par exemple `{print}`.',
        'Too Many Indents': 'À la ligne {line_number}, il y a trop d’espaces : {leading_spaces}, c’est trop.',
        'Too Few Indents': 'À la ligne {line_number}, il n’y a pas assez d’espaces ({leading_spaces}). Ajoute un espace.',
        'Unused Variable': 'Tu as créé la variable `{variable_name}` à la ligne {line_number}, mais tu ne l’utilises nulle part.',
        'Invalid Error Skipped': 'Il y a une erreur dans ton programme.',
        'Else Without If Error': 'À la ligne {line_number}, il y a un `{else}` avant un `{if}`. Écris d’abord un `{if}`, puis le `{else}`.',
        'Incomplete': 'Il manque quelque chose à la commande `{incomplete_command}` à la ligne {line_number}. Tu peux le compléter ?',
        'Missing Additional Command': 'Il manque quelque chose à la commande `{command}` à la ligne {line_number}. Essaie avec `{missing_command}`.',
        'Missing Colon Error': 'Après `{command}`, il faut un `:` à la fin de la ligne {line_number}.',
        'Missing Square Brackets': 'Il faut des crochets `[]` autour de la liste de la ligne {line_number}.',
        'Missing Variable': 'Il manque une variable au début de la ligne, avant `{command}`.',
        'Misspelled At Command': 'À la ligne {line_number}, `{invalid_argument}` est mal écrit. Écris `{command}`.',
        'Non Decimal Variable': 'À la ligne {line_number}, il y a un nombre que Hedy ne connaît pas. Utilise un nombre normal, par exemple 2.',
        'Runtime Value Error': '`{command}` a reçu une valeur qui ne va pas : `{value}`. {tip}.',
        'Runtime Values Error': '`{command}` a reçu des valeurs qui ne vont pas : `{value}` et `{value}`. {tip}.',
        'Wrong Number of Arguments': 'La fonction {name} reçoit {used_number} valeurs, mais il lui en faut {defined_number}.',
    },
    'es': {
        'Missing Command': 'Parece que has olvidado un comando en la línea {line_number}.',
        'Missing Inner Command': 'Parece que has olvidado completar el comando `{command}` en la línea {line_number}.',
        'Empty Program': 'Tu programa todavía está vacío. Escribe primero un comando, por ejemplo `{print}`.',
        'Nested Function': 'No puedes crear una función dentro de otra función.',
        'Function Undefined': 'Usas la función `{name}`, pero todavía no la has creado con `{define}`.',
        'Access Before Assign': 'Usas la variable `{name}` en la línea {access_line_number}, pero no le das un valor hasta más tarde. Sube la línea con `{is}`.',
        'Cyclic Var Definition': 'Usas la variable `{variable}` a la derecha de `{is}`, pero todavía no tiene valor. Dale primero un valor.',
        'Lonely Text': 'En la línea {line_number} hay texto sin comando. Pon un comando delante, por ejemplo `{print}`.',
        'Too Many Indents': 'En la línea {line_number} hay demasiados espacios: {leading_spaces} son demasiados.',
        'Unused Variable': 'Has creado la variable `{variable_name}` en la línea {line_number}, pero no la usas en ningún sitio.',
        'Invalid Error Skipped': 'Hay un error en tu programa.',
    },
}

# Algemene meldingen van deze brug zelf.
ALGEMEEN = {
    'fout': {'nl': 'Er zit een fout in je programma.', 'en': 'There is a mistake in your program.', 'de': 'In deinem Programm ist ein Fehler.',
             'fr': 'Il y a une erreur dans ton programme.', 'es': 'Hay un error en tu programa.'},
    'groot': {'nl': 'Je programma is te ingewikkeld om te lezen. Maak het wat kleiner.', 'en': 'Your program is too complicated to read. Make it a bit smaller.',
              'de': 'Dein Programm ist zu kompliziert zum Lesen. Mach es etwas kleiner.', 'fr': 'Ton programme est trop compliqué à lire. Rends-le un peu plus petit.',
              'es': 'Tu programa es demasiado complicado para leerlo. Hazlo un poco más pequeño.'},
    'intern': {'nl': 'Er ging iets mis bij het lezen van je code. Kijk je code nog eens na.', 'en': 'Something went wrong while reading your code. Check your code again.',
               'de': 'Beim Lesen deines Codes ist etwas schiefgegangen. Schau dir deinen Code noch einmal an.',
               'fr': 'Quelque chose s’est mal passé en lisant ton code. Vérifie encore ton code.',
               'es': 'Algo ha salido mal al leer tu código. Revisa tu código otra vez.'},
}

_teksten = {}


def teksten(taal):
    """Hedy's foutteksten in deze taal (messages.po) met EIGEN eroverheen; eenmalig ingelezen."""
    if taal not in _teksten:
        with open(os.path.join(HIER, f'foutteksten-{taal}.json'), encoding='utf8') as f:
            t = json.load(f)
        t.update(EIGEN.get(taal, {}))
        _teksten[taal] = t
    return _teksten[taal]


LANG = 'nl'  # de taal van de vertaling die nu loopt (vertaal zet hem)


def _gettext(s):
    t = teksten(LANG)
    if s in t:
        return t[s]
    return teksten('en').get(s, s) if LANG != 'en' else s


external.initialize_gettext(_gettext)
# Geen HTML in de foutteksten: woorden uit de code blijven tussen backticks staan; de editor maakt er <code> van.
hedy_error.style_command = lambda c: '`' + str(c) + '`'


class _Leeg(dict):
    def __missing__(self, k):
        return '…'


def _tekst(ex):
    """Hedy's eigen get_error_text, met een veilige terugval als een vertaling niet past bij de argumenten."""
    try:
        return hedy_error.get_error_text(ex, LANG)
    except Exception:
        sjabloon = _gettext(ex.error_code)
        if sjabloon == ex.error_code:
            sjabloon = ALGEMEEN['fout'][LANG]
        args = _Leeg()
        for k, v in (ex.arguments or {}).items():
            args[k] = v if not isinstance(v, list) else ', '.join(map(str, v))
        for k in re.findall(r'\{([a-z_]+)\}', sjabloon):
            if k not in args:
                try:
                    args[k] = hedy_translation.translate_keyword_from_en(k, LANG)
                except Exception:
                    pass
        try:
            return sjabloon.format_map(args)
        except Exception:
            return sjabloon


def _regel(ex):
    loc = getattr(ex, 'error_location', None)
    if loc:
        try:
            return int(loc[0])
        except Exception:
            return None
    args = getattr(ex, 'arguments', {}) or {}
    for k in ('line_number', 'access_line_number'):
        if isinstance(args.get(k), int):
            return args[k]
    return None


def _fout(ex):
    return {'code': ex.error_code, 'regel': _regel(ex), 'tekst': _tekst(ex)}


def _regels(resultaat):
    """Welke Python-regels bij welke Hedy-regel horen (om een fout tijdens het draaien terug te vinden)."""
    uit = []
    try:
        for m in resultaat.source_map.get_result().values():
            p, h = m['python_range'], m['hedy_range']
            uit.append([p['from_line'], p['to_line'], h['from_line']])
    except Exception:
        pass
    return uit


def _goed(r, waarschuwing=None):
    uit = {
        'ok': True,
        'python': r.code,
        'turtle': bool(r.has_turtle),
        'pressed': bool(r.has_pressed),
        'clear': bool(r.has_clear),
        'music': bool(r.has_music),
        'sleep': bool(r.has_sleep),
        'commands': list(r.commands or []),
        'regels': _regels(r),
    }
    if waarschuwing:
        uit['waarschuwing'] = waarschuwing
    return uit


def vertaal(code, level, taal='nl'):
    global LANG
    LANG = taal if taal in TALEN else 'nl'
    level = int(level)
    if not code.strip():
        ex = exceptions.HedyException('Empty Program')
        return json.dumps({'ok': False, 'fout': {'code': 'Empty Program', 'regel': None, 'tekst': _tekst(ex)}, 'commands': []})
    try:
        r = hedy.transpile(code, level, LANG)
        return json.dumps(_goed(r))
    except (exceptions.InvalidSpaceException, exceptions.UnusedVariableException) as ex:
        # Een waarschuwing: Hedy heeft het zelf hersteld en draait de herstelde code.
        if ex.fixed_result is not None:
            return json.dumps(_goed(ex.fixed_result, _fout(ex)))
        return json.dumps({'ok': False, 'fout': _fout(ex), 'commands': []})
    except exceptions.HedyException as ex:
        return json.dumps({'ok': False, 'fout': _fout(ex), 'commands': []})
    except RecursionError:
        return json.dumps({'ok': False, 'fout': {'code': 'Too Big', 'regel': None, 'tekst': ALGEMEEN['groot'][LANG]}, 'commands': []})
    except Exception as ex:  # een fout in de transpiler zelf
        return json.dumps({'ok': False, 'fout': {'code': 'Intern', 'regel': None, 'tekst': ALGEMEEN['intern'][LANG], 'detail': type(ex).__name__ + ': ' + str(ex)[:300]}, 'commands': []})
