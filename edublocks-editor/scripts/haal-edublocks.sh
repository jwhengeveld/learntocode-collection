#!/bin/sh
# Haalt de blokdefinities, generatoren en werkbalken van de Python- en HTML-modus uit een clone van EduBlocks V5
# (laatste openbare stand: github.com/hanyeah/edublocks, commit 76ee858, 30-05-2023, AGPL-3.0) naar bron/edublocks,
# plus EduBlocks' aangepaste pxt-blockly en de Python-generator van Blockly naar bron/blockly.
# Gebruik: scripts/haal-edublocks.sh <pad-naar-clone>
# Aanpassingen (staan ook in bron.html): pictogram-URL's van fonts.gstatic.com en /images/icons wijzen naar ./beeld/.
set -e
SRC="$1"
[ -d "$SRC/src/modes/python" ] || { echo "geef het pad naar een EduBlocks-V5-clone"; exit 1; }
HIER="$(cd "$(dirname "$0")/.." && pwd)"
D="$HIER/bron/edublocks"
rm -rf "$D" "$HIER/bron/blockly"
mkdir -p "$D/modes/python" "$D/modes/html" "$D/modes/common/blocks" "$D/views/editor/components/blockly/modifiers" "$HIER/bron/blockly"
cp -R "$SRC/src/modes/python/blocks" "$D/modes/python/"
cp -R "$SRC/src/modes/html/blocks" "$D/modes/html/"
cp "$SRC/src/modes/html/generator.ts" "$D/modes/html/"
cp -R "$SRC/src/modes/common/blocks/python" "$D/modes/common/blocks/"
cp "$SRC/src/views/editor/components/blockly/modifiers/serialization-helper.ts" "$D/views/editor/components/blockly/modifiers/"
cp "$SRC/LICENSE" "$D/LICENSE"
find "$D" -name 'text-to-blocks.ts' -delete
# Geen externe pictogrammen: naar eigen kopieën.
find "$D" -name '*.ts' -exec sed -i.oud \
  -e 's#https://fonts.gstatic.com/s/i/materialiconsoutlined/add/v4/24px.svg?download=true#./beeld/plus.svg#g' \
  -e 's#https://fonts.gstatic.com/s/i/materialiconsoutlined/remove/v4/24px.svg?download=true#./beeld/min.svg#g' \
  -e 's#"/images/icons/plus.svg"#"./beeld/plus.svg"#g' \
  -e 's#"/images/icons/minus.svg"#"./beeld/min.svg"#g' {} +
find "$D" -name '*.ts.oud' -delete # (sed -i zonder achtervoegsel verschilt op Mac en Linux)
cp "$SRC/public/blockly/blockly_compressed.js" "$SRC/public/blockly/python_compressed.js" "$HIER/bron/blockly/"
cp -R "$SRC/public/blockly/media" "$HIER/bron/blockly/media"
mkdir -p "$HIER/bron/beeld"
cp "$SRC/public/images/icons/plus.svg" "$HIER/bron/beeld/plus.svg"
cp "$SRC/public/images/icons/minus.svg" "$HIER/bron/beeld/min.svg"
(cd "$SRC" && git log -1 --format='%H %ad' --date=short) > "$D/VERSIE"
echo "klaar: $D"
