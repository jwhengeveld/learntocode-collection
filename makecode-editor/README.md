# MakeCode-editor (micro:bit)

Een eigen, statische bouw van **Microsoft MakeCode voor micro:bit** (MIT) op `programmeren.oefenen.app/makecode/`,
achter Leerbrug v1. Blokken en JavaScript, de simulator, compileren in de browser (hexcache in de bouw) en het
programma via WebUSB op de micro:bit zetten. Niets gaat naar een andere host.

- **Hoe het werkt**
  - `public/app/`: MakeCode zelf (`pxt staticpkg --route makecode/app`), geopend als
    `app/index.html?controller=2&lang=nl`. Controllermodus 2 ("App"): de wrapper is de host. Hij geeft het project bij
    `workspacesync`, krijgt elke wijziging via `workspacesave`, en **Downloaden** stuurt de hex naar de wrapper
    (`{name, download}`) in plaats van een bestand.
  - `src/wrapper.js`: het pxt-controllerprotocol (`pxthost`/`pxteditor`: `importproject` met `filters` voor `beperk`,
    `startsimulator`, `stopsimulator`, `compile`). API op `window.MakeCode`.
  - `src/brug.js`: Leerbrug (`laad`, `project`, `beperk`, `voeruit`, `stop`, `controleer`, `flash`). Het project is
    alleen tekst: `{editor: 'makecode', formaat: 'makecode', data: {naam, bestanden: {main.blocks, main.ts, pxt.json}}}`,
    een paar kB. Zie `../universal-bridge/LEERBRUG.md`.
  - `src/flitser.js` → `public/flitser.js` (esbuild, met `dapjs` 2.3.0, MIT): WebUSB naar DAPLink. Zonder klik in de
    editor mag de browser niet om een apparaat vragen; dan toont de wrapper **Kies je micro:bit** en
    **Bewaar als bestand**.
- **Wat eruit is** (`scripts/doel.mjs` en de nabewerking in `scripts/bouw.mjs`): Application Insights, Usabilla,
  Crowdin, live vertalingen van makecode.com, accounts, delen, publiceren, GitHub, zoeken naar uitbreidingen (de knop
  Uitbreidingen is weg; een project laadt alleen ingebouwde pakketten), documentatie, logo's van Microsoft en van de
  micro:bit. Inline scripts staan in eigen bestanden. Het pakket gaat van 249 MB naar 53 MB.
- **Vertalingen:** `locales/nl/` (in git), opgehaald met `npm run vertalingen` uit dezelfde bron als
  makecode.microbit.org gebruikt. De bouw bakt ze in (`--locs-src`), de editor vraagt ze nooit op.
- **Bouwen:** `npm ci`, dan `npm run bouw`. Haalt pxt-microbit op de commit uit `package.json › makecode` naar
  `bron/pxt-microbit`, controleert pxt-core en pxt-common-packages in de package-lock, `npm ci` daar (ruim 1 GB),
  past `pxtarget.json` aan en draait `pxt staticpkg`. `node scripts/bouw.mjs --na` doet alleen de nabewerking.
  `MAKECODE_BRON=<map>` gebruikt een andere checkout. Voor de site: `sh ../scripts/makecode.sh`.
- **Testen:** `npm test` tegen `node ../scripts/serve.mjs` (poort 8610, met de headers van `vercel.json`). Een
  gastpagina op `localhost:8631` praat via Leerbrug; elk verzoek naar een andere host dan localhost is een fout.
  `SCHOTEN=<map>` bewaart schermafdrukken.
- **Headers** (`../vercel.json`, `/makecode/(.*)`): CSP met `connect-src 'self'`, `'unsafe-eval'` (pxt draait de
  gecompileerde code in de simulator), geen inline scripts; `Permissions-Policy: usb=(self)`. De app zet
  `allow="usb"` op het iframe.
- **Bijwerken:** commit en versies in `package.json › makecode`, dan `npm run bouw` en `npm test`. Controleer daarna
  de schermafdrukken: een nieuwe pxt kan iets nieuws tonen dat naar buiten wijst.

Licenties: pxt-microbit, pxt en pxt-common-packages © Microsoft Corporation, MIT (`public/LICENSE-*.txt`,
`public/THIRD-PARTY-NOTICES-pxt-microbit.txt`, `public/bron.html`). Onze eigen code: MIT.
