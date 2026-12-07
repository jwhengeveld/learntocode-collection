"""De brug tussen de editor (JavaScript, in een Web Worker) en de Hedy-transpiler (Python, in Pyodide).

Dit bestand valt onder de EUPL-1.2, net als het hedy-pakket waar het mee samen draait (zie bron.html).

vertaal(code, level) geeft een JSON-tekst terug:
  {"ok": true, "python": "...", "turtle": bool, "pressed": bool, "clear": bool, "music": bool, "sleep": bool,
   "commands": [...], "regels": [[py_van, py_tot, hedy_regel], ...], "waarschuwing"?: {...}}
  {"ok": false, "fout": {"code": "Var Undefined", "regel": 2, "tekst": "..."}, "commands": []}
De foutteksten komen uit Hedy's eigen vertalingen (messages.po, Nederlands), zie foutteksten-nl.json.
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
with open(os.path.join(HIER, 'foutteksten-nl.json'), encoding='utf8') as f:
    NL = json.load(f)

# Eigen teksten: waar messages.po niets heeft, of waar de Hedy-tekst een taalfout bevat.
EIGEN = {
    'Empty Program': 'Je programma is nog leeg. Typ eerst een commando, bijvoorbeeld `{print}`.',
    'Nested Function': 'Je mag geen functie maken binnen een andere functie.',
    'Function Undefined': 'Je gebruikt de functie `{name}`, maar die heb je nog niet gemaakt met `{define}`.',
    'Access Before Assign': 'Je gebruikt de variabele `{name}` op regel {access_line_number}, maar je geeft hem pas later een waarde. Zet de regel met `{is}` hoger.',
    'Cyclic Var Definition': 'Je gebruikt de variabele `{variable}` rechts van `{is}`, maar hij heeft nog geen waarde. Geef hem eerst een waarde.',
    'Lonely Text': 'Op regel {line_number} staat tekst zonder commando. Zet er een commando voor, bijvoorbeeld `{print}`.',
    'Too Many Indents': 'Op regel {line_number} staan te veel spaties: {leading_spaces} is te veel.',
    'Unused Variable': 'Je maakte de variabele `{variable_name}` op regel {line_number}, maar je gebruikt hem nergens.',
    'Invalid Error Skipped': 'Er zit een fout in je programma.',
}
TEKSTEN = dict(NL)
TEKSTEN.update(EIGEN)

external.initialize_gettext(lambda s: TEKSTEN.get(s, s))
# Geen HTML in de foutteksten: woorden uit de code blijven tussen backticks staan; de editor maakt er <code> van.
hedy_error.style_command = lambda c: '`' + str(c) + '`'

LANG = 'nl'


class _Leeg(dict):
    def __missing__(self, k):
        return '…'


def _tekst(ex):
    """Hedy's eigen get_error_text, met een veilige terugval als een vertaling niet past bij de argumenten."""
    try:
        return hedy_error.get_error_text(ex, LANG)
    except Exception:
        sjabloon = TEKSTEN.get(ex.error_code, 'Er zit een fout in je programma.')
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


def vertaal(code, level):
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
        return json.dumps({'ok': False, 'fout': {'code': 'Too Big', 'regel': None, 'tekst': 'Je programma is te ingewikkeld om te lezen. Maak het wat kleiner.'}, 'commands': []})
    except Exception as ex:  # een fout in de transpiler zelf
        return json.dumps({'ok': False, 'fout': {'code': 'Intern', 'regel': None, 'tekst': 'Er ging iets mis bij het lezen van je code. Kijk je code nog eens na.', 'detail': type(ex).__name__ + ': ' + str(ex)[:300]}, 'commands': []})
