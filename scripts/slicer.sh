#!/bin/sh
# Zet de slicer (slicer-editor: Bambu Studio's rekenkern als WebAssembly, AGPL-3.0, met onze pagina) onder
# public/slicer/: programmeren.oefenen.app/slicer/. Bouwt hem eerst (haalt de rekenkern en de printerprofielen op
# vaste versies op als ze er niet zijn). Gebouwde bestanden staan niet in git. Vóór elke deploy draaien.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
if [ ! -d "$HIER/slicer-editor/node_modules" ]; then (cd "$HIER/slicer-editor" && npm ci --silent); fi
(cd "$HIER/slicer-editor" && node scripts/bouw.mjs)
rm -rf "$HIER/public/slicer"
mkdir -p "$HIER/public/slicer"
cp -R "$HIER/slicer-editor/public/." "$HIER/public/slicer/"
echo "Slicer in $HIER/public/slicer"; du -sh "$HIER/public/slicer"
sh "$HIER/scripts/merkbalk.sh" slicer
