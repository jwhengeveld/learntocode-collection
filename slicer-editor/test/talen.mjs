// De teksten van de slicer: elke zin in alle vijf talen met dezelfde plekjes, elke gebruikte sleutel bestaat, en de
// taal komt uit het adres of van de site. Zonder browser en zonder npm-pakketten.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TALEN, T, t, tn, getal, zetTaal, taalVanSite, taalBijOpenen } from '../src/talen.js';

const lees = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const plekjes = (z) => [...z.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
for (const [k, z] of Object.entries(T)) {
  assert.equal(z.length, TALEN.length, `${k}: ${z.length} talen`);
  for (const x of z) assert.ok(typeof x === 'string' && x.trim(), `${k}: leeg`);
  // Een vorm voor één mag het aantal weglaten; verder heeft elke taal dezelfde plekjes.
  const uniek = (x) => [...new Set(plekjes(x).split(','))].join();
  for (const [i, x] of z.entries()) assert.equal(uniek(x), uniek(z[0]), `${k} (${TALEN[i]}): andere plekjes`);
}
const gebruikt = new Set();
const html = lees('public/index.html');
for (const m of html.matchAll(/data-t(?:-title|-label)?="(\w+)"/g)) gebruikt.add(m[1]);
const bron = ['app', 'bambuddy', 'model', 'printers'].map((f) => lees(`src/${f}.js`)).join('\n');
for (const m of bron.matchAll(/(?<![\w.$])(?:t|tekst)\((?:'(\w+)'|[^()'"]*(?:\([^()]*\))?[^()'"]*\? '(\w+)' : (?:[^()'"]*\? '(\w+)' : )?'(\w+)')/g)) for (const s of m.slice(1)) if (s) gebruikt.add(s);
for (const m of bron.matchAll(/(?<![\w.$])tn\('(\w+)'/g)) for (const v of ['1', 'N']) gebruikt.add(m[1] + v);
for (const m of bron.matchAll(/'(stap\w+|h2d)'/g)) gebruikt.add(m[1]);
for (const s of gebruikt) assert.ok(T[s], 'geen tekst voor ' + s);
const over = Object.keys(T).filter((k) => !gebruikt.has(k));
assert.deepEqual(over, ['paginatitel'], 'tekst die nergens gebruikt wordt');

/* Taal: het adres wint, dan de site, dan Nederlands. */
const open = (o) => taalBijOpenen(o).taal;
assert.deepEqual(taalBijOpenen({ zoek: '?taal=fr', inIframe: true, ouders: ['https://learnbits.app'] }), { taal: 'fr', vast: true });
assert.equal(open({ zoek: '?lang=de-DE' }), 'de');
assert.equal(open({ zoek: '?taal=xx', inIframe: true, ouders: ['https://repasar.app'] }), 'es');
assert.equal(open({ inIframe: true, ouders: ['null'], herkomst: '' }), 'nl');
assert.equal(open({ zoek: '?van=entrainer.app' }), 'fr');
assert.equal(open({ herkomst: 'https://ueben.app/x' }), 'de');
assert.equal(open({}), 'nl');
assert.equal(taalVanSite('http://learnbits.app.localhost:3230'), 'en');

/* Invullen, enkelvoud en meervoud, de komma of de punt. */
zetTaal('nl');
assert.equal(tn('opPlaat', 1), '1 ontwerp op de plaat.');
assert.equal(tn('opPlaat', 3), '3 ontwerpen op de plaat.');
assert.equal(t('gram', { g: getal(12.35) }), '12,35 gram');
assert.equal(getal(0.2, 2), '0,20');
assert.equal(t('dezeLater', { naam: '$& {n}' }).startsWith('$& {n} past niet meer'), true);
zetTaal('en');
assert.equal(t('gram', { g: getal(1234.5) }), '1234.5 grams');
zetTaal('es');
assert.equal(getal(1234.5), '1234,5');
assert.equal(zetTaal('xx'), 'nl');
console.log(`ok  talen: ${Object.keys(T).length} zinnen in ${TALEN.length} talen`);
