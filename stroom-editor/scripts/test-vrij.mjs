// Test van vrij bouwen in de browser: niveaus, een draad trekken, voorbeelden, zoek mee, meten, bordmaat en het
// plaatje voor de galerij. En dat een les daar niets van ziet. test.mjs roept dit aan met zijn eigen pagina.
import path from 'node:path';
import assert from 'node:assert/strict';

export async function testVrij(page, SHOTS) {
  await page.setViewport({ width: 1100, height: 760 });
  const fr = page.frames().find((x) => x.url().startsWith('http://127.0.0.1:8671'));
  const vraag = (soort, velden = {}) => page.evaluate(([s, v]) => window.vraag(s, v), [soort, velden]);
  const laad = (data, extra = {}) => vraag('laad', { project: { editor: 'stroom', formaat: 'stroomkring', data }, ...extra });
  const weg = (qa) => fr.$eval(`[data-qa="${qa}"]`, (e) => e.hidden);
  const bak = () => fr.$$eval('.bakdeel', (l) => l.map((x) => x.dataset.bak));
  const nu = async () => (await vraag('project')).project.data;
  const leeg = { breed: 8, hoog: 6, delen: [] };

  await laad(leeg);
  assert.equal(await weg('niveau'), false);
  assert.equal((await bak()).length, 13, 'standaard alle onderdelen, zoals altijd');
  await fr.select('[data-qa="niveau"]', 'verder');
  assert.ok((await bak()).includes('led') && !(await bak()).includes('sensor'));
  await fr.select('[data-qa="niveau"]', 'basis');
  assert.deepEqual((await bak()).sort(), ['batterij', 'kabel', 'knop', 'lamp', 'motor', 'schakelaar']);

  // De keuze blijft bij opnieuw laden en gaat voor op het begin van de app; in een les geldt hij niet.
  await laad(leeg, { niveau: 'verder' });
  assert.equal(await fr.$eval('[data-qa="niveau"]', (e) => e.value), 'basis');
  await laad(leeg, { beperk: { bak: { led: 1, sensor: 1, kabel: 3 }, vast: [] } });
  assert.equal(await weg('niveau'), true, 'les: geen niveaukeuze');
  assert.equal(await weg('voorbeelden'), true, 'les: geen voorbeelden');
  assert.deepEqual((await bak()).sort(), ['kabel', 'led', 'sensor'], 'les: precies de bak van de les');
  await laad(leeg, { labels: { lamp: 'L' } });
  assert.equal(await weg('niveau'), true, 'les op het bord: geen niveaukeuze');
  assert.equal((await bak()).length, 13, 'les op het bord: alle onderdelen');

  // Zonder verbinding in de bak trek je ook geen draad.
  await laad(leeg, { beperk: { bak: { lamp: 1 }, vast: [] } });
  assert.equal((await fr.$$('.grijp')).length, 0);
  // Een draad trekken: van nopje naar nopje slepen.
  await laad(leeg);
  const kader = await (await page.$('iframe')).boundingBox();
  const plek = (k) => fr.$eval(`.grijp[data-knop="${k}"]`, (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const [p, q] = [await plek('1,1'), await plek('4,2')];
  await page.mouse.move(kader.x + p[0], kader.y + p[1]);
  await page.mouse.down();
  await page.mouse.move(kader.x + p[0] + 12, kader.y + p[1] + 6);
  await page.mouse.move(kader.x + q[0], kader.y + q[1], { steps: 4 });
  await page.mouse.up();
  assert.deepEqual((await nu()).delen.map((d) => [d.soort, d.van, d.naar]), [['kabel', [1, 1], [4, 2]]]);

  // Voorbeelden van dit niveau.
  await laad(leeg);
  await fr.click('[data-qa="voorbeelden"]');
  const vb = await fr.$$eval('[data-voorbeeld]', (l) => l.map((x) => x.dataset.voorbeeld));
  assert.ok(vb.includes('vbLamp') && !vb.includes('vbLed') && !vb.includes('vbAlarm'), 'voorbeelden van dit niveau');
  await fr.click('[data-voorbeeld="vbSchakelaar"]');
  assert.equal((await nu()).delen.length, 4);

  // Uitproberen: het bord blijft op zijn plek, Zoek mee wijst de open schakelaar aan.
  const x = () => fr.$eval('.bord', (e) => Math.round(e.getBoundingClientRect().x));
  const voor = await x();
  await vraag('voeruit');
  assert.equal(await x(), voor, 'het bord blijft staan');
  await fr.click('[data-qa="zoekmee"]');
  assert.equal(await fr.$eval('.hulp-tip', (e) => e.dataset.hulp), 'open');
  assert.equal((await fr.$$('.hulp-ring')).length, 1);
  await fr.click('.deel.soort-schakelaar');
  assert.equal(await fr.$eval('.hulp-tip', (e) => e.dataset.hulp), 'goed');
  assert.ok((await fr.$$eval('.lint-kern', (l) => l.map((e) => e.getAttribute('d')))).some((d) => d.includes('Q')), 'de stroom volgt de kabel');

  // Meten hoort bij Gevorderd.
  assert.equal(await weg('meet'), true);
  await fr.select('[data-qa="niveau"]', 'gevorderd');
  await fr.click('[data-qa="meet"]');
  const meters = await fr.$$eval('.meter', (l) => l.map((e) => e.textContent));
  assert.ok(meters.length === 3 && meters.every((t) => /^\d.* mA$/.test(t)), meters.join());
  await page.screenshot({ path: path.join(SHOTS, '21-vrij-meten.png') });
  await vraag('stop');

  // Een groter bord en weer terug.
  await fr.click('[data-qa="maat"]');
  assert.deepEqual([(await nu()).breed, (await nu()).hoog], [10, 8]);
  await fr.click('[data-qa="maat"]');
  assert.deepEqual([(await nu()).breed, (await nu()).hoog], [8, 6]);

  // Een plaatje voor de galerij, binnen de maat van de app.
  const pl = await vraag('plaatje', { breed: 160, hoog: 120, soort: 'jpeg' });
  assert.match(pl.plaatje, /^data:image\/(webp|jpeg);base64,/);
  assert.ok(pl.plaatje.length <= 4000, `plaatje ${pl.plaatje.length}`);

  // Alleen uitproberen: standaard geen hulp.
  await laad(await nu(), { beperk: { bouwen: false } });
  assert.equal((await fr.$$('[data-qa="zoekmee"], .hulp-tip')).length, 0);
  console.log('vrij bouwen: niveaus, draad trekken, voorbeelden, zoek mee, meten, plaatje: goed');
}
