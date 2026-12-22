// npm test: de ScratchJr-editor in een gewone browser via de brug (SCRATCHJR_URL=… voor een andere plek). Desktop 1366×768 (muis) en iPad 1024×768 (aanraken).
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing';
const SHOTS = (process.env.SHOTS || (await import('node:os')).tmpdir() + '/scratchjr-shots') + '/';
const PORT = process.env.PORT || 8631;
/* SCRATCHJR_URL: test een andere plek, bv. http://localhost:8610/scratchjr (onder Blokkenlab, zoals op
   programmeren.oefenen.app). De gastpagina blijft op PORT, dus de editor staat dan op een andere oorsprong, zoals in de app. */
const EDITOR = (process.env.SCRATCHJR_URL || '').replace(/\/$/, '');
const URL = 'http://localhost:' + PORT + '/test/' + (EDITOR ? '?editor=' + encodeURIComponent(EDITOR) : '');
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(SHOTS, { recursive: true });
/* Eigen server (scripts/serve.mjs) op PORT, alleen voor deze test. */
const server = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'serve.mjs')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
await new Promise((r) => setTimeout(r, 600));
let ok = 0, mis = 0;
const check = (naam, goed, info = '') => { goed ? ok++ : mis++; console.log((goed ? 'OK   ' : 'MIS  ') + naam + (info ? '  ' + info : '')); };

const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const fouten = [];

async function open(viewport) {
  const p = await b.newPage();
  await p.setViewport(viewport);
  p.on('pageerror', (e) => fouten.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) fouten.push(m.text()); });
  await p.goto(URL, { waitUntil: 'load' });
  const frame = () => p.frames().find((x) => x.url().includes('/scratchjr/'));
  const vraag = (soort, extra, ms = 20000) => p.evaluate((s, e, ms) => Promise.race([vraag(s, e), new Promise((r) => setTimeout(() => r({ soort: 'TIMEOUT' }), ms))]), soort, extra, ms);
  return { p, frame, vraag };
}

/* Middelpunt van een element in de iframe, in paginacoördinaten (de iframe vult de pagina). */
async function midden(frame, js) {
  return frame.evaluate((js) => {
    const el = eval(js); const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
  }, js);
}
/* De blokken in het palet hebben geen kenmerk (Reborn koppelt ze via een WeakMap): we zoeken ze op hun plek, zoals in
   setupPalettesDef van Reborn. */
const PLEK = { onflag: 0, forward: 0, up: 2 };
const paletBlok = (op) => `document.getElementById('palette').childNodes[${PLEK[op]}]`;
const categorie = (i) => `document.getElementById('selectors').childNodes[${i + 1}]`;

async function sleepMuis(p, van, naar) {
  await p.mouse.move(van.x, van.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(van.x + (naar.x - van.x) * i / 12, van.y + (naar.y - van.y) * i / 12); await wacht(15); }
  await p.mouse.up(); await wacht(300);
}
async function sleepVinger(p, van, naar) {
  const cdp = await p.createCDPSession();
  const t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await t('touchStart', van.x, van.y);
  for (let i = 1; i <= 12; i++) { await t('touchMove', van.x + (naar.x - van.x) * i / 12, van.y + (naar.y - van.y) * i / 12); await wacht(15); }
  await t('touchEnd'); await wacht(300);
}
async function tik(p, punt, aanraak) {
  if (aanraak) await p.touchscreen.tap(punt.x, punt.y); else await p.mouse.click(punt.x, punt.y);
  await wacht(300);
}
const spriteX = (frame) => frame().evaluate(() => window.__jrBrug.controleer()[0].sprites[0].x);

