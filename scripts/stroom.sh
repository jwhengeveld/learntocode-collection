#!/bin/sh
# Zet de stroomkring-editor (stroom-editor, MIT) onder public/stroom/: programmeren.oefenen.app/stroom/. Bouwt hem
# eerst (npm run bouw). Gebouwde bestanden staan niet in git (.gitignore). Vóór elke deploy draaien.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
ST="$HIER/stroom-editor"
if [ ! -d "$ST/node_modules" ]; then (cd "$ST" && npm ci --silent); fi
(cd "$ST" && npm run bouw --silent)
rm -rf "$HIER/public/stroom"
mkdir -p "$HIER/public/stroom"
cp -R "$ST/public/." "$HIER/public/stroom/"
echo "Stroomkring in $HIER/public/stroom"; du -sh "$HIER/public/stroom"
sh "$HIER/scripts/merkbalk.sh" stroom
