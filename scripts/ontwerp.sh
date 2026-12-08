#!/bin/sh
# Zet 3D-ontwerpen (ontwerp-editor: DabbleCAD, Apache-2.0, met de kinderlaag) onder public/ontwerp/:
# programmeren.oefenen.app/ontwerp/. Bouwt hem eerst (haalt de bron op de vaste commit op als hij er niet is).
# Gebouwde bestanden staan niet in git (.gitignore). Vóór elke deploy draaien.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
(cd "$HIER/ontwerp-editor" && node scripts/bouw.mjs)
rm -rf "$HIER/public/ontwerp"
mkdir -p "$HIER/public/ontwerp"
cp -R "$HIER/ontwerp-editor/public/." "$HIER/public/ontwerp/"
echo "3D-ontwerpen in $HIER/public/ontwerp"; du -sh "$HIER/public/ontwerp"
sh "$HIER/scripts/merkbalk.sh" ontwerp
