"""Haalt de foutteksten uit Hedy's messages.po (hedyorg/hedy, translations/<taal>/LC_MESSAGES/messages.po).

Gebruik: python3 scripts/foutteksten.py <pad naar messages.po> [taal]  ->  bron/python/hedy_brug/foutteksten-<taal>.json
Zonder taal: nl. Ook 'fuzzy' teksten (Hedy toont die ook). Alleen korte sleutels (foutcodes als 'Var Undefined',
typen als 'string', tips als 'no_more_flat_if'). Kleine reparaties (REPARATIES, BACKTICKS): tikfouten en backticks die
niet sluiten, want de editor maakt van elk paar backticks een stukje code.
"""
import json, re, sys, pathlib

po = pathlib.Path(sys.argv[1]).read_text(encoding='utf8')
taal = sys.argv[2] if len(sys.argv) > 2 else 'nl'
uit = {}
# Tikfouten in de vertalingen van Hedy (12-12-2026), per taal: [fout, goed].
REPARATIES = {
    'fr': [('avaons', 'avons'), ('essaer', 'essayer'), ('touver', 'trouver'), ("q'il", "qu'il"), ('quele', 'que le'),
           ('changer`', 'changer `'), ('pour{', 'pour {'), ('guillements', 'guillemets'), ('({leading_spaces}).Peux tu', '({leading_spaces}). Peux-tu'),
           ('lors ce que', 'lorsque'), ('Peux tu', 'Peux-tu'), ('aux maximum', 'au maximum'), ('des nombre ', 'des nombres ')],
    'es': [('`{if}`en', '`{if}` en'), ('`{else}`se', '`{else}` se'), ('`{if}`antes', '`{if}` antes'), ('`{command}`comando', '`{command}` comando'),
           ('`{invalid_argument}`a', '`{invalid_argument}` a'), ('`{command}`no', '`{command}` no'), ('`{invalid_argument}`y', '`{invalid_argument}` y'),
           ('`{invalid_argument_2}`no', '`{invalid_argument_2}` no'), ('`{echo}`antes', '`{echo}` antes'), ('`{ask}`antes', '`{ask}` antes'),
           ('`{character_found}`se', '`{character_found}` se'), ('`{is}`no', '`{is}` no'), ('`{value}`a', '`{value}` a'),
           ('`{invalid_argument_2}`a', '`{invalid_argument_2}` a'), ('`{ask}`\' o `{print}`\'', '`{ask}` o `{print}`'),
           ('un {else}`para', 'un `{else}` para'), ('un ‘{else}`a', 'un `{else}` a'), ("`[]'", '`[]`'), ('’{invalid_argument_2}`', '`{invalid_argument_2}`')],
    'de': [('`{if}`benutzt', '`{if}` benutzt'), ('Zeile{line_number}', 'Zeile {line_number}'), ('probieren`', 'probieren `'),
           ('{invalid_type_2} or `', '{invalid_type_2} oder `')],
}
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
    waarde = re.sub(r"`(\{[a-z_]+\})'", r'`\1`', waarde)
    for fout, goed in REPARATIES.get(taal, []):
        waarde = waarde.replace(fout, goed)
    uit.setdefault(sleutel, waarde)
oneven = [k for k, v in uit.items() if v.count('`') % 2]
if oneven:
    print('let op, backticks sluiten niet in:', ', '.join(oneven[:20]))
doel = pathlib.Path(__file__).resolve().parent.parent / f'bron/python/hedy_brug/foutteksten-{taal}.json'
doel.parent.mkdir(parents=True, exist_ok=True)
doel.write_text(json.dumps(uit, ensure_ascii=False, indent=0, sort_keys=True), encoding='utf8')
print(len(uit), 'teksten ->', doel)
