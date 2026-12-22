// De merkbalk: alleen standalone, `?van=` alleen van de lijst, anders de herkomst, anders oefenen.app.
// Draai: node universal-bridge/test/merkbalk.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../merkbalk.js', import.meta.url), 'utf8');

function draai({ adres, referrer = '', inIframe = false, bewaard = null }) {
  const url = new URL(adres);
  const kinderen = [];
  const maak = (tag) => ({ tag, style: {}, attrs: {}, kinderen: [], setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.kinderen.push(c); } });
  const opslag = new Map(bewaard ? [['merkbalk-van', bewaard]] : []);
  const document = {
    referrer,
    body: { appendChild: (c) => kinderen.push(c) },
    createElement: maak,
    getElementById: () => null,
    addEventListener() {},
  };
  const window = {};
  window.top = inIframe ? {} : window;
  vm.runInNewContext(code, {
    window, document, location: url, URL, URLSearchParams,
    sessionStorage: { getItem: (k) => opslag.get(k) ?? null, setItem: (k, v) => opslag.set(k, v) },
  });
  const balk = kinderen[0];
  if (!balk) return null;
  return { tekst: balk.kinderen[0].textContent, terug: balk.kinderen[1].href, link: balk.kinderen[1].textContent };
}

/* In een iframe: niets. */
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/hedy/', inIframe: true }), null);
/* Zonder iets: oefenen.app. */
let b = draai({ adres: 'https://programmeren.oefenen.app/hedy/?level=3' });
assert.equal(b.tekst, 'Hedy · een editor van oefenen.app');
assert.equal(b.terug, 'https://oefenen.app/');
/* ?van= van de lijst, ook een subdomein; de taal volgt de site. */
b = draai({ adres: 'https://programmeren.oefenen.app/stroom/?van=learnbits.app' });
assert.equal(b.tekst, 'Circuits · an editor by learnbits.app');
assert.equal(b.terug, 'https://learnbits.app/');
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/trinket/?van=rekenen.oefenen.app' }).terug, 'https://oefenen.app/');
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/hedy/?van=ueben.app' }).terug, 'https://xn--ben-goa.app/');
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/hedy/?van=xn--ben-goa.app' }).tekst, 'Hedy · ein Editor von üben.app');
/* Niet van de lijst: niet gevolgd. */
for (const kwaad of ['evil.com', 'oefenen.app.evil.com', 'evil-oefenen.app', 'javascript:alert(1)', 'https://evil.com/oefenen.app', 'localhost:3000']) {
  assert.equal(draai({ adres: `https://programmeren.oefenen.app/hedy/?van=${encodeURIComponent(kwaad)}` }).terug, 'https://oefenen.app/', kwaad);
}
/* De herkomst als er geen ?van= is, ook alleen van de lijst. */
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/makecode/', referrer: 'https://repasar.app/probeer/makecode' }).terug, 'https://repasar.app/');
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/makecode/', referrer: 'https://evil.com/' }).terug, 'https://oefenen.app/');
/* ?van= wint van de herkomst; bewaard wint van de herkomst. */
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/hedy/?van=entrainer.app', referrer: 'https://repasar.app/' }).terug, 'https://entrainer.app/');
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/hedy/', bewaard: 'learnbits.app' }).terug, 'https://learnbits.app/');
/* Lokaal alleen als de editor zelf lokaal draait. */
assert.equal(draai({ adres: 'http://localhost:8610/hedy/?van=learnbits.app.localhost:3230' }).terug, 'http://learnbits.app.localhost:3230/');
assert.equal(draai({ adres: 'http://localhost:8610/hedy/?van=learnbits.app.localhost:3230' }).link, 'Go to learnbits.app');
/* Scratch staat onder /scratch/. */
assert.match(draai({ adres: 'https://programmeren.oefenen.app/scratch/' }).tekst, /^Scratch · /);

/* De slicer heet Slicer (22-12-2026: hij stond er als Scratch), en een editor die nog niet op de lijst staat nooit als een andere. */
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/slicer/' }).tekst, 'Slicer · een editor van oefenen.app');
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/slicer/?van=entrainer.app' }).tekst, 'Slicer · un éditeur de entrainer.app');
assert.match(draai({ adres: 'https://programmeren.oefenen.app/nieuw/' }).tekst, /^Nieuw · /);
/* Geen site bekend, wel een taal: de site van die taal. ?van= en de herkomst winnen; een onbekende taal is oefenen.app. */
for (const [taal, site] of [['nl', 'oefenen.app'], ['en', 'learnbits.app'], ['de', 'xn--ben-goa.app'], ['fr', 'entrainer.app'], ['es', 'repasar.app'], ['it', 'oefenen.app']])
  assert.equal(draai({ adres: `https://programmeren.oefenen.app/stroom/?taal=${taal}` }).terug, `https://${site}/`, taal);
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/makecode/?lang=fr' }).terug, 'https://entrainer.app/');
assert.equal(draai({ adres: 'https://programmeren.oefenen.app/stroom/?taal=de&van=oefenen.app' }).terug, 'https://oefenen.app/');

console.log('merkbalk: alles goed');