async function ronde(naam, viewport, aanraak) {
  console.log('\n== ' + naam + ' ' + viewport.width + '×' + viewport.height + (aanraak ? ' (aanraken)' : ' (muis)'));
  const { p, frame, vraag } = await open(viewport);
  const t0 = Date.now();
  const hallo = await vraag('hallo');
  check('hallo → klaar', hallo.klaar === true);
  const leeg = await vraag('laad', { project: {} });
  check('laad (leeg project) → geladen', leeg.geladen === true, (Date.now() - t0) + ' ms vanaf openen');
  await p.screenshot({ path: SHOTS + naam + '-1-leeg.png' });

  // Plaatje (13-12-2026): het podium met de figuur (het standaarddier) als data-URL ≤ 4000 tekens, een echt beeld.
  const pl = await vraag('plaatje');
  const beeld = typeof pl.plaatje === 'string' ? await p.evaluate(async (url) => {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data; const kleuren = new Set(); let anders = 0;
    for (let i = 0; i < d.length; i += 4) { kleuren.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 60) anders++; }
    return { w: c.width, h: c.height, kleuren: kleuren.size, anders: anders / (d.length / 4) };
  }, pl.plaatje) : null;
  check('plaatje → data-URL ≤ 4000 tekens, een echt beeld met de figuur',
    !!beeld && /^data:image\/(webp|jpeg);base64,/.test(pl.plaatje) && pl.plaatje.length <= 4000 && beeld.w >= 100 && beeld.kleuren > 8 && beeld.anders > 0.01,
    pl.plaatje ? `${pl.plaatje.slice(5, pl.plaatje.indexOf(';'))} ${beeld && beeld.w}×${beeld && beeld.h}, ${pl.plaatje.length} tekens, ${beeld && beeld.kleuren} kleuren, ${beeld && Math.round(beeld.anders * 100)}% niet achtergrond` : JSON.stringify(pl));
  if (pl.plaatje) fs.writeFileSync(SHOTS + naam + '-plaatje.' + (pl.plaatje.startsWith('data:image/webp') ? 'webp' : 'jpg'), Buffer.from(pl.plaatje.split(',')[1], 'base64'));
  const pg = await vraag('plaatje', { breed: 480, hoog: 360, kwaliteit: 0.95 });
  check('plaatje groot gevraagd → toch ≤ 4000 tekens', typeof pg.plaatje === 'string' && pg.plaatje.length <= 4000, String(pg.plaatje && pg.plaatje.length));

  // Gele categorie (triggers), groene vlag-blok naar het script
  await tik(p, await midden(frame(), categorie(0)), aanraak);
  const vlag = await midden(frame(), paletBlok('onflag'));
  const doel = { x: 180, y: viewport.height - 150 };
  await (aanraak ? sleepVinger : sleepMuis)(p, vlag, doel);
  // Blauwe categorie (beweging), 'vooruit' er vlak achter
  await tik(p, await midden(frame(), categorie(1)), aanraak);
  const vooruit = await midden(frame(), paletBlok('forward'));
  await (aanraak ? sleepVinger : sleepMuis)(p, vooruit, { x: doel.x + vlag.w * 0.95, y: doel.y });
  const c1 = await vraag('controleer');
  const scripts = c1.paginas?.[0]?.sprites?.[0]?.scripts || [];
  const ops = scripts.map((s) => s.map((x) => x.op).join('>'));
  check('blokken in het script (controleer)', ops.includes('onflag>forward'), JSON.stringify(ops));
  await p.screenshot({ path: SHOTS + naam + '-2-script.png' });

  // Groene vlag in de editor: beweegt de sprite?
  const x0 = await spriteX(frame);
  await tik(p, await midden(frame(), "document.getElementById('go')"), aanraak);
  await wacht(1500);
  const x1 = await spriteX(frame);
  check('groene vlag (knop) laat de sprite bewegen', x1 > x0, `x ${x0} → ${x1}`);
  await p.screenshot({ path: SHOTS + naam + '-3-na-vlag.png' });

  // Opslaan via de brug en terugladen (de editor herlaadt zichzelf)
  const pr = await vraag('project');
  check('project → JSON', !!pr.project?.json?.pages, JSON.stringify(pr.project).length + ' tekens');
  fs.writeFileSync(SHOTS + naam + '-project.json', JSON.stringify(pr.project, null, 1));
  const terug = await vraag('laad', { project: { json: { pages: ['page 1'], currentPage: 'page 1', 'page 1': { ...pr.project.json['page 1'] } }, media: pr.project.media } }, 30000);
  check('laad (eigen project, na herladen) → geladen', terug.geladen === true);
  const c2 = await vraag('controleer');
  const ops2 = (c2.paginas?.[0]?.sprites?.[0]?.scripts || []).map((s) => s.map((x) => x.op).join('>'));
  check('teruggeladen project heeft hetzelfde script', JSON.stringify(ops2) === JSON.stringify(ops), JSON.stringify(ops2));

  // Groene vlag via de brug
  const x2 = await spriteX(frame);
  await vraag('start'); await wacht(1500);
  const x3 = await spriteX(frame);
  check('start (brug) laat de sprite bewegen', x3 > x2, `x ${x2} → ${x3}`);
  await vraag('stop');

  // 'gewijzigd' na een wijziging
  await p.evaluate(() => { window.gebeurtenissen.length = 0; });
  await tik(p, await midden(frame(), categorie(1)), aanraak);
  const omhoog = await midden(frame(), paletBlok('up'));
  await (aanraak ? sleepVinger : sleepMuis)(p, omhoog, { x: 500, y: viewport.height - 80 });
  await wacht(1200);
  const gb = await p.evaluate(() => window.gebeurtenissen.slice());
  check("gebeurtenis 'gewijzigd'", gb.includes('gewijzigd'), JSON.stringify(gb));
  const gw = await p.evaluate(() => window.berichten.filter((m) => m.soort === 'gewijzigd'));
  const meeOps = (gw.at(-1)?.project?.data?.json?.['page 1']?.sprites || []).length;
  check("'gewijzigd' stuurt het project mee", !!gw.at(-1)?.project?.data?.json?.pages && gw.at(-1).project.editor === 'scratchjr' && meeOps >= 1, JSON.stringify(gw.at(-1)?.project || {}).length + ' tekens');
  // hooguit één keer per 2 s: vijf wijzigingen, elk na 900 ms (dus steeds na de rust van 800 ms)
  await p.evaluate(() => { window.berichten.length = 0; });
  for (let i = 0; i < 5; i++) { await frame().evaluate(() => { window.ScratchJr.changed = true; }); await wacht(900); }
  await wacht(2500);
  const tijden = await p.evaluate(() => window.berichten.filter((m) => m.soort === 'gewijzigd').map((m) => m.tijd));
  const gaten = tijden.slice(1).map((t, i) => t - tijden[i]);
  check("'gewijzigd' hooguit één keer per 2 s", tijden.length >= 2 && tijden.length <= 3 && gaten.every((g) => g >= 1900), `${tijden.length} meldingen, tussenpozen ${gaten.join(', ')} ms`);
  const c3 = await vraag('controleer');
  fs.writeFileSync(SHOTS + naam + '-controleer.json', JSON.stringify(c3.paginas, null, 1));
  await p.screenshot({ path: SHOTS + naam + '-4-eind.png' });
  await p.close();
}

await ronde('desktop', { width: 1366, height: 768 }, false);
await ronde('ipad', { width: 1024, height: 768, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, true);
console.log('\nPaginafouten:', fouten.length ? fouten : 'geen');
console.log(`\n${ok} goed, ${mis} mis; schermafbeeldingen in ${SHOTS}`);
await b.close();
process.exit(mis ? 1 : 0);
