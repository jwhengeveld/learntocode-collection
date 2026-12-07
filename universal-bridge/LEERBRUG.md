# Leerbrug v1

Het gedeelde brugprotocol tussen een leeromgeving (de app op oefenen.app) en een programmeer-editor die in een
iframe draait. Eén protocol voor alle editors op programmeren.oefenen.app: `/scratch/`, `/hedy/`, `/scratchjr/`,
`/edublocks/` en `/trinket/`. De editors zijn openbaar; de lessen, nakijkregels en lesprojecten blijven in de app.
De editor weet dus niets van lessen: hij laadt, bewaart, beperkt, licht op, voert uit en vertelt wat hij zag.

- **Kern:** `leerbrug.js` (deze map, MIT, zonder afhankelijkheden). Elke editor-build kopieert hem naast zijn eigen
  `brug.js` (`hedy-editor/scripts/bouw.mjs`, `edublocks-editor/scripts/bouw.mjs`, `trinket-editor/scripts/bouw.mjs`,
  `scratchjr-editor/scripts/bibliotheek.mjs`, en `scripts/kopieer.sh` voor Scratch). `index.html` laadt eerst
  `leerbrug.js`, dan `brug.js`; die roept `Leerbrug.maak({...})` aan met alleen zijn eigen handelingen.
- **App-kant:** `sommie/src/scratch/leerbrug.ts` (één client met versiecheck).

## Veiligheid

- Alleen berichten van `window.parent`, en alleen van een toegestane oorsprong: `localhost`, `127.0.0.1`,
  `*.localhost` (elk protocol), en over https `oefenen.app`, `learnbits.app`, `xn--ben-goa.app`, `ueben.app`,
  `repasar.app`, `entrainer.app` en hun subdomeinen.
- De eerste geldige oorsprong is daarna de enige. Antwoorden en gebeurtenissen gaan alleen daarheen, nooit naar `'*'`.
- De app luistert alleen naar berichten van precies zijn iframe (`e.source`) én van de oorsprong van de editor.
- Een editor die los geopend wordt (geen ouder), luistert nergens naar.

## De envelop

```js
{ leerbrug: 1, editor: 'hedy', soort: 'laad', id: 'a7', ...velden }
```

- `leerbrug`: de versie van het protocol (nu 1). `editor`: voor wie het bericht is. Klopt `editor` niet, dan een fout.
- `id`: bij een vraag die een antwoord wil. Het antwoord heeft hetzelfde `id`:
  - gelukt: `{ leerbrug: 1, editor, soort: 'antwoord', id, ...velden }`
  - mislukt: `{ leerbrug: 1, editor, soort: 'fout', id, tekst }`
- Een gebeurtenis van de editor heeft geen `id`: `{ leerbrug: 1, editor, soort: 'gewijzigd', ...velden }`.
- Een bericht met een andere versie dan de editor spreekt, krijgt `soort: 'fout'` met een tekst die met `versie:`
  begint; `hallo` krijgt altijd antwoord, zodat de app de versie kan zien.

## Berichten van de app

| soort | velden | antwoord |
|---|---|---|
| `hallo` | | `{versie, editor, kan: [...]}`, plus wat de editor erbij zet |
| `laad` | `project`, soms `beperk` | `{}` (ScratchJr: `{geladen: true}`, eventueel na een herlaadbeurt) |
| `project` | (Scratch: `formaat?: 'sb3' \| 'json'`) | `{project}` |
| `beperk` | `blokken?: string[] \| null`, `categorieen?: string[] \| null` | `{}` of de categorieën die nu te zien zijn |
| `markeer` | `regel?: number \| null`, `blok?: string \| null`, `bestand?` | `{gelukt: boolean}` |
| `voeruit` | | `{ok, fout?}` (zoals de knop) |
| `stop` | | `{}` |
| `controleer` | `antwoorden?`, `maxMs?`, `klik?`, `start?`, `duur?`, `toetsen?` | de uitkomst (hieronder) |

`hallo` blijft de app herhalen tot er antwoord komt (de editor laadt). Een `soort` die niet in `kan` staat, geeft
een fout. Een editor mag eigen extra's hebben (Scratch: `plaatje`, `sprite`); die staan dan ook in `kan`.

### Het project: één vorm

```js
{ editor: 'trinket', formaat: 'bestanden', data: { modus: 'python', bestanden: { 'main.py': 'print(1)' } } }
```

