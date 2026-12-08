#!/bin/sh
# Zet de EduBlocks-editor (edublocks-editor, AGPL-3.0) onder public/edublocks/, zodat hij met de andere editors op één
# project staat: programmeren.oefenen.app/edublocks/ (blokken naar Python en HTML). Bouwt hem eerst (npm run bouw).
# Gebouwde bestanden staan niet in git (.gitignore). Vóór elke deploy draaien, net als scripts/kopieer.sh en hedy.sh.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
EDU="$HIER/edublocks-editor"
if [ ! -d "$EDU/node_modules" ]; then (cd "$EDU" && npm ci --silent); fi
(cd "$EDU" && npm run bouw --silent)
rm -rf "$HIER/public/edublocks"
mkdir -p "$HIER/public/edublocks"
cp -R "$EDU/public/." "$HIER/public/edublocks/"
echo "EduBlocks in $HIER/public/edublocks"; du -sh "$HIER/public/edublocks"
sh "$HIER/scripts/merkbalk.sh" edublocks
