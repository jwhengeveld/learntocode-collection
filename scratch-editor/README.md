# scratch-editor

Onze schil rond de Scratch-editor van de Scratch Foundation (`@scratch/scratch-gui` 15.4.0, ongewijzigd, AGPL-3.0),
op `/scratch/`. `scripts/kopieer.sh` haalt de editor uit npm en zet alleen wat nodig is in `public/` (niet in git).
Eigen bestanden: `public/index.html`, `brug.js` (de brug naar de app, via `../universal-bridge`), `brug.css`,
`sw.js` en `warm.*` (één keer laden per klas), `bron.html` (bronnen en licenties), `leeg.svg`.

scratch-gui laadt `chunks/`, `static/` en `extension-worker.js` vanaf de wortel van de site; de rewrites in
`../vercel.json` sturen die naar `/scratch/…`.
