# EduBlocks-editor

Blokken naar **Python** en **HTML** in een iframe in de app, met de blokken van EduBlocks V5 en een eigen schil, naar het
voorbeeld van `../hedy-editor`. Staat op `programmeren.oefenen.app/edublocks/` (`../scripts/edublocks.sh` zet
hij erin). In de app heet hij "Met blokken naar code · EduBlocks". Gebaseerd op EduBlocks (Joshua Lowe, AGPL-3.0), niet
verbonden aan EduBlocks of Anaconda. Alles statisch, alleen relatieve paden,
niets naar buiten (geen account, Firebase, trinket.io, Google Fonts of Font Awesome).

- **Hoe het werkt**
  - `bron/edublocks/`: blokdefinities, generatoren en werkbalken van EduBlocks (AGPL-3.0), opgehaald met
    `scripts/haal-edublocks.sh <clone>` uit de laatste openbare stand (github.com/hanyeah/edublocks, 76ee858, 30-05-2023;
    het oorspronkelijke edublocks/edublocks bestaat niet meer, app.edublocks.org is gesloten). Het script vervangt de
    pictogram-URL's (fonts.gstatic.com) door `./beeld/`.
  - `bron/blockly/`: EduBlocks' aangepaste pxt-blockly 4.0.15 (renderer `pxt`) + Blockly's Python-generator. Nederlandse
    Blockly-teksten uit het npm-pakket `pxt-blockly`.
  - `src/modi.ts`: welke blokken en categorieën per modus (Python zonder Graphs/Requests en zonder pygal/processing/
    requests/json-import; HTML zonder Script), categorienamen en standaardteksten ("Hallo wereld", "Kop", "Alinea") in het
    Nederlands, en `werkbalk(modus, categorieen)` voor een beperkte werkbalk.
  - `src/nl.ts`: de tooltips en de tekst in het startblok ("# Begin hier") in het Nederlands, zonder de bestanden in
    `bron/edublocks` te veranderen; plus reparaties: tekst in Python ontsnappen (een `"` gaf ongeldige code), en
    `parameters`/`attributes_join` laden ook zonder `color` (of zonder mutatie): ze nemen de kleur van het blok erboven.
  - `src/editor.ts` → `public/editor.js`: de werkruimte, Code-tab, Python via **Skulpt** 1.2.0 (pas geladen als er Python
    is: in de HTML-modus nooit; uitvoer, `input()` met invoerveld, schildpad op een canvas, Stop, een Nederlandse uitleg
    vóór elke Python-fout), een eigen venster voor Blockly's vragen (nieuwe variabele; `window.prompt` mag niet in het
    iframe), HTML-voorvertoning in een `<iframe sandbox="">` met `srcdoc`
    (geen scripts; externe afbeeldingen geblokkeerd door de CSP). API op `window.EduEditor`.
  - `public/brug.js`: de postMessage-brug (zie hieronder).
- **Bouwen:** `npm install`, `npm run bouw`. **Lokaal:** `npm run serve` (poort 8640, headers uit `vercel.json`;
  `BASIS=/edublocks` serveert alles onder die submap). Los openen: `http://localhost:8640/?modus=html`. **Testen:**
  `npm test` (Chrome for Testing, gastpagina op 8641, de submap-proef op 8642; `SCHOTEN=<map>` voor schermafdrukken).
  De test gebruikt algemene voorbeelden; lessen, startprojecten en nakijkregels staan niet in deze map (die zijn van de
  app, `src/core/edublocks/` in de sommie-repo).
- **Licentie:** AGPL-3.0 (EduBlocks-blokken; onze bestanden in deze map ook). AGPL §13: wie de editor online gebruikt
  moet de broncode kunnen krijgen. De bedoelde openbare plek is **https://github.com/jwhengeveld/learntocode-collection**
  (de editors elk in een submap; die repo komt er nog); `public/bron.html` linkt ernaar. Geen EduBlocks-logo in de
  interface. Licentieteksten in `public/licenties/` (gemaakt door `npm run bouw`): EduBlocks AGPL-3.0, pxt-blockly MIT,
  Blockly en de Python-generator Apache-2.0 (`bron/licenties/`), Skulpt MIT plus PSF voor de CPython-delen
  (`bron/licenties/`), en elk npm-pakket dat in `editor.js` gebundeld wordt (pretty, js-beautify en hun afhankelijkheden).

## De brug

Berichten van de app: `{edublocks: 1, soort, id?, ...}`, alleen van toegestane oorsprongen. Antwoorden hebben dezelfde `id`.

| soort | velden | antwoord |
|---|---|---|
| `hallo` | | `{soort:'klaar', id, modus, categorieen: [{id, naam}]}` |
| `laad` | `modus?: 'python'\|'html'`, `project: Blockly-XML` (`''` = leeg), `categorieen?: string[]` | `{soort:'antwoord', id, categorieen}` |
| `project` | | `{soort:'antwoord', id, modus, project, code}` |
| `controleer` | `antwoorden?: string[]`, `maxMs?` (Python, standaard 3000) | Python: `{…, modus, code, blokken, uitvoer: string[], vragen, ok, fout?: {tekst, regel}}` — HTML: `{…, modus, code, blokken, uitvoer: tekstregels van de body, html, titel, elementen: [{tag, tekst, attr?}]}` |
| `voeruit` | | `{soort:'antwoord', id, ok, fout?}` |
| `stop` | | `{soort:'antwoord', id}` |

`categorieen` bij `laad`: alleen die categorieën in de werkbalk, met de Engelse id of de Nederlandse naam (hoofdletters
maken niet uit); weg of leeg = alle; herkent hij er geen, dan ook alle. Python: Imports/Importeren, Variables/Variabelen,
Statements/Opdrachten (print, input, wachten, omzetten), Text/Tekst, Math/Rekenen, Logic/Logica, Lists/Lijsten,
Loops/Herhalen, Definitions/Functies, Turtle/Schildpad, Random/Willekeurig. HTML: Page/Pagina, Structure/Indeling,
Text/Tekst, Attributes/Kenmerken, Style/Opmaak, Media, Forms/Formulieren, Tables/Tabellen, Lists/Lijsten.
`fout` bij Python: `{tekst, regel, soort}`; `tekst` begint met de Nederlandse uitleg, daarachter de melding van Python
tussen haakjes (bv. `Python kent 'x' niet. … (NameError: name 'x' is not defined)`).

`blokken` = types van alle ingeschakelde, niet-schaduwblokken (losse blokken onder het startblok tellen in Python niet).
Gebeurtenissen: `gewijzigd {modus, project, code}` (800 ms na de laatste wijziging, niet na `laad`), `uitgevoerd {ok, fout?}`.
Fout bij een opdracht: `{soort:'fout', id, tekst}`.
