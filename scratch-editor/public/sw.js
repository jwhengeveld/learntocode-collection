/*
 * De service worker van Blokkenlab (dec 2026, docs/digitaal-plan.md §4.5). Een klas laadt de editor tegelijk over
 * één schoollijn: zo'n 5 MB per kind. Deze worker bewaart de grote, vaste bestanden van scratch-gui één keer, zodat
 * de volgende keer niets meer over de lijn hoeft, ook niet als de wifi even wegvalt.
 *
 * - De bestanden van scratch-gui (de bundel, de worker, chunks/ en static/) veranderen alleen met een nieuwe versie:
 *   eerst uit de cache. Bij een nieuwe versie in scripts/kopieer.sh gaat VERSIE hier mee omhoog; dan ruimt
 *   `activate` de oude cache op.
 * - Onze eigen bestanden (index.html, brug.js, brug.css) veranderen met elke deploy: eerst het net, de cache als het
 *   net er niet is.
 */
/*
 * Sinds dec 2026 staat de editor onder /scratch/ (programmeren.oefenen.app/scratch/). Onze bestanden en de bundel
 * staan naast deze worker (BASIS). scratch-gui zelf laadt zijn chunks, static en de extension-worker vanaf de wortel
 * (`/chunks/…`; ongewijzigd uit npm): vercel.json schrijft die om naar /scratch/…, en deze worker bewaart ze ook.
 */
const BASIS = new URL('./', self.location.href).pathname;
const VERSIE = 'scratch-gui-15.4.0-1';
const VAST = [BASIS + 'scratch-gui-standalone.js', '/extension-worker.js'];
const EIGEN = ['', 'index.html', 'leerbrug.js', 'brug.js', 'brug.css'].map((p) => BASIS + p);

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

const isVast = (pad) => VAST.includes(pad) || pad.startsWith('/chunks/') || pad.startsWith('/static/') || pad.startsWith(BASIS + 'chunks/') || pad.startsWith(BASIS + 'static/');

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
