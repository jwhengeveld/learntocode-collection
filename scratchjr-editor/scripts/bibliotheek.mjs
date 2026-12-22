// De eigen bibliotheek van de ScratchJr-editor (dec 2026). `bouw.sh` haalt de hele bibliotheek van ScratchJr Desktop
// Reborn eruit (figuren, achtergronden, voorbeeldprojecten: besluit eigenaar), dus vullen we hem met wat van ons is:
//   - figuren: de wezentjes van de app (`figuren/wezens/{md5}.png`, lijst in
//     `figuren/wezens.json`; eigen beeldmateriaal van oefenen.app, zie figuren/LEESMIJ.md). ScratchJr kent alleen SVG, dus
//     elk plaatje gaat als <image> (base64) in een SVG; dat is hetzelfde wat ScratchJr met een camerafoto doet.
//     Per dier vier houdingen; "staan" is de gewone figuur, de rest staat in een eigen rij.
//   - achtergronden: tien eigen, rustige tekeningen (480×360, alleen vlakken), hieronder in ACHTERGRONDEN.
// Schrijft public/svglibrary/, public/pnglibrary/ (miniaturen, met sips), public/media.json, de namen in
// public/localizations/*.json en het standaardfiguur in public/settings.json. Draait vanzelf aan het eind van
// `npm run bouw`; los: `npm run bibliotheek`.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const P = path.join(hier, '..', 'public');
const FIGUREN = path.join(hier, '..', 'figuren');

// Leerbrug v1 (het gedeelde brugprotocol, universal-bridge/leerbrug.js) naast brug.js.
fs.copyFileSync(path.join(hier, '..', '..', 'universal-bridge', 'leerbrug.js'), path.join(P, 'leerbrug.js'));
const WEZENS = JSON.parse(fs.readFileSync(path.join(FIGUREN, 'wezens.json'), 'utf8'));
const WEZEN_MAP = path.join(FIGUREN, 'wezens');

/** Hoe hoog een figuur in de SVG is. ScratchJr zet een nieuwe figuur op halve maat: 85 van de 360 px op het speelveld. */
const FIGUUR_HOOG = 170;
/** De talen van de app. De figuur- en achtergrondnamen staan in elke taal; een andere taal van ScratchJr krijgt Engels. */
const TALEN = ['nl', 'en', 'de', 'fr', 'es'];
/** Naam per wezen: [nl, en, de, fr, es]. */
const NAMEN = {
  stokstaartje: ['Stokstaartje', 'Meerkat', 'Erdmännchen', 'Suricate', 'Suricata'],
  poes: ['Poes', 'Cat', 'Katze', 'Chat', 'Gato'],
  specht: ['Specht', 'Woodpecker', 'Specht', 'Pic', 'Pájaro carpintero'],
  hond: ['Hond', 'Dog', 'Hund', 'Chien', 'Perro'],
  vos: ['Vos', 'Fox', 'Fuchs', 'Renard', 'Zorro'],
  wolf: ['Wolf', 'Wolf', 'Wolf', 'Loup', 'Lobo'],
  draak: ['Draak', 'Dragon', 'Drache', 'Dragon', 'Dragón'],
  zebra: ['Zebra', 'Zebra', 'Zebra', 'Zèbre', 'Cebra'],
};
/**
 * De houdingen in de bibliotheek: [houding in wezens.json, achtervoegsel per taal (nl, en, de, fr, es)]. "staan" is de
 * gewone figuur. Een werkwoord, zodat het in elke taal past bij elk dier (geen geslacht).
 */
