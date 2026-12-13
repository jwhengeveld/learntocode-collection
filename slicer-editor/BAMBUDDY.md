# Printen via Bambuddy: handleiding voor de school

Met de knop **Stuur naar de printer via Bambuddy** in de slicer gaat een printklaar bestand rechtstreeks naar de
wachtrij van jullie eigen [Bambuddy](https://github.com/maziggy/bambuddy)-server, zonder SD-kaart. Dat is een optie
voor scholen met een handige ICT'er of een makerlab. Zonder Bambuddy werkt de slicer gewoon: bewaar het bestand en zet
het op de microSD-kaart of USB-stick van de printer.

Nagekeken in de broncode van Bambuddy (commit `137a410`, 13-12-2026). Niet getest met een echte printer of een echte
Bambuddy-server; wel met een nagebootste server (zie "Wat er gebeurt").

## Wat je nodig hebt

- Een Bambu Lab-printer met **LAN-modus** en **Developer Mode** aan. Zonder Developer Mode kan Bambuddy de printer
  alleen bekijken, niet laten printen.
- Een computer die altijd aan staat op hetzelfde netwerk als de printer (Windows-pc, Mac, Linux, NAS met Docker).
- Een **https-adres** voor Bambuddy met een proxy ervoor die onze slicer toelaat (stap 4). Zonder dat blokkeert de
  browser het versturen; je kunt dan alleen het bestand bewaren en zelf in Bambuddy uploaden.

## Stap 1: Developer Mode op de printer

1. Op de printer: **Instellingen** › **Netwerk** › **LAN Only Mode** aan.
2. Zet daarna **Developer Mode** aan (verschijnt pas als LAN-modus aan staat).
3. Noteer de **toegangscode**, het **IP-adres** en het **serienummer** (apparaatinfo).

Let op: de cloud en de Bambu Handy-app werken dan niet meer, firmware-updates gaan met de hand, en iedereen op hetzelfde
netwerk met de toegangscode kan de printer bedienen (de code staat op het scherm van de printer). Zet de printer op een
apart netwerk of VLAN, niet op het leerlingen-wifi, en geef hem een vast IP-adres.

## Stap 2: Bambuddy installeren

Kies één manier (de officiële uitleg staat in de [README van Bambuddy](https://github.com/maziggy/bambuddy#-quick-start)):

- **Windows:** de installer `bambuddy-windows-x64-setup.exe` van de [laatste release](https://github.com/maziggy/bambuddy/releases/latest).
  Vraagt eenmalig beheerdersrechten en draait daarna als Windows-service op `http://localhost:8000`.
- **Docker** (Linux, Mac, NAS): `docker compose up -d` met hun `docker-compose.yml`; daarna `http://<ip-van-de-computer>:8000`.
  Gebruik `network_mode: host` als Bambuddy printers zelf moet vinden.

Open Bambuddy, zet **inloggen** aan (gebruikers en wachtwoorden), en voeg de printer toe met IP-adres, serienummer en
toegangscode. Zet in Bambu Studio bij de printer **Store sent files on external storage** aan (dat vraagt Bambuddy).

## Stap 3: een API-sleutel maken

In Bambuddy: **Instellingen** › **API-sleutels** › **Nieuwe API-sleutel maken**. Naam bijvoorbeeld "Slicer
leerkrachten". Vink alleen aan:

- **Status lezen** (om de printers op te halen),
- **Wachtrij beheren** (om een print in de wachtrij te zetten),
- **Bibliotheek beheren** (om het bestand te uploaden).

Niet nodig: **Printer bedienen**. Kopieer de sleutel (begint met `bb_`); hij wordt maar één keer getoond. Een sleutel
komt alleen bij de printers van wie hem maakte. Wil je dat elke opdracht eerst door iemand wordt nagekeken, gebruik
dan de groepsrechten van Bambuddy ("Jobs that wait for review").

## Stap 4: https en toegang voor de slicer (CORS)

De slicer draait op `https://programmeren.oefenen.app/slicer/`. Een browser laat zo'n pagina alleen praten met een
andere server als die server dat zelf toestaat (**CORS**). **Bambuddy zet die toestemming niet en heeft er geen
instelling voor** (in de code staat geen CORS-middleware). Daarom zet je er een proxy voor die:

1. Bambuddy op **https** aanbiedt (een http-adres vanaf een https-pagina blokkeren Safari en Firefox altijd; Chrome
   vraagt eerst toestemming, zie onder);
2. CORS-koppen toevoegt voor precies onze oorsprong.

Voorbeeld met nginx (aanvulling op het voorbeeld in de README van Bambuddy; `bambuddy.school.lan` en de certificaten
zijn van jullie):

```nginx
server {
    listen 443 ssl http2;
    server_name bambuddy.school.lan;
    ssl_certificate     /pad/naar/cert.pem;
    ssl_certificate_key /pad/naar/key.pem;
    client_max_body_size 200m;

    location /api/v1/ {
        if ($request_method = OPTIONS) {
            add_header Access-Control-Allow-Origin  "https://programmeren.oefenen.app" always;
            add_header Access-Control-Allow-Methods "GET, POST, OPTIONS" always;
            add_header Access-Control-Allow-Headers "X-API-Key, Content-Type" always;
            add_header Access-Control-Max-Age 600 always;
            add_header Access-Control-Allow-Private-Network "true" always;
            return 204;
        }
        add_header Access-Control-Allow-Origin "https://programmeren.oefenen.app" always;
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 86400;
    }
}
```

Een certificaat voor een intern adres: van de eigen ICT (interne CA, op de schoolcomputers vertrouwd), of via
Tailscale (`tailscale cert`; Bambuddy noemt dat zelf). Een zelfondertekend certificaat werkt niet: de browser geeft
dan een fout zonder doorklikken.

**Chrome (ook Chromebook) en een http-adres:** sinds Chrome 142 vraagt Chrome toestemming als een website iets op het
lokale netwerk wil bereiken ("Local Network Access"). Na "Toestaan" mag een https-pagina dan ook een **http**-adres
met een privé-IP of `.local`-naam gebruiken ([Chrome-blog](https://developer.chrome.com/blog/local-network-access)).
De slicer geeft daarvoor `targetAddressSpace` mee. CORS blijft dan wel nodig. Op beheerde Chromebooks kan de beheerder
dit vooraf toestaan of verbieden. Safari en Firefox: gebruik https.

**Aan onze kant nog nodig:** de slicerpagina mag nu alleen met zijn eigen site praten (`connect-src 'self'`). Voordat
Bambuddy werkt, moet de websiteconfiguratie (`vercel.json`) voor `/slicer/` verbindingen naar `http:`/`https:` toestaan.

## Stap 5: koppelen in de slicer

1. Maak een printopdracht printklaar (Bambu-printer gekozen).
2. Klap **Stuur naar de printer via Bambuddy** open.
3. Vul het adres in (bijv. `https://bambuddy.school.lan`) en de API-sleutel.
4. **Printers ophalen**, kies de printer.
5. Laat **Meteen starten als de printer vrij is** uit: dan komt de print klaar te staan in de wachtrij van Bambuddy en
   start iemand hem daar, na een blik op de plaat. Aan: Bambuddy start zodra de printer vrij is.
6. **Stuur naar Bambuddy**.

Adres en sleutel worden alleen op deze computer bewaard (in de browser, `localStorage`). Ze gaan niet naar
oefenen.app. Op een gedeelde computer: maak per lokaal een eigen sleutel, zodat je er één kunt intrekken.

## Wat er gebeurt

1. `GET /api/v1/printers/` met de kop `X-API-Key`: de lijst met printers.
2. `POST /api/v1/library/files` (multipart, veld `file`): het `.gcode.3mf` komt in de bibliotheek van Bambuddy.
   Bambuddy herkent het als gesliced bestand en slicet niet opnieuw.
3. `POST /api/v1/queue/` met `{library_file_id, printer_id, plate_id: 1, manual_start}`: de print in de wachtrij.
   Bambuddy stuurt hem daarna zelf naar de printer (FTPS en MQTT, met Developer Mode).

Getest tegen een nagebootste Bambuddy: de drie verzoeken, de sleutel en de velden kloppen. Met de huidige
websiteconfiguratie gaat er (terecht) geen verzoek de deur uit en ziet de leerkracht de uitleg met de terugval.

## Als het niet lukt

| Melding | Wat te doen |
|---|---|
| "Deze browser kon Bambuddy niet bereiken" | Zit deze computer op het schoolnetwerk? Klopt het adres (open het in een nieuw tabblad)? Is het https met een geldig certificaat? Staat de proxy met CORS ervoor (stap 4)? In Chrome: toestemming voor het lokale netwerk gegeven? |
| "Bambuddy weigert de sleutel" | Sleutel opnieuw kopiëren, of een nieuwe maken met Status lezen, Wachtrij beheren en Bibliotheek beheren. |
| "Bambuddy antwoordde 400 …" | Meestal de bestandsnaam of het bestand; probeer opnieuw printklaar te maken. |
| De print blijft in de wachtrij staan | Zo hoort het als "Meteen starten" uit staat, of als de groep "review" vraagt: start hem in Bambuddy. Staat de printer in Developer Mode en is hij verbonden? |
| Niets werkt | **Bewaar** het bestand, open Bambuddy (link in het paneel) en sleep het bestand in de bibliotheek; of zet het op de SD-kaart. |

## Alleen met een echte printer en server te bevestigen

- Of Bambuddy ons `.gcode.3mf` zonder klagen aanneemt en de printer het start (per model).
- Of de proxy-instelling hierboven in jullie netwerk werkt (certificaat, CORS, Chrome-toestemming, beheerde laptops).
- Upload-snelheid over wifi, en gedrag na een firmware-update van de printer.
