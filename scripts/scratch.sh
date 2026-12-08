#!/bin/sh
# Zet de Scratch-editor (scratch-editor/: onze schil + @scratch/scratch-gui uit npm, AGPL-3.0) onder public/scratch/.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
SCR="$HIER/scratch-editor"
[ -f "$SCR/public/scratch-gui-standalone.js" ] && [ -z "$OPNIEUW" ] || sh "$SCR/scripts/kopieer.sh"
cp "$HIER/universal-bridge/leerbrug.js" "$SCR/public/leerbrug.js"
rm -rf "$HIER/public/scratch"
mkdir -p "$HIER/public/scratch"
cp -R "$SCR/public/." "$HIER/public/scratch/"
echo "Scratch in $HIER/public/scratch"
sh "$HIER/scripts/merkbalk.sh" scratch