const HOUDINGEN = [
  ['staan', ['', '', '', '', '']],
  ['blij', [' blij', ' happy', ' lacht', ' sourit', ' sonríe']],
  ['juich', [' juicht', ' cheers', ' jubelt', ' applaudit', ' celebra']],
  ['slaap', [' slaapt', ' sleeps', ' schläft', ' dort', ' duerme']],
];
/** De achtergronden in het Duits, Frans en Spaans (nl en en staan bij ACHTERGRONDEN). */
const ACHTERGROND_NAMEN = {
  weide: ['Wiese', 'Prairie', 'Pradera'],
  bos: ['Wald', 'Forêt', 'Bosque'],
  strand: ['Strand', 'Plage', 'Playa'],
  stad: ['Stadt', 'Ville', 'Ciudad'],
  klas: ['Klassenzimmer', 'Salle de classe', 'Aula'],
  ruimte: ['Weltall', 'Espace', 'Espacio'],
  onderwater: ['Unter Wasser', 'Sous l’eau', 'Bajo el mar'],
  boerderij: ['Bauernhof', 'Ferme', 'Granja'],
  sneeuw: ['Schnee', 'Neige', 'Nieve'],
  nacht: ['Nacht', 'Nuit', 'Noche'],
};

/* ---------- Tien achtergronden, eigen ontwerp: alleen rect, circle, ellipse, polygon en path, zonder verloop ---------- */
const boom = (x, y, s = 1, blad = '#5fae5a', stam = '#8a5a3b') =>
  `<rect x="${x - 7 * s}" y="${y - 40 * s}" width="${14 * s}" height="${44 * s}" rx="${4 * s}" fill="${stam}"/>` +
  `<circle cx="${x}" cy="${y - 62 * s}" r="${34 * s}" fill="${blad}"/><circle cx="${x - 24 * s}" cy="${y - 44 * s}" r="${22 * s}" fill="${blad}"/><circle cx="${x + 24 * s}" cy="${y - 44 * s}" r="${22 * s}" fill="${blad}"/>`;
const den = (x, y, s = 1, blad = '#3f8f5a', sneeuw = '') =>
  `<rect x="${x - 5 * s}" y="${y - 18 * s}" width="${10 * s}" height="${20 * s}" fill="#7a5236"/>` +
  `<polygon points="${x},${y - 110 * s} ${x - 36 * s},${y - 16 * s} ${x + 36 * s},${y - 16 * s}" fill="${blad}"/>` +
  (sneeuw ? `<polygon points="${x},${y - 110 * s} ${x - 14 * s},${y - 74 * s} ${x + 14 * s},${y - 74 * s}" fill="${sneeuw}"/>` : '');
const wolk = (x, y, s = 1, kleur = '#ffffff') =>
  `<ellipse cx="${x}" cy="${y}" rx="${34 * s}" ry="${14 * s}" fill="${kleur}"/><circle cx="${x - 10 * s}" cy="${y - 10 * s}" r="${14 * s}" fill="${kleur}"/><circle cx="${x + 12 * s}" cy="${y - 8 * s}" r="${11 * s}" fill="${kleur}"/>`;
const ster = (x, y, r = 2.2, kleur = '#fff6c9') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${kleur}"/>`;
const huis = (x, y, b, h, muur, dak, raam = '#cfe4f2') =>
  `<rect x="${x}" y="${y - h}" width="${b}" height="${h}" fill="${muur}"/><polygon points="${x - 6},${y - h} ${x + b / 2},${y - h - b * 0.45} ${x + b + 6},${y - h}" fill="${dak}"/>` +
  `<rect x="${x + b * 0.18}" y="${y - h * 0.72}" width="${b * 0.24}" height="${b * 0.24}" rx="2" fill="${raam}"/><rect x="${x + b * 0.58}" y="${y - h * 0.72}" width="${b * 0.24}" height="${b * 0.24}" rx="2" fill="${raam}"/>` +
  `<rect x="${x + b * 0.38}" y="${y - h * 0.38}" width="${b * 0.24}" height="${h * 0.38}" rx="2" fill="#6b4a33"/>`;

