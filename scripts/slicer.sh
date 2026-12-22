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
# De balk van de site als je hem los opent (`data-merkbalk="boven"`): de logo's en het lettertype, zoals bij 3D-ontwerpen.
mkdir -p "$HIER/public/slicer/merk"
cp "$HIER"/universal-bridge/merk/*.svg "$HIER/public/slicer/merk/"
cp "$HIER/ontwerp-editor/src/merkbalk-outfit.woff2" "$HIER/ontwerp-editor/src/Outfit-OFL.txt" "$HIER/public/slicer/"
echo "Slicer in $HIER/public/slicer"; du -sh "$HIER/public/slicer"
sh "$HIER/scripts/merkbalk.sh" slicer
