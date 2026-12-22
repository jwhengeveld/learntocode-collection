// Taalronde over alle editors (13-12-2026): opent elke editor met ?taal=en|de|fr|es (MakeCode: ?lang=) in een iframe
// op een andere oorsprong, zoals de app, en kijkt naar de zichtbare tekst (ook in geneste iframes en in title- en
// aria-label-, placeholder- en tooltip-attributen, ingevulde standaardnamen, opties, CSS-tekst en de documenttitel). Meldt per editor en taal: Nederlandse woorden die nog zichtbaar zijn, en of de verwachte
// blok- of commandowoorden van die taal er staan.
// Een editor met `zonderTaal` krijgt van de app geen taal mee: die wordt ook geopend vanaf elke site van de app (als
// learnbits.app.localhost, zonder herkomst, zoals de app doet) en moet na `hallo` in de taal van die site staan.
//
// Gebruik: eerst de site bouwen (sh scripts/<editor>.sh), dan node scripts/talen-check.mjs [editor ...]
// Start zelf scripts/serve.mjs op 8610 als die niet draait. Chrome for Testing uit ~/.cache/qa-chrome.
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const hier = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(hier, '..', 'hedy-editor', 'package.json'));
const puppeteer = require('puppeteer-core');
const CHROME = process.env.CHROME || path.join(process.env.HOME, '.cache/qa-chrome/Chrome.app/Contents/MacOS/Google Chrome for Testing');
const SITE = 'http://localhost:8610';
/* De sites van de app met hun taal. */
const SITES = { 'oefenen.app': 'nl', 'learnbits.app': 'en', 'xn--ben-goa.app': 'de', 'ueben.app': 'de', 'entrainer.app': 'fr', 'repasar.app': 'es' };
const TALEN = (process.env.TALEN || 'en,de,fr,es').split(',');

/*
 * Per editor: het adres, hoe lang wachten, en per taal woorden die er moeten staan (blokken, categorieën, commando's).
 * Een woord met een | is "een van deze".
 */
const EDITORS = {
  scratch: {
    pad: (t) => `/scratch/?taal=${t}`,
    wacht: 12000,
    // Zonder geladen project staat het speelveld geselecteerd: geen bewegingsblokken, en de categorienamen toont
    // scratch-gui dan (ook in nl) in het Engels. Dus: blokken die ook bij het speelveld staan.
    moet: { en: ['repeat', 'wait'], de: ['wiederhole', 'warte'], fr: ['répéter', 'attendre'], es: ['repetir', 'esperar'] },
  },
  scratchjr: {
    pad: (t) => `/scratchjr/?taal=${t}&los=1`,
    wacht: 8000,
    moet: { en: ['Meerkat'], de: ['Erdmännchen'], fr: ['Suricate'], es: ['Suricata'] },
  },
  hedy: {
    pad: (t) => `/hedy/?taal=${t}&level=2`,
    wacht: 9000,
    moet: { en: ['Run'], de: ['Ausführen'], fr: ['Exécuter'], es: ['Ejecutar'] },
  },
  edublocks: {
    pad: (t) => `/edublocks/?taal=${t}`,
    wacht: 6000,
    moet: { en: ['Statements|Variables'], de: ['Variablen'], fr: ['Variables'], es: ['Variables'] },
  },
  trinket: {
    pad: (t) => `/trinket/?taal=${t}`,
    wacht: 5000,
    moet: { en: ['Run'], de: ['Starten'], fr: ['Lancer'], es: ['Ejecutar'] },
  },
  stroom: {
    pad: (t) => `/stroom/?taal=${t}`,
    wacht: 5000,
    moet: {},
  },
  makecode: {
    pad: (t) => `/makecode/?lang=${t}`,
    wacht: 25000,
    moet: { en: ['Basic', 'Input'], de: ['Grundlagen', 'Eingabe'], fr: ['Base', 'Entrée'], es: ['Básico', 'Entrada'] },
  },
  ontwerp: {
    pad: (t) => `/ontwerp/?taal=${t}`,
    wacht: 12000,
    moet: {},
  },
  slicer: {
    pad: (t) => `/slicer/?taal=${t}`,
    wacht: 4000,
    moet: { en: ['Prepare for printing', 'Print plate'], de: ['Druckfertig machen', 'Druckplatte'], fr: ["Préparer l'impression", 'Plateau'], es: ['Preparar impresión', 'Placa'] },
    zonderTaal: '/slicer/', // de app geeft hem geen taal mee: hij kiest de taal van de site
  },
};

