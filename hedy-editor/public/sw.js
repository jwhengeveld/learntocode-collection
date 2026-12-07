/*
 * De service worker van de Hedy-editor. Een klas laadt de editor tegelijk over één schoollijn: Pyodide is zo'n
 * 4 MB per kind (gzip). Deze worker bewaart de grote, vaste bestanden één keer, zodat de volgende keer niets meer
 * over de lijn hoeft, ook niet als de wifi even wegvalt.
 *
 * - Pyodide (/pyodide/) en Skulpt (/skulpt/) veranderen alleen met een nieuwe versie: eerst uit de cache.
 *   `npm run bouw` zet de versie van Pyodide in VERSIE; verandert Skulpt, verhoog dan het laatste getal met de hand.
 *   `activate` ruimt de oude cache op.
 * - Onze eigen bestanden (index.html, editor.js, loper.js, vertaler.js, hedy-pakket.zip, ...) veranderen met elke
 *   deploy: eerst het net, de cache als het net er niet is.
 */
/* Alle paden gelden vanaf de map van deze worker (dec 2026: de editor staat onder /hedy/ op programmeren.oefenen.app). */
const BASIS = new URL('./', self.location.href).pathname;
const VERSIE = 'hedy-pyodide-314.0.8-1';
const VAST = [
  BASIS + 'pyodide/pyodide.js',
  BASIS + 'pyodide/pyodide.asm.mjs',
  BASIS + 'pyodide/pyodide.asm.wasm',
  BASIS + 'pyodide/python_stdlib.zip',
  BASIS + 'pyodide/pyodide-lock.json',
  BASIS + 'skulpt/skulpt.min.js',
  BASIS + 'skulpt/skulpt-stdlib.js',
];
const EIGEN = ['', 'index.html', 'editor.css', 'editor.js', 'loper.js', 'brug.js', 'leerbrug.js', 'vertaler.js', 'hedy-pakket.zip', 'stil.html', 'stil.js', 'warm.js'].map((p) => BASIS + p);

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(VERSIE)
      .then((c) => c.addAll([...VAST, ...EIGEN]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== VERSIE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

const isVast = (pad) => pad.startsWith(BASIS + 'pyodide/') || pad.startsWith(BASIS + 'skulpt/');

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (isVast(url.pathname)) {
    e.respondWith(
      caches.open(VERSIE).then((c) =>
        c.match(e.request, { ignoreSearch: true }).then(
          (bewaard) =>
            bewaard ||
            fetch(e.request).then((r) => {
              if (r.ok) c.put(e.request, r.clone());
              return r;
            }),
        ),
      ),
    );
    return;
  }
  if (EIGEN.includes(url.pathname)) {
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          if (r.ok) {
            const kopie = r.clone();
            caches.open(VERSIE).then((c) => c.put(e.request, kopie));
          }
          return r;
        })
        .catch(() => caches.match(e.request, { ignoreSearch: true }).then((b) => b || Response.error())),
    );
  }
});
