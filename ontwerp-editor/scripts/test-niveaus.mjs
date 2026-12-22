// Test van de niveaus bij vrij gebruik en van wat er vanaf Verder bij komt: lagen, werkvlak, liniaal, raster, binnenin
// kijken, op een vorm zetten. En dat een les zijn eigen niveau houdt. test.mjs roept dit aan met zijn eigen frame.
import assert from 'node:assert/strict';

export async function testNiveaus({ vraag, fr, stap, p }) {
  const kader = await (await p.$('iframe')).boundingBox();
  const kiezer = () => fr.evaluate(() => { const k = document.querySelector('.kind-niveau'); return { weg: k.hidden, waarde: k.value }; });
  const kies = (n) => fr.select('.kind-niveau', n);
  const ziet = (id) => fr.evaluate((i) => getComputedStyle(window.dabble.btn[i]).display !== 'none', id);
  const zichtbaar = (kies) => fr.evaluate((k) => { const e = document.querySelector(k); return !!e && getComputedStyle(e).display !== 'none'; }, kies);

  // Een les: het niveau van de les, zonder keuze.
  await fr.evaluate(() => localStorage.removeItem('ontwerp.modus'));
  await vraag('laad', { project: null, beperk: { vormen: null }, instellingen: { modus: 'gevorderd' } });
  assert.deepEqual(await kiezer(), { weg: true, waarde: 'gevorderd' }, 'les: niveau vast');
  await vraag('laad', { project: null, beperk: { vormen: ['box'] }, instellingen: { modus: 'basis' } });
  assert.deepEqual(await kiezer(), { weg: true, waarde: 'basis' });
  assert.equal(await ziet('outliner'), false, 'les in Basis: geen lagen');
  assert.equal(await zichtbaar('.side-tools'), false);

  // Vrij gebruik (zoals de app het stuurt: modus basis, geen beperk): het kind kiest.
  const vrij = { project: null, instellingen: { modus: 'basis', schetsen: true } };
  await vraag('beperk', { vormen: null });
  await vraag('laad', vrij);
  assert.deepEqual(await kiezer(), { weg: false, waarde: 'basis' });
  await kies('verder');
  for (const id of ['outliner', 'section', 'cruise']) assert.equal(await ziet(id), true, id);
  assert.equal(await ziet('pattern'), false, 'patronen pas bij Gevorderd');
  assert.equal(await zichtbaar('.side-tools'), true);
  assert.equal(await zichtbaar('.gridbar'), true);
  await vraag('laad', vrij);
  assert.deepEqual(await kiezer(), { weg: false, waarde: 'verder' }, 'de keuze van het kind blijft');
  await vraag('laad', { ...vrij, instellingen: { modus: 'basis', niveaus: false } });
  assert.deepEqual(await kiezer(), { weg: true, waarde: 'basis' }, 'de app kan de keuze uitzetten');
  await vraag('laad', { project: null, beperk: { vormen: null }, instellingen: { modus: 'basis' } });
  assert.deepEqual(await kiezer(), { weg: true, waarde: 'basis' }, 'een les gaat voor op de keuze van het kind');
  await vraag('laad', vrij);
  stap('niveaus: vrij kiest het kind, in een les niet');

  // Werkvlak kiezen en neerzetten, zoals in Tinkercad: W, klik op de bovenkant van het blok, dan de andere vorm en D.
  await kies('basis');
  assert.equal(await zichtbaar('.side-tools'), true, 'werkvlak ook op Basis bij vrij gebruik');
  assert.equal(await zichtbaar('.side-tools > :nth-child(2)'), false, 'de liniaal pas bij Verder');
  const punt = await fr.evaluate(() => {
    const e = window.dabble.editor, S = window.dabbleLib.shapes;
    const [blok, cil] = ['box', 'cylinder'].map((id) => S.nodeFromCatalog(S.CATALOG.find((x) => x.id === id)));
    e.addNode(blok); e.addNode(cil);
    e.select([cil.id]); e.setPosition('x', 45); e.clearSelection();
    window.dabble.viewport.home();
    const b = e.bounds([blok], true);
    window.proef = { cil: cil.id, blok: blok.id, top: b.max.z, midden: [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.max.z] };
    return true;
  });
  assert.ok(punt);
  await new Promise((r) => setTimeout(r, 900));
  const plek = await fr.evaluate(() => {
    const vp = window.dabble.viewport, q = new window.dabbleLib.THREE.Vector3(...window.proef.midden).project(vp.camera), r = vp.canvas.getBoundingClientRect();
    return [r.x + (q.x + 1) / 2 * r.width, r.y + (1 - q.y) / 2 * r.height];
  });
  await fr.evaluate(() => document.activeElement && document.activeElement.blur());
  await fr.click('.side-tools button');
  assert.equal(await fr.evaluate(() => window.dabble.editor.tool), 'workplane');
  await p.mouse.click(kader.x + plek[0], kader.y + plek[1]);
  assert.equal(await fr.evaluate(() => window.dabble.editor.hasFrame), true, 'het werkvlak ligt op het blok');
  assert.match(await fr.$eval('.mode-banner', (e) => e.textContent), /Neerzetten \(D\)/);
  await fr.evaluate(() => window.dabble.editor.select([window.proef.cil]));
  await p.keyboard.press('d');
  const onder = () => fr.evaluate(() => { const e = window.dabble.editor; return [e.bounds([e.node(window.proef.cil)], true).min.z, window.proef.top]; });
  const [z, top] = await onder();
  assert.ok(top > 1 && Math.abs(z - top) < 0.001, `de cilinder staat op de hoogte van het blok (${z}, ${top})`);
  // Terug op de plaat, met de knop in de balk; daarna zet D hem weer op de grond.
  await fr.evaluate(() => [...document.querySelectorAll('.mode-banner button')].pop().click());
  assert.equal(await fr.evaluate(() => window.dabble.editor.hasFrame), false);
  await fr.evaluate(() => window.dabble.btn.drop.click());
  assert.ok(Math.abs((await onder())[0]) < 0.001, 'weer op de plaat');
  // Een les op Basis: geen werkvlak kiezen.
  await vraag('laad', { project: null, beperk: { vormen: null }, instellingen: { modus: 'basis' } });
  assert.equal(await zichtbaar('.side-tools'), false);
  await vraag('laad', vrij);
  await kies('verder');
  stap('werkvlak op een vorm kiezen en neerzetten met D');

  // Lagen: twee vormen, één verbergen, vastzetten.
  await fr.evaluate(() => {
    const e = window.dabble.editor;
    const S = window.dabbleLib.shapes;
    for (const id of ['box', 'cylinder']) e.addNode(S.nodeFromCatalog(S.CATALOG.find((x) => x.id === id)));
    e.clearSelection();
    window.dabble.btn.outliner.click();
  });
  const rijen = () => fr.$$eval('.outliner-row:not(.outliner-part)', (l) => l.map((x) => x.querySelector('.name').textContent));
  assert.deepEqual(await rijen(), ['Cilinder 1', 'Blok 1']);
  assert.equal(await fr.$eval('.outliner-head span', (e) => e.textContent), 'Lagen (2)');
  assert.equal(await ziet('showall'), false);
  await fr.evaluate(() => document.querySelector('.outliner-row [title="Verbergen"]').click());
  assert.equal((await vraag('controleer')).aantal, 1, 'een verborgen vorm telt niet mee');
  assert.equal((await vraag('controleer')).verborgen, 1);
  assert.equal(await ziet('showall'), true, 'Alles tonen verschijnt');
  const venster = await fr.evaluate(() => { window.OntwerpKind.api.naarDePrinter(); const v = document.querySelector('.kind-venster'); const t = v.textContent; v.remove(); return t; });
  assert.match(venster, /verborgen/, 'de printcontrole zegt dat er iets verborgen is');
  // Naar Basis: het paneel gaat dicht, maar Alles tonen blijft, anders is de vorm zoek.
  await kies('basis');
  assert.equal(await zichtbaar('.outliner.open'), false);
  assert.equal(await ziet('showall'), true);
  await fr.evaluate(() => window.dabble.btn.showall.click());
  assert.equal((await vraag('controleer')).aantal, 2);
  assert.equal(await ziet('showall'), false);
  stap('lagen: verbergen, tonen en de printcontrole');

  // Binnenin kijken en de liniaal gaan uit bij Basis; het ontwerp verandert er niet van.
  await kies('verder');
  const voor = JSON.stringify((await vraag('project')).project.data.nodes);
  await fr.evaluate(() => { window.dabble.btn.section.click(); });
  assert.equal(await zichtbaar('.section-bar.open'), true);
  assert.equal(await fr.$eval('.section-bar b', (e) => e.textContent), 'Doorsnede');
  await fr.evaluate(() => window.dabble.editor.setTool('ruler'));
  assert.match(await fr.$eval('.mode-banner', (e) => e.textContent), /liniaal/);
  await kies('basis');
  assert.equal(await zichtbaar('.section-bar.open'), false);
  assert.equal(await fr.evaluate(() => window.dabble.editor.tool), 'select');
  assert.equal(JSON.stringify((await vraag('project')).project.data.nodes), voor, 'het ontwerp is gelijk gebleven');

  // Het raster: de stapgrootte hoort bij het ontwerp.
  await kies('verder');
  await fr.select('.gridbar select', '5');
  assert.equal(await fr.evaluate(() => window.dabble.editor.doc.workplane.snap), 5);
  // Gevorderd past met alle knoppen in beeld.
  await kies('gevorderd');
  const buiten = await fr.evaluate(() => Object.entries(window.dabble.btn).filter(([, b]) => b.closest('.toolbar') && b.offsetParent && b.getBoundingClientRect().right > innerWidth + 1).map(([id]) => id));
  assert.deepEqual(buiten, [], 'geen knoppen buiten beeld');
  await fr.evaluate(() => localStorage.removeItem('ontwerp.modus'));
  await vraag('laad', { project: null, beperk: { vormen: null }, instellingen: { modus: 'basis' } });
  stap('binnenin kijken, liniaal, raster en de knoppenbalk');
}
