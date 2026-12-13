/*
 * De vertaler: een Web Worker die Hedy-code naar Python vertaalt met de echte Hedy-transpiler (Python, EUPL-1.2),
 * die hier in Pyodide draait. Alles komt van dit eigen adres: /pyodide/ (Pyodide zelf en de regex-wheel) en
 * /hedy-pakket.zip (hedy, lark, ruamel.yaml en hedy_brug). Niets gaat naar de servers van Hedy of naar een CDN.
 *
 * Berichten: {soort: 'vertaal', id, code, level, taal?} -> {soort: 'vertaald', id, uitkomst: {...}} (zie hedy_brug)
 * Zodra Pyodide klaar is: {soort: 'klaar'}; lukt het laden niet: {soort: 'mislukt', tekst}.
 */
/* global importScripts, loadPyodide */
importScripts('pyodide/pyodide.js'); // naast deze worker, ook onder /hedy/

var py = null;
/* De taal uit het adres van de worker (vertaler.js?taal=..), voor de paar meldingen van de worker zelf. */
var TAAL = (function () {
  var t = new URL(self.location.href).searchParams.get('taal');
  return /^(nl|en|de|fr|es)$/.test(t || '') ? t : 'nl';
})();
var MELDING = {
  lezen: { nl: 'Er ging iets mis bij het lezen van je code.', en: 'Something went wrong while reading your code.', de: 'Beim Lesen deines Codes ist etwas schiefgegangen.', fr: 'Quelque chose s’est mal passé en lisant ton code.', es: 'Algo ha salido mal al leer tu código.' },
  start: { nl: 'De editor kon niet opstarten. Laad de pagina opnieuw.', en: 'The editor could not start. Reload the page.', de: 'Der Editor konnte nicht starten. Lade die Seite neu.', fr: 'L’éditeur n’a pas pu démarrer. Recharge la page.', es: 'El editor no ha podido arrancar. Vuelve a cargar la página.' },
};
var klaar = (async function () {
  var t0 = Date.now();
  var basis = new URL('pyodide/', self.location.href).href; // Pyodide wil een volledig adres
  py = await loadPyodide({ indexURL: basis, lockFileURL: basis + 'pyodide-lock.json', packageBaseUrl: basis });
  var meldingen = [];
  await py.loadPackage(['regex'], {
    messageCallback: function () {},
    errorCallback: function (m) {
      meldingen.push(m);
    },
  });
  if (meldingen.length) throw new Error('regex: ' + meldingen.join(' / '));
  var antw = await fetch(new URL('hedy-pakket.zip', self.location.href));
  if (!antw.ok) throw new Error('hedy-pakket.zip: ' + antw.status);
  py.unpackArchive(await antw.arrayBuffer(), 'zip', { extractDir: '/home/pyodide/lib' });
  py.runPython('import sys\nsys.path.insert(0, "/home/pyodide/lib")\nimport hedy_brug');
  /* Eén keer warmdraaien: de eerste vertaling bouwt de parser van een level (een paar tienden van een seconde). */
  py.globals.get('hedy_brug').vertaal('print hallo', 1);
  return Date.now() - t0;
})();

klaar.then(
  function (ms) {
    self.postMessage({ soort: 'klaar', ms: ms });
  },
  function (err) {
    self.postMessage({ soort: 'mislukt', tekst: String((err && err.message) || err) });
  },
);

self.addEventListener('message', function (e) {
  var b = e.data || {};
  if (b.soort !== 'vertaal') return;
  klaar.then(
    function () {
      var uitkomst;
      try {
        var brug = py.globals.get('hedy_brug');
        uitkomst = JSON.parse(brug.vertaal(String(b.code || ''), Number(b.level) || 1, b.taal || TAAL));
        brug.destroy();
      } catch (err) {
        uitkomst = { ok: false, fout: { code: 'Intern', regel: null, tekst: MELDING.lezen[TAAL], detail: String(err).slice(0, 300) }, commands: [] };
      }
      self.postMessage({ soort: 'vertaald', id: b.id, uitkomst: uitkomst });
    },
    function (err) {
      self.postMessage({ soort: 'vertaald', id: b.id, uitkomst: { ok: false, fout: { code: 'Laden', regel: null, tekst: MELDING.start[TAAL], detail: String(err) }, commands: [] } });
    },
  );
});
