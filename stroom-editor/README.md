# Stroom-editor

Bouw een stroomkring op een grondplaat met drukknoppunten en probeer hem uit: batterijhouder, verbindingsstukken,
lampje, LED, schakelaar, drukknop, magneetschakelaar, aanraakschakelaar, lichtsensor, motor, zoemer en weerstand.
Draait als statische site in een iframe in de app en praat via Leerbrug (postMessage, `../universal-bridge`). Geen
server, geen accounts, geen opslag (los geopend bewaart hij alleen het bord in `localStorage`), geen verzoeken naar
buiten: alles staat in `public/`.

- **Openbare bron:** deze map hoort bij `learntocode-collection` en wordt openbaar: **geen lesinhoud, kaarten of
  nakijkregels hier** (ook niet in de tests). Die staan alleen in de app.
- **Hoe het werkt**
  - `src/kring.ts`: het model, de oplosser (knooppuntanalyse in kindermaat), de doelen, de schemasymbolen én de
    zinnen over de kring in elke taal (`WOORDEN`). Puur TypeScript zonder browser; de app kopieert dit bestand
    (`sommie/scripts/stroom-kring.mjs`) om met precies dezelfde code na te kijken.
  - `src/hulp.ts`: Zoek mee (wat is het eerste dat beter kan?) en de voorbeelden bij vrij bouwen, zonder browser. Staat
    alleen hier, niet in de app.
  - `src/talen.ts`: de teksten van de editor zelf (knoppen, meldingen, voorleesteksten) per taal.
  - `src/editor.ts`: tekenen en bedienen (Bouwen en Uitproberen; Bouwplaat en Schema). API op `window.StroomEditor`.
  - `public/brug.js`: de Leerbrug-kant (`hallo`, `laad`, `project`, `voeruit`, `stop`, `weergave`, `controleer`, `markeer`, `plaatje`); de
    berichten staan bovenin dat bestand.
- **Bouwen:** `npm install`, dan `npm run bouw` (bundelt `src/` met esbuild naar `public/editor.js` en kopieert
  `leerbrug.js`; die twee staan niet in git).
- **Lokaal:** `npm run serve`. Los geopend mogen ook `?bord=8x6`, `?weergave=schema` en `?stand=uitproberen`.
- **Testen:** `npm test` (bouwt eerst; de oplosser en de talen in node, dan de editor in Chrome for Testing uit
  `~/.cache/qa-chrome`, headless, achter een ouderpagina die Leerbrug spreekt). `SHOTS=<map> npm test` bewaart
  schermafdrukken. `PUPPETEER=<pad>` wijst puppeteer-core aan (standaard dat van sommie).
- **Licentie:** MIT.

## Taal

De app kiest de taal in het adres van de iframe: `?taal=nl|en|de|fr|es` (iets anders, of niets: `nl`). De editor
zet `<html lang>` en de titel, en `hallo` geeft `taal` terug. Onderdeelnamen en nummers die de app via `labels` en
`namen` meegeeft, blijven van de app en worden niet vertaald.

- **Teksten van de editor:** `src/talen.ts`, één woordenboek per taal. `vertaal(taal, sleutel, {plekjes})`; ontbreekt
  een zin in een taal, dan Engels, dan Nederlands. In Frans en Spaans staat de naam van een onderdeel na een dubbele
  punt ("Pièce posée : lampe"), zodat het voltooid deelwoord bij "pièce"/"pieza" hoort en het geslacht klopt.
- **Zinnen over de kring:** `src/kring.ts`, `WOORDEN` (per taal onderdeelnamen in enkelvoud en meervoud, geslacht
  voor lidwoorden in de/fr/es, categorieën, doelzinnen, waarom het niet klopt). `doelTekst(doel, namen?, taal?)`,
  `waaromNiet(opdracht, antwoord, taal?)`, `kringTekst(delen, taal?)`, `waaromNietErbij(kring, deel, taal?)`,
  `bakNaam(soort, meer?, taal?)` en `categorieNaam(id, taal?)`: zonder taal Nederlands, precies zoals vroeger.
- **Stijl:** voor kinderen van 6 tot 12, kort en vriendelijk, informeel (je, du, tu, tú; Spaans van Spanje), met de
  gewone schoolwoorden (Lämpchen, Taster, Summer; lampe, bouton-poussoir; bombilla, pulsador, zumbador, portapilas).
- **Een taal erbij:** voeg hem toe aan `Taal`/`TALEN` en `WOORDEN` in `kring.ts` en aan `UI` in `talen.ts`. De test
  eist dat elke taal elke zin heeft (met dezelfde `{plekjes}`) en dat er in de editor in die taal geen Nederlands
  staat.
- **Niet vertaald (technisch, voor de app, niet voor het kind):** foutmeldingen van `leesKring` en `laad` ("kring moet
  een object zijn", "project hoort niet bij stroom", "een doel klopt niet").
