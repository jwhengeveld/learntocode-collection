#!/bin/sh
# Zet de Hedy-editor (hedy-editor, EUPL-1.2) onder public/hedy/, zodat hij met de andere editors op één site staat:
# programmeren.oefenen.app/ (blokken) en programmeren.oefenen.app/hedy/ (code). Bouwt hem eerst (npm run bouw).
# Gebouwde bestanden staan niet in git (.gitignore). Vóór elke deploy draaien, net als scripts/kopieer.sh.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
HEDY="$HIER/hedy-editor"
if [ ! -d "$HEDY/node_modules" ]; then (cd "$HEDY" && npm ci --silent); fi
(cd "$HEDY" && npm run bouw --silent)
rm -rf "$HIER/public/hedy"
mkdir -p "$HIER/public/hedy"
cp -R "$HEDY/public/." "$HIER/public/hedy/"
echo "Hedy in $HIER/public/hedy"; du -sh "$HIER/public/hedy"
sh "$HIER/scripts/merkbalk.sh" hedy