/*
 * Woorden die alleen Nederlands zijn (niet ook Engels, Duits, Frans of Spaans). Bewust zonder je, als, de, en, is,
 * van, die, was, man, dan, regel, bestand, laden, hallo, anders, hier, bord, begin, mag, wit: die bestaan in een van de
 * andere talen ook.
 */
const NL = [
  'het', 'een', 'niet', 'jouw', 'uitvoer', 'voer', 'bewaar', 'bewaren', 'kies', 'klik', 'maak', 'nieuwe', 'programma',
  'wereld', 'opdrachten', 'herhaal', 'herhalen', 'verander', 'wacht', 'zeg', 'sluiten', 'licenties', 'vormen',
  'blokken', 'geluid', 'achtergrond', 'figuur', 'schildpad', 'vooruit', 'draai', 'tekenen', 'gelukt', 'lukte', 'opnieuw', 'alleen', 'werkt', 'ontwerp', 'vastzetten', 'samenvoegen', 'breedte', 'hoogte', 'lengte', 'schakelaar', 'lampje', 'batterij',
  'onderdelen', 'stroom', 'variabelen', 'rekenen', 'herhaling', 'invoer', 'tekst', 'kleur', 'groen', 'rood', 'geel',
  'zwart', 'blauw', 'pagina', 'kop', 'alinea', 'voorbeeld', 'gestopt', 'leeg', 'kies',
  'komt', 'doet', 'mijn', 'naamloos', 'hulp', 'bewaard', 'opgeslagen', 'zet', 'nieuw',
  'toets', 'antwoord', 'vraag', 'typ', 'jij', 'wij', 'jullie', 'zijn', 'wordt', 'heeft', 'hebt', 'kun', 'kunt', 'moet',
];
const NL_RE = new RegExp(`(^|[^\\p{L}])(${[...new Set(NL)].join('|')})(?=[^\\p{L}]|$)`, 'giu');

async function bereikbaar(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}
let server = null;
if (!(await bereikbaar(SITE + '/index.html'))) {
  server = spawn(process.execPath, [path.join(hier, 'serve.mjs')], { stdio: 'ignore', env: { ...process.env, PORT: '8610' } });
  for (let i = 0; i < 50 && !(await bereikbaar(SITE + '/index.html')); i++) await new Promise((r) => setTimeout(r, 100));
}
const gast = http.createServer((req, res) => {
  const q = new URL(req.url, 'http://x').searchParams;
  const src = q.get('src') || '';
  const hallo = q.get('hallo') ? `<script>ed.onload = () => ed.contentWindow.postMessage({ leerbrug: 1, soort: 'hallo', id: 'h1' }, '*'); addEventListener('message', (e) => { if (e.data.id === 'h1') window.antwoord = e.data; });</script>` : '';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!DOCTYPE html><html><body style="margin:0"><iframe id="ed" src="${SITE}${src.replace(/"/g, '')}" allow="usb; autoplay"${hallo ? ' referrerpolicy="no-referrer"' : ''} style="width:1280px;height:800px;border:0"></iframe>${hallo}</body></html>`);
});
await new Promise((r) => gast.listen(8699, r));

/**
 * Alle tekst van een frame die een kind kan zien of horen: innerText; title, aria-label, aria-description, alt,
 * placeholder en tooltip-attributen (ook van elementen die nu verborgen zijn, want een tooltip is pas bij hover
 * zichtbaar); de ingevulde waarde van zichtbare tekstvelden (standaardnamen als "Mijn ontwerp"); de opties van
 * keuzelijsten; de titel van het document; tekst uit CSS (::before/::after met content, de lege-staat-zinnen);
 * SVG-tekst en <title> in SVG. Elke regel krijgt een voorvoegsel met de herkomst, zodat de melding zegt waar hij staat.
 */