const ACHTERGRONDEN = [
  ['weide', 'Weide', 'Meadow',
    `<rect width="480" height="360" fill="#d6ecf7"/><circle cx="70" cy="62" r="30" fill="#ffe7a3"/>${wolk(210, 70)}${wolk(330, 46, 0.8)}` +
    `<path d="M0 214 Q120 168 250 200 T480 186 V360 H0Z" fill="#b7dea0"/><rect y="250" width="480" height="110" fill="#9fd08a"/>` +
    `${boom(400, 262, 1.15)}<circle cx="120" cy="300" r="5" fill="#ffffff"/><circle cx="160" cy="318" r="5" fill="#f7c6d4"/><circle cx="250" cy="296" r="5" fill="#ffffff"/><circle cx="300" cy="326" r="5" fill="#ffe08a"/>`],
  ['bos', 'Bos', 'Forest',
    `<rect width="480" height="360" fill="#e1efe0"/><rect y="250" width="480" height="110" fill="#8cbf73"/>` +
    `${den(40, 254, 1.3, '#4f9a68')}${boom(130, 258, 0.9, '#6cb36a')}${den(220, 252, 1.1, '#3f8f5a')}${boom(320, 256, 1.05, '#5fae5a')}${den(420, 254, 1.4, '#4f9a68')}` +
    `<ellipse cx="260" cy="318" rx="70" ry="10" fill="#7cae63"/><circle cx="90" cy="320" r="9" fill="#d9644f"/><rect x="88" y="320" width="4" height="10" fill="#f4efe6"/>`],
  ['strand', 'Strand', 'Beach',
    `<rect width="480" height="360" fill="#d3ecf8"/><circle cx="400" cy="64" r="32" fill="#ffe08a"/>${wolk(140, 60, 0.9)}` +
    `<rect y="170" width="480" height="90" fill="#7cc3e0"/><path d="M0 200 Q40 192 80 200 T160 200 T240 200 T320 200 T400 200 T480 200" fill="none" stroke="#a9d9ec" stroke-width="4"/>` +
    `<path d="M0 250 Q240 226 480 250 V360 H0Z" fill="#f2dca6"/><rect x="96" y="214" width="5" height="96" fill="#7a5236"/><path d="M50 222 Q98 176 146 222Z" fill="#f08a6c"/><path d="M82 222 Q98 190 114 222Z" fill="#fff4e6"/>` +
    `<circle cx="330" cy="318" r="12" fill="#f6b8c8"/><ellipse cx="390" cy="300" rx="14" ry="6" fill="#e9c98c"/>`],
  ['stad', 'Stad', 'Town',
    `<rect width="480" height="360" fill="#dcebf6"/>${wolk(380, 54, 0.9)}` +
    `${huis(20, 270, 90, 120, '#f1c27d', '#c9604c')}${huis(130, 270, 70, 150, '#b9d3e8', '#5d7fa3')}${huis(220, 270, 100, 110, '#f4e3c3', '#8f6b8c')}${huis(340, 270, 110, 140, '#cfe3c4', '#5f8f5a')}` +
    `<rect y="270" width="480" height="20" fill="#c8ccd2"/><rect y="290" width="480" height="70" fill="#8a929c"/>` +
    `<rect x="20" y="322" width="44" height="6" rx="3" fill="#f4f4f4"/><rect x="120" y="322" width="44" height="6" rx="3" fill="#f4f4f4"/><rect x="220" y="322" width="44" height="6" rx="3" fill="#f4f4f4"/><rect x="320" y="322" width="44" height="6" rx="3" fill="#f4f4f4"/><rect x="420" y="322" width="44" height="6" rx="3" fill="#f4f4f4"/>`],
  ['klas', 'Klaslokaal', 'Classroom',
    `<rect width="480" height="360" fill="#f3ead8"/><rect y="262" width="480" height="98" fill="#d9b98c"/><rect y="258" width="480" height="6" fill="#c49c6a"/>` +
    `<rect x="120" y="48" width="240" height="130" rx="6" fill="#7a5236"/><rect x="128" y="56" width="224" height="114" rx="3" fill="#3c6656"/>` +
    `<path d="M150 90 h40 M150 110 h70 M150 130 h30" stroke="#f4f4f4" stroke-width="4" stroke-linecap="round"/><circle cx="300" cy="110" r="22" fill="none" stroke="#f4f4f4" stroke-width="4"/>` +
    `<rect x="24" y="60" width="70" height="90" rx="4" fill="#cfe4f2"/><path d="M59 60 V150 M24 105 H94" stroke="#ffffff" stroke-width="5"/>` +
    `<circle cx="420" cy="80" r="26" fill="#ffffff" stroke="#5b6b82" stroke-width="4"/><path d="M420 80 V62 M420 80 H434" stroke="#5b6b82" stroke-width="3" stroke-linecap="round"/>` +
    `<rect x="380" y="200" width="70" height="10" fill="#b07c4f"/><rect x="386" y="210" width="6" height="52" fill="#8a5a3b"/><rect x="438" y="210" width="6" height="52" fill="#8a5a3b"/>`],
  ['ruimte', 'Ruimte', 'Space',
    `<rect width="480" height="360" fill="#1f2547"/>` +
    [[30, 40], [90, 120], [150, 30], [210, 90], [270, 20], [330, 70], [450, 40], [40, 200], [120, 260], [200, 180], [300, 250], [430, 170], [380, 120], [60, 320]].map(([x, y]) => ster(x, y)).join('') +
    `<circle cx="370" cy="270" r="54" fill="#8e7cc3"/><ellipse cx="370" cy="270" rx="90" ry="16" fill="none" stroke="#c7b8f0" stroke-width="6"/><circle cx="350" cy="250" r="10" fill="#a493d6"/>` +
    `<circle cx="100" cy="90" r="26" fill="#e6e1d3"/><circle cx="92" cy="84" r="6" fill="#cfc8b6"/><circle cx="108" cy="100" r="4" fill="#cfc8b6"/>`],
  ['onderwater', 'Onder water', 'Under the sea',
    `<rect width="480" height="360" fill="#5fb3d6"/><rect width="480" height="120" fill="#7cc6e2"/><path d="M0 300 Q120 280 240 300 T480 296 V360 H0Z" fill="#ead39c"/>` +
    `<path d="M70 300 q-14 -30 0 -60 q14 -30 0 -60" fill="none" stroke="#3f9a6a" stroke-width="9" stroke-linecap="round"/><path d="M100 300 q12 -24 0 -48 q-12 -24 0 -48" fill="none" stroke="#56b27c" stroke-width="8" stroke-linecap="round"/>` +
    `<path d="M410 300 q-12 -26 0 -52 q12 -26 0 -52" fill="none" stroke="#3f9a6a" stroke-width="9" stroke-linecap="round"/>` +
    `<circle cx="230" cy="120" r="7" fill="none" stroke="#d9f1fa" stroke-width="3"/><circle cx="244" cy="90" r="5" fill="none" stroke="#d9f1fa" stroke-width="3"/><circle cx="236" cy="62" r="4" fill="none" stroke="#d9f1fa" stroke-width="3"/>` +
    `<ellipse cx="300" cy="318" rx="22" ry="8" fill="#f08a6c"/><circle cx="180" cy="320" r="7" fill="#f6b8c8"/>`],
  ['boerderij', 'Boerderij', 'Farm',
    `<rect width="480" height="360" fill="#dcedf7"/>${wolk(90, 58)}<circle cx="410" cy="58" r="28" fill="#ffe7a3"/>` +
    `<path d="M0 210 Q160 180 320 206 T480 200 V360 H0Z" fill="#c4dfa0"/><rect y="250" width="480" height="110" fill="#a9d08a"/>` +
    `<rect x="250" y="130" width="150" height="120" fill="#c95b4b"/><polygon points="240,132 325,78 410,132" fill="#8e3d33"/><rect x="300" y="180" width="50" height="70" fill="#f4efe6"/><path d="M300 180 L350 250 M350 180 L300 250" stroke="#c95b4b" stroke-width="5"/>` +
    `<rect x="20" y="256" width="200" height="6" fill="#f4efe6"/><rect x="20" y="276" width="200" height="6" fill="#f4efe6"/>` +
    [30, 70, 110, 150, 190, 210].map((x) => `<rect x="${x}" y="246" width="8" height="44" fill="#f4efe6"/>`).join('')],
  ['sneeuw', 'Sneeuw', 'Snow',
    `<rect width="480" height="360" fill="#e3edf5"/><path d="M0 220 Q140 186 280 214 T480 204 V360 H0Z" fill="#f7fafc"/><rect y="270" width="480" height="90" fill="#ffffff"/>` +
    `${den(60, 262, 1.2, '#4f8a72', '#ffffff')}${den(140, 250, 0.9, '#5d9a80', '#ffffff')}${den(430, 266, 1.3, '#4f8a72', '#ffffff')}` +
    `<circle cx="320" cy="296" r="30" fill="#ffffff" stroke="#d3dde6" stroke-width="3"/><circle cx="320" cy="248" r="21" fill="#ffffff" stroke="#d3dde6" stroke-width="3"/><circle cx="313" cy="243" r="3" fill="#33415c"/><circle cx="327" cy="243" r="3" fill="#33415c"/><polygon points="320,250 338,254 320,256" fill="#f08a3c"/>` +
    [[40, 40], [120, 90], [200, 30], [260, 120], [340, 60], [420, 110], [460, 30], [180, 170]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#ffffff"/>`).join('')],
  ['nacht', 'Nacht', 'Night',
    `<rect width="480" height="360" fill="#25305a"/><circle cx="380" cy="70" r="30" fill="#f4ecc9"/><circle cx="394" cy="62" r="26" fill="#25305a"/>` +
    [[40, 40], [110, 80], [180, 30], [250, 70], [300, 30], [450, 140], [60, 140], [220, 130]].map(([x, y]) => ster(x, y)).join('') +
    `<path d="M0 230 Q130 196 260 224 T480 214 V360 H0Z" fill="#2f4a5e"/><rect y="280" width="480" height="80" fill="#2a4152"/>` +
    `${huis(70, 290, 100, 90, '#556780', '#3b4760', '#ffd98a')}${den(300, 286, 1, '#28413f')}${den(420, 290, 1.2, '#28413f')}`],
];

/* ---------- Schrijven ---------- */
for (const d of ['svglibrary', 'pnglibrary']) {
  fs.rmSync(path.join(P, d), { recursive: true, force: true });
  fs.mkdirSync(path.join(P, d), { recursive: true });
}
/** Miniatuur binnen 180×140 (zoals ScratchJr zelf ze maakt), met sips (Mac) of ImageMagick. */
function miniatuur(bron, naam, b, h) {
  const z = Math.round(Math.max(b, h) * Math.min(180 / b, 140 / h));
  const uit = path.join(P, 'pnglibrary', naam + '.png');
  try {
    execFileSync('sips', ['-s', 'format', 'png', '-Z', String(z), bron, '--out', uit], { stdio: 'ignore' });
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    execFileSync('convert', [bron, '-resize', `${z}x${z}`, uit], { stdio: 'ignore' }); // geen Mac: ImageMagick, met rsvg-convert (librsvg2-bin) voor de svg's
  }
}

const sprites = [];
const namen = Object.fromEntries(TALEN.map((t) => [t, {}]));
for (const [soort, perTaal] of Object.entries(NAMEN)) {
  const nl = perTaal[0];
  for (const [houding, extra] of HOUDINGEN) {
    const nlExtra = extra[0];
    const u = WEZENS[soort].find((x) => x.naam === houding);
    if (!u) throw new Error(`geen houding ${houding} voor ${soort}`);
    const png = path.join(WEZEN_MAP, u.md5 + '.png');
    const s = FIGUUR_HOOG / u.h;
    const b = Math.round(u.b * s), h = FIGUUR_HOOG;
    const naam = houding === 'staan' ? `wezen-${soort}` : `wezen-${soort}-${houding}`;
    const b64 = fs.readFileSync(png).toString('base64');
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="${b}px" height="${h}px" viewBox="0 0 ${b} ${h}">` +
      `<image x="0" y="0" width="${b}" height="${h}" xlink:href="data:image/png;base64,${b64}"/></svg>`;
    fs.writeFileSync(path.join(P, 'svglibrary', naam + '.svg'), svg);
    miniatuur(png, naam, u.b, u.h);
    const rij = HOUDINGEN.findIndex((x) => x[0] === houding) + 1;
    sprites.push({ md5: naam + '.svg', width: b, height: h, ext: 'svg', name: nl + nlExtra, order: `characters,0${rij} ${houding}`, tags: ['characters', 'wezens'] });
    TALEN.forEach((t, i) => (namen[t]['CHARACTER_' + naam + '.svg'] = perTaal[i] + extra[i]));
  }
}

const backgrounds = [];
for (const [id, nl, en, inhoud] of ACHTERGRONDEN) {
  const naam = `achtergrond-${id}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="480px" height="360px" viewBox="0 0 480 360">${inhoud}</svg>`;
  const bestand = path.join(P, 'svglibrary', naam + '.svg');
  fs.writeFileSync(bestand, svg);
  miniatuur(bestand, naam, 480, 360);
  backgrounds.push({ md5: naam + '.svg', width: 480, height: 360, ext: 'svg', name: nl, order: 'backgrounds,01 eigen', tags: ['backgrounds', 'nature'] });
  if (!ACHTERGROND_NAMEN[id]) throw new Error(`geen vertaling voor achtergrond ${id}`);
  [nl, en, ...ACHTERGROND_NAMEN[id]].forEach((n, i) => (namen[TALEN[i]]['BACKGROUND_' + naam + '.svg'] = n));
}

/* Op volgorde van de rijen (eerst alle dieren staand, dan blij, …): de bibliotheek zet een streep waar de rij wisselt. */
sprites.sort((a, b) => a.order.localeCompare(b.order));
/* Tags: 'animals' zodat ze ook onder Dieren staan, als iemand de categorieën toch ziet. */
for (const s of sprites) s.tags = ['characters', 'animals', 'wezens'];
fs.writeFileSync(path.join(P, 'media.json'), JSON.stringify({ assetLibraryVersion: 1, path: './svglibrary/', samples: [], backgrounds, sprites, sounds: ['pop.mp3'] }, null, 1) + '\n');

/* De namen in elke taal (ScratchJr zoekt CHARACTER_<bestand> en BACKGROUND_<bestand>): nl, en, de, fr, es; andere talen Engels. */
for (const f of fs.readdirSync(path.join(P, 'localizations'))) {
  const bestand = path.join(P, 'localizations', f);
  const loc = JSON.parse(fs.readFileSync(bestand, 'utf8'));
  for (const k of Object.keys(loc)) if (/^(CHARACTER|BACKGROUND)_/.test(k)) delete loc[k];
  Object.assign(loc, namen[f.replace(/\.json$/, '')] || namen.en);
  fs.writeFileSync(bestand, JSON.stringify(loc, null, 4));
}

/* Een nieuw project en een nieuwe figuur beginnen met het stokstaartje. */
const instellingen = path.join(P, 'settings.json');
const set = JSON.parse(fs.readFileSync(instellingen, 'utf8'));
set.defaultSprite = 'wezen-stokstaartje.svg';
fs.writeFileSync(instellingen, JSON.stringify(set, null, 4));

console.log(`Bibliotheek: ${sprites.length} figuren, ${backgrounds.length} achtergronden`);
