"""Maakt bron/hedy-js/lezer-parsers/highlighting-trad.json (de trefwoorden per taal voor de syntaxkleuring) uit
bron/python/hedy/data/keywords/<taal>.yaml, op dezelfde manier als Hedy's eigen highlighting/generate-rules-highlighting.py
(hedyorg/hedy, EUPL-1.2): per trefwoord "woord|engels" (of alleen het Engelse woord als het gelijk is) en DIGIT met de
cijfers. Alleen de talen van de app: nl, en, de, fr, es.

Gebruik: python3 scripts/kleurwoorden.py
"""
import json
import pathlib
import re

HIER = pathlib.Path(__file__).resolve().parent.parent
KW = HIER / 'bron/python/hedy/data/keywords'
UIT = HIER / 'bron/hedy-js/lezer-parsers/highlighting-trad.json'
TALEN = ['nl', 'en', 'de', 'fr', 'es']


def lees(pad):
    """Een platte YAML met `sleutel: waarde` per regel (zo zijn Hedy's trefwoordbestanden)."""
    uit = {}
    for regel in pad.read_text(encoding='utf8').splitlines():
        m = re.match(r"""^('(?:[^']|'')*'|"[^"]*"|[^:\s]+):\s*(.*?)\s*$""", regel)
        if not m:
            continue
        k, v = m.group(1), m.group(2)
        for q in ("'", '"'):
            if k.startswith(q):
                k = k[1:-1].replace("''", "'") if q == "'" else k[1:-1]
            if v.startswith(q) and v.endswith(q) and len(v) >= 2:
                v = v[1:-1].replace("''", "'") if q == "'" else v[1:-1]
        uit[k] = v
    return uit


ref = lees(KW / 'en.yaml')
# De trefwoorden die gekleurd worden: alles behalve de cijfers en het aanhalingsteken (die gaan apart).
WOORDEN = sorted(k for k in ref if not re.fullmatch(r'd\d', k) and k != 'quote')
resultaat = {}
for taal in TALEN:
    kw = lees(KW / f'{taal}.yaml')
    r = {}
    for k in WOORDEN + ['true', 'false']:
        if k in ('true', 'false'):
            # Hedy kent ook de kleine letters: waar/niet waar naast Waar/Niet waar.
            w, e = kw.get(k.capitalize(), '').lower(), ref.get(k.capitalize(), '').lower()
        else:
            w, e = kw.get(k, ref[k]), ref[k]
        if not e:
            continue
        r[k] = e if w == e else f'{w}|{e}'
    cijfers = []
    for d in '0123456789':
        for bron in (ref, kw):
            c = bron.get(f'd{d}', d)
            if c not in cijfers:
                cijfers.append(c)
    r['DIGIT'] = ''.join(cijfers)
    resultaat[taal] = dict(sorted(r.items()))
UIT.write_text(json.dumps(resultaat, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
print('highlighting-trad.json:', ', '.join(f'{t} {len(v)}' for t, v in resultaat.items()))
