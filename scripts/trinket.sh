#!/bin/sh
# Zet de Trinket-editor (trinket-editor, MIT; Python + HTML/CSS/JS) onder public/trinket/, zodat hij met Blokkenlab
# op één project staat: programmeren.oefenen.app/trinket/. Bouwt hem eerst (npm run bouw: CodeMirror + Skulpt).
# Gebouwde bestanden staan niet in git (.gitignore). Vóór elke deploy draaien, net als scripts/hedy.sh.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
TRINKET="$HIER/trinket-editor"
if [ ! -d "$TRINKET/node_modules" ]; then (cd "$TRINKET" && npm ci --silent); fi
(cd "$TRINKET" && npm run bouw --silent)
rm -rf "$HIER/public/trinket"
mkdir -p "$HIER/public/trinket"
cp -R "$TRINKET/public/." "$HIER/public/trinket/"
echo "Trinket in $HIER/public/trinket"; du -sh "$HIER/public/trinket"
sh "$HIER/scripts/merkbalk.sh" trinket
