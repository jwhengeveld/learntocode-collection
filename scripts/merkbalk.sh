#!/bin/sh
# Zet de merkbalk (universal-bridge/merkbalk.js) in een gebouwde editor: kopieert het bestand naar public/<editor>/ en
# zet één <script> in zijn index.html, vóór </body>. Twee keer draaien kan geen kwaad. Aangeroepen door scripts/<editor>.sh.
set -e
HIER="$(cd "$(dirname "$0")/.." && pwd)"
MAP="$HIER/public/$1"
[ -f "$MAP/index.html" ] || { echo "merkbalk: geen $MAP/index.html" >&2; exit 1; }
cp "$HIER/universal-bridge/merkbalk.js" "$MAP/merkbalk.js"
if ! grep -q 'merkbalk.js' "$MAP/index.html"; then
  node -e '
    const fs = require("fs"); const p = process.argv[1]; let s = fs.readFileSync(p, "utf8");
    const tag = "<script src=\"merkbalk.js\" defer></script>";
    s = s.includes("</body>") ? s.replace(/<\/body>(?![\s\S]*<\/body>)/, tag + "\n</body>") : s + "\n" + tag + "\n";
    fs.writeFileSync(p, s);
  ' "$MAP/index.html"
fi
echo "Merkbalk in $1"