async function tekstVan(frame) {
  try {
    return await frame.evaluate(() => {
      const delen = [document.body ? document.body.innerText : '', 'titel: ' + document.title];
      const ATTR = ['title', 'aria-label', 'aria-description', 'aria-placeholder', 'alt', 'placeholder', 'data-tip', 'data-tooltip', 'data-title', 'data-label', 'data-hier', 'data-placeholder', 'label'];
      const zichtbaar = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      for (const el of document.querySelectorAll('*')) {
        for (const a of ATTR) {
          const w = el.getAttribute && el.getAttribute(a);
          if (w && w.trim() && !/^[\d\s.,:;+\-*/=%()<>#]*$/.test(w)) delen.push(`${a}: ${w}`);
        }
        if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.value && zichtbaar(el) && !['checkbox', 'radio', 'range', 'color', 'hidden', 'file'].includes(el.type)) delen.push('waarde: ' + el.value);
        if (el.tagName === 'OPTION' && el.textContent.trim()) delen.push('optie: ' + el.textContent.trim());
        for (const ps of ['::before', '::after']) {
          const c = getComputedStyle(el, ps).content;
          if (c && c !== 'none' && c !== 'normal' && c.length > 3 && /^["']/.test(c) && zichtbaar(el)) delen.push('css: ' + c.slice(1, -1));
        }
      }
      // SVG-tekst (Blockly, Scratch-blokken) en <title> in SVG
      for (const t of document.querySelectorAll('svg text')) if (t.getBoundingClientRect().width) delen.push(t.textContent);
      for (const t of document.querySelectorAll('svg title')) delen.push('svg-titel: ' + t.textContent);
      return delen.join('\n');
    });
  } catch {
    return '';
  }
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run', '--autoplay-policy=no-user-gesture-required'] });
const kies = process.argv.slice(2);
let mis = 0;
const restanten = {};
try {
  for (const [naam, e] of Object.entries(EDITORS)) {
    if (kies.length && !kies.includes(naam)) continue;
    for (const taal of TALEN) {
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800 });
      await page.goto(`http://localhost:8699/?src=${encodeURIComponent(e.pad(taal))}`, { waitUntil: 'load' });
      await new Promise((r) => setTimeout(r, e.wacht));
      const frames = page.frames().filter((f) => f !== page.mainFrame());
      const tekst = (await Promise.all(frames.map(tekstVan))).join('\n');
      const lang = await frames[0]?.evaluate(() => document.documentElement.lang).catch(() => '?');
      const nl = [...new Set([...tekst.matchAll(NL_RE)].map((m) => m[2].toLowerCase()))];
      const ontbreekt = (e.moet[taal] || []).filter((w) => !w.split('|').some((x) => tekst.includes(x)));
      const regelsMetNl = [...new Set(tekst.split('\n').filter((r) => NL_RE.test(r) && (NL_RE.lastIndex = 0, true)).map((r) => r.trim().slice(0, 80)))].slice(0, 6);
      NL_RE.lastIndex = 0;
      const goed = !nl.length && !ontbreekt.length && tekst.trim().length > 0;
      if (!goed) mis++;
      if (nl.length) restanten[`${naam} ${taal}`] = regelsMetNl;
      console.log(`${goed ? 'GOED' : 'FOUT'}  ${naam.padEnd(9)} ${taal}  lang=${lang}  ${tekst.length} tekens` + (nl.length ? `  NL: ${nl.join(', ')}` : '') + (ontbreekt.length ? `  ontbreekt: ${ontbreekt.join(', ')}` : ''));
      if (process.env.TOON) console.log(tekst.replace(/\s+/g, ' ').slice(0, Number(process.env.TOON) || 600));
      await page.close();
    }
    if (!e.zonderTaal) continue;
    for (const [site, taal] of Object.entries(SITES)) {
      const page = await browser.newPage();
      await page.goto(`http://${site}.localhost:8699/?hallo=1&src=${encodeURIComponent(e.zonderTaal)}`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.antwoord, { timeout: 15000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 500));
      const lang = await page.frames()[1]?.evaluate(() => document.documentElement.lang).catch(() => '?');
      const tekst = await tekstVan(page.frames()[1]);
      const ontbreekt = (e.moet[taal] || []).filter((w) => !tekst.includes(w));
      const goed = lang === taal && !ontbreekt.length;
      if (!goed) mis++;
      console.log(`${goed ? 'GOED' : 'FOUT'}  ${naam.padEnd(9)} vanaf ${site} zonder taal: lang=${lang}, moet ${taal}${ontbreekt.length ? '  ontbreekt: ' + ontbreekt.join(', ') : ''}`);
      await page.close();
    }
  }
} finally {
  await browser.close();
  gast.close();
  if (server) server.kill();
}
if (Object.keys(restanten).length) {
  console.log('\nRegels met Nederlandse woorden:');
  for (const [k, v] of Object.entries(restanten)) console.log(`  ${k}:\n    ` + v.join('\n    '));
}
console.log(mis ? `\n${mis} mislukt` : '\nAlles goed');
process.exit(mis ? 1 : 0);