| editor | formaat | data |
|---|---|---|
| scratch | `sb3` | `ArrayBuffer` (overgedragen) — of `json`: `project.json` als tekst |
| hedy | `hedy` | `{code, level}` |
| scratchjr | `scratchjr` | `{json, media}` (media: eigen tekeningen als base64) |
| edublocks | `blockly-xml` | `{modus: 'python' \| 'html', xml}` |
| trinket | `bestanden` | `{modus: 'python' \| 'html', bestanden: {naam: inhoud}}` |

De app bewaart het project zoals het is; hij hoeft de data niet te begrijpen.

### De uitkomst van `controleer`: één vorm

Elk veld is optioneel; een editor vult wat hij kan zien.

| veld | betekenis | wie |
|---|---|---|
| `ok` | het programma liep tot het einde | hedy, edublocks, trinket |
| `fout` | `{regel: number \| null, tekst, code?, soort?}` | hedy, edublocks, trinket |
| `waarschuwing` | als `fout` | hedy |
| `code` | de code (gemaakt door de editor of getypt) | hedy, edublocks |
| `blokken` | de gebruikte blokken of commando's, op volgorde | hedy (commando's), edublocks (bloktypes) |
| `uitvoer` | de regels uitvoer (HTML: de tekstregels van de pagina) | hedy, edublocks, trinket |
| `vragen` | de vragen van `vraag`/`input`, op volgorde | hedy, edublocks, trinket |
| `getekend` | de tekenrobot tekende iets | hedy, trinket |
| `pad` | de punten van de tekenrobot | hedy |
| `elementen` | `[{tag, tekst?, attr?}]`, op volgorde | edublocks, trinket |
| `html`, `titel`, `tekst`, `tekstVoor`, `dom`, `geklikt`, `consolefouten` | de webpagina | edublocks, trinket |
| `paginas` | per pagina de figuren met plek en scripts (blokken als `{op, arg?, binnen?}`) | scratchjr |
| `sprites`, `zegt`, `toetsen`, `muis` | per sprite een reeks posities, wat ze zeiden, hoe ver ze bewogen per toets, en of ze de muis volgden | scratch |
| `modus` | `python` of `html` | edublocks, trinket |

## Gebeurtenissen van de editor

| soort | velden |
|---|---|
| `gewijzigd` | `project?` (als dat goedkoop is: hedy, edublocks, trinket; anders vraagt de app het zelf op) |
| `uitgevoerd` | `{ok, fout?}`: het kind klikte zelf op uitvoeren |
| `gereed` | `{ok, tekst?}`: een zware onderdeel is geladen (hedy: Pyodide) |

## Wat elke editor `kan`

| editor | laad | project | beperk | markeer | voeruit | stop | controleer | extra |
|---|---|---|---|---|---|---|---|---|
| scratch | ja | ja (sb3, json) | `blokken` (opcodes) | blok (opcode of id) gloeit | ja | ja | gedrag | plaatje, sprite |
| hedy | ja | ja | nee (het level beperkt) | regel | ja | ja | ja | |
| scratchjr | ja | ja | nee | nee | ja | ja | blokken en plekken | |
| edublocks | ja | ja | `categorieen` | blok (type of id) | ja | ja | ja | |
| trinket | ja | ja | nee | regel (en bestand) | ja | ja | ja | |

## Het oude protocol (tijdelijk)

Elke editor verstaat tijdelijk nog zijn oude sleutel (`{blokkenlab: 1}`, `{hedy: 1}`, `{scratchjr: 1}`,
`{edublocks: 1}`, `{trinket: 1}`) met de oude berichten en antwoorden, zodat een app die nog niet op Leerbrug draait
blijft werken. Gebeurtenissen gaan in het protocol dat de app het laatst sprak. Weg zodra alle apps over zijn
(`oud` in `Leerbrug.maak` weglaten).

## Een editor erbij

1. Laad `leerbrug.js` vóór je eigen `brug.js`.
2. `Leerbrug.maak({ editor: 'naam', kan: [...], bij: { laad(b) {...}, project() {...}, ... } })`. Een handeling
   geeft een object (of een Promise) terug; dat is het antwoord. Een fout gooien wordt een foutbericht.
   `Leerbrug.LATER` als je zelf later antwoordt (`brug.antwoord(id, {...})`).
3. Gebeurtenissen met `brug.meld('gewijzigd', {project})`.
