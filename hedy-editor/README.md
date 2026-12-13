# Hedy-editor

Een editor voor de programmeertaal **Hedy** (levels 1–12, trefwoorden in nl, en, de, fr of es) die in een iframe in de app
draait en via postMessage met de app praat, naar het voorbeeld van `../scratch-editor`. Geen enkele afhankelijkheid
van de servers van hedy.org of van een CDN: alles staat in `public/`.

- **Taal:** `?taal=nl|en|de|fr|es` in het adres (de app kiest; anders nl). Die taal bepaalt de trefwoorden die Hedy
  leest en kleurt (Hedy leest in elke taal ook de Engelse), de foutteksten en de teksten van de editor zelf
  (`src/taal.ts`). De editor geeft hem door aan de vertaler (`vertaler.js?taal=`, en per vertaling `taal`) en aan het
  nakijk-iframe (`stil.html?taal=`).
- **Hoe het werkt**
  - `src/editor.ts` → `public/editor.js`: CodeMirror 6 met Hedy's eigen Lezer-parsers per level (`bron/hedy-js/`),
    de knoppen, de uitvoer (tekst, tekenveld, invoerveld bij `vraag`). API op `window.HedyEditor`.
  - `public/vertaler.js`: een Web Worker met **Pyodide** 314.0.8 die de echte Hedy-transpiler draait
    (`bron/python/hedy`, uit hedyorg/hedylang, met de trefwoorden van nl, en, de, fr en es). `bron/python/hedy_brug`
    zet de uitkomst om in JSON en geeft de foutteksten in de taal van de editor (uit Hedy's eigen `messages.po` per
    taal, `scripts/foutteksten.py` met een paar reparaties van tikfouten en backticks; plus eigen teksten in `EIGEN`
    waar Hedy's vertaling ontbreekt, zoals een deel van de Duitse en Franse foutcodes). Pyodide laadt meteen bij het openen; tot dan staat er "Even laden…".
  - `src/loper.ts` → `public/loper.js`: draait de Python in **Skulpt** (Hedy's eigen bouw, `bron/skulpt/`) met
    Hedy's voorvoegsels (`bron/hedy-js/pythonPrefixes.ts`): uitvoer, `vraag` via een Promise, de schildpad op een
    canvas, `slaap`, `wis`, `als … ingedrukt`, `speel` (een simpele toon).
  - Nakijken (`controleer`) gebeurt in een verborgen iframe (`stil.html` + `stil.js`) met een eigen Skulpt, zodat
    het scherm van het kind niet verandert: geen animatie, `slaap` wacht niet, `vraag` krijgt de antwoorden op volgorde.
  - `public/brug.js`: de postMessage-brug (zie hieronder). Alleen het venster erboven, alleen toegestane oorsprongen
    (localhost, *.oefenen.app en de taaldomeinen, zoals Blokkenlab).
- **Dicht:** `vercel.json` zet een CSP (`connect-src 'self'`, `'wasm-unsafe-eval'` voor Pyodide, `'unsafe-eval'`
  voor Skulpt, `frame-ancestors` alleen de app en `'self'` voor het nakijk-iframe).
- **Bouwen:** `npm install`, dan `npm run bouw` (esbuild bundelt `src/`, kopieert Pyodide uit `node_modules/pyodide`,
  Skulpt uit `bron/skulpt`, en pakt `bron/python` + Lark + ruamel.yaml in `public/hedy-pakket.zip`). Wat gebouwd
  wordt staat niet in git (`.gitignore`). Nodig: `zip` en `unzip` (op de Mac aanwezig).
- **Lokaal:** `npm run serve` (poort 8620, met dezelfde headers). De app gebruikt lokaal `http://localhost:8620`.
  Los openen kan ook (`http://localhost:8620/?level=3`); de brug doet dan niets.
- **Testen:** `npm test` (start zelf de server als die niet draait; Chrome for Testing uit `~/.cache/qa-chrome`,
  headless). Een gastpagina op `localhost:8621` zet de editor in een iframe en praat via de brug.
  `SCHOTEN=<map> npm test` bewaart schermafdrukken.
- **Online:** `npm run bouw`, dan in deze map `vercel build --prod` en `vercel deploy --prebuilt --prod` (niets wordt
  bij Vercel gebouwd). `"git": { "deploymentEnabled": false }` blijft staan. Er is nog geen Vercel-project.
- **Bijwerken van Hedy:** `bron/python/hedy` vervangen door `src/hedy` uit hedylang (houd alleen
  `keywords-{nl,en,de,fr,es}.lark` en `keywords/{nl,en,de,fr,es}.yaml`; nu van commit `abb93181cf`, 10-12-2026), `bron/hedy-js/` uit `static/js/lezer-parsers/` en
  `pythonPrefixes.ts` van hedyorg/hedy (in `tokens.ts` het pad naar `highlighting-trad.json` naar `./` zetten;
  die json maakt `python3 scripts/kleurwoorden.py` uit de trefwoordbestanden), en per taal
  `python3 scripts/foutteksten.py <hedy>/translations/<taal>/LC_MESSAGES/messages.po <taal>` (en, de, fr, es van
  hedyorg/hedy commit `7d3ebed`, 12-12-2026; nl is ouder en bewust niet opnieuw opgehaald).
  Pyodide bijwerken: versie in `package.json` en de regex-wheel in `bron/wheels/` (zelfde versie als in
  `pyodide-lock.json`); `npm run bouw` zet de versie in `sw.js`.
- **Let op:** Hedy's `skulpt.min.js` is aangepast: `asyncToPromise` stopt een programma als
  `sessionStorage.currentProgram` verandert. `src/loper.ts` leunt daarop (Stop), en geeft het nakijk-iframe een eigen
  geheugen-sessionStorage. Een kale Skulpt werkt hier dus niet zonder aanpassing.
- **Licentie:** Hedy EUPL-1.2; onze eigen bestanden ook EUPL-1.2. Zie `public/bron.html` en `public/licenties/`.
  Deze editor is niet verbonden aan Hedy of hedy.org; geen Hedy-logo.

## De brug (voor de app)

Berichten van de app: `{hedy: 1, soort, id?, ...}`, naar de oorsprong van de editor. Antwoorden hebben dezelfde `id`.

| soort | velden | antwoord |
|---|---|---|
| `hallo` | | `{soort: 'klaar', id}` (meteen; Pyodide kan nog laden) |
| `laad` | `code: string`, `level: 1–12` | `{soort: 'antwoord', id}` (stopt een lopend programma, wist de uitvoer) |
| `code` | | `{soort: 'antwoord', id, code, level}` |
| `controleer` | `antwoorden?: string[]`, `maxMs?: number` (standaard 3000, 200–20000), `code?`, `level?` | `{soort: 'antwoord', id, ok, fout?, waarschuwing?, commands, uitvoer: string[], getekend, turtlePad?, vragen: string[]}` |
| `voeruit` | | zichtbaar uitvoeren zoals de knop: `{soort: 'antwoord', id, ok, fout?}` |
| `stop` | | `{soort: 'antwoord', id}` |

`fout` = `{code, regel, tekst}`: `code` is Hedy's foutcode (`Invalid`, `Unquoted Text`, `Too Many Indents`, …) of
`Runtime …`/`Program too long` voor fouten tijdens het draaien, `regel` het Hedy-regelnummer (of `null`), `tekst` de
uitleg in de taal van de editor met woorden uit de code tussen backticks. `turtlePad` alleen als de code de schildpad gebruikt:
de punten na elke `vooruit`, afgerond, hoogstens 500. `getekend` = er is minstens één keer `vooruit` gedaan.

Gebeurtenissen aan de app (zonder `id`): `gewijzigd {code}` (800 ms na het laatste toetsaanslag van het kind, niet na
`laad`), `uitgevoerd {ok, fout?}` (het kind klikte op Voer uit), `gereed {ok, tekst?}` (Pyodide geladen of mislukt;
wordt na het eerste bericht van de app nog eens gestuurd als het al eerder klaar was). Bij een fout in een opdracht:
`{soort: 'fout', id, tekst}`.

`warm.html` zet alleen de service worker neer (vooraf laden, zoals Blokkenlab); `sw.js` houdt Pyodide en Skulpt
cache-first per versie, en onze eigen bestanden network-first.
