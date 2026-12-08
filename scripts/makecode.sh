#!/bin/sh
# Zet de eigen bouw van MakeCode micro:bit (makecode-editor, MIT) onder public/makecode/: de wrapper met de brug op
# programmeren.oefenen.app/makecode/ en de editor zelf op /makecode/app/. Bouwt hem eerst (npm run bouw: pxt-microbit op
# een vaste commit, pxt staticpkg, nabewerken). De eerste keer haalt het de bron op en draait npm ci (ruim 1 GB in
# makecode-editor/bron/, niet in git). Gebouwde bestanden staan niet in git (.gitignore). Vóór elke deploy draaien.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
MC="$HIER/makecode-editor"
if [ ! -d "$MC/node_modules" ]; then (cd "$MC" && npm ci --silent); fi
(cd "$MC" && npm run bouw --silent)
rm -rf "$HIER/public/makecode"
mkdir -p "$HIER/public/makecode"
cp -R "$MC/public/." "$HIER/public/makecode/"
echo "MakeCode in $HIER/public/makecode"; du -sh "$HIER/public/makecode"
sh "$HIER/scripts/merkbalk.sh" makecode
