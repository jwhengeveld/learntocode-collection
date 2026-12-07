"""Haalt de Nederlandse foutteksten uit Hedy's messages.po (hedyorg/hedy, translations/nl/LC_MESSAGES/messages.po).

Gebruik: python3 scripts/foutteksten.py <pad naar messages.po>  ->  bron/python/hedy_brug/foutteksten-nl.json
Ook 'fuzzy' teksten (Hedy toont die ook). Alleen korte sleutels (foutcodes als 'Var Undefined', typen als 'string', tips als 'no_more_flat_if').
"""
import json, re, sys, pathlib

po = pathlib.Path(sys.argv[1]).read_text(encoding='utf8')
uit = {}
# Ook de oude ('#~') teksten: Hedy gebruikt sommige sleutels nog (suggestion_number, ...).
po = re.sub(r'^#~ ', '', po, flags=re.M)
for blok in po.split('\n\n'):
    m = re.search(r'^msgid "((?:[^"\\]|\\.)*)"\nmsgstr "((?:[^"\\]|\\.)*)"((?:\n"(?:[^"\\]|\\.)*")*)', blok, re.M)
    if not m:
        continue
    sleutel, waarde = m.group(1), m.group(2) + ''.join(re.findall(r'"((?:[^"\\]|\\.)*)"', m.group(3)))
    if not waarde or not re.fullmatch(r'[A-Za-z_ ]{1,40}', sleutel):
        continue
    waarde = waarde.replace('\\"', '"').replace('\\n', '\n').lstrip('"')
    uit.setdefault(sleutel, waarde)
doel = pathlib.Path(__file__).resolve().parent.parent / 'bron/python/hedy_brug/foutteksten-nl.json'
doel.parent.mkdir(parents=True, exist_ok=True)
doel.write_text(json.dumps(uit, ensure_ascii=False, indent=0, sort_keys=True), encoding='utf8')
print(len(uit), 'teksten ->', doel)
