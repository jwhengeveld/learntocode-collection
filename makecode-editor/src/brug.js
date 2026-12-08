/*
 * MakeCode-editor: de brug tussen de app en de editor (window.MakeCode, wrapper.js), via Leerbrug v1 (leerbrug.js,
 * spec in universal-bridge/LEERBRUG.md). MIT.
 *
 * Leerbrug ({leerbrug: 1, editor: 'makecode', soort, id?}):
 *   hallo                     → {versie, editor: 'makecode', kan, gereed}
 *   laad {project, beperk?}   → project = {editor: 'makecode', formaat: 'makecode', data: {naam?, bestanden: {'main.blocks', 'main.ts', 'pxt.json', …}}}
 *   project                   → {project}
 *   beperk {blokken?, categorieen?}  → blok-id's (bv. 'device_button_event') of namespaces ('basic', 'input', 'led', …); null = alles
 *   voeruit / stop            → de simulator
 *   controleer                → {code (main.ts), blokken (bloktypes in main.blocks, op volgorde), bestanden}
 *   flash {vraag?}            → {gelukt} of {gelukt: false, reden: 'koppelen' | 'geen-webusb' | 'fout', naam, hex}
 *                               Zonder klik in de editor mag de browser niet om een micro:bit vragen: is er nog geen
 *                               gekozen, dan toont de editor zelf een knop "Kies je micro:bit" en geeft de hex terug.
 * Gebeurtenissen: gewijzigd {project} (800 ms stilte), gereed {ok} (de editor is geladen).
 */
(function () {
  'use strict';

  var M = window.MakeCode;
  var L = window.Leerbrug;
  if (!M || !L || window.parent === window) return; // los geopend: de editor werkt, maar zonder app

  var isGereed = false;

  function blokkenIn(xml) {
    var uit = [];
    var re = /<block\b[^>]*\btype="([^"]+)"/g;
    var m;
    while ((m = re.exec(xml || ''))) uit.push(m[1]);
    return uit;
  }

  var brug = L.maak({
    editor: 'makecode',
    kan: ['laad', 'project', 'beperk', 'voeruit', 'stop', 'controleer', 'flash'],
    hallo: function () {
      return { gereed: isGereed };
    },
    opEerste: function () {
      if (isGereed) brug.meld('gereed', { ok: true });
    },
    bij: {
      laad: function (b) {
        return M.laad(b.project, b.beperk);
      },
      project: function () {
        return { project: M.project() };
      },
      beperk: function (b) {
        return M.beperk({ blokken: b.blokken || null, categorieen: b.categorieen || null });
      },
      voeruit: function () {
        return M.gereed.then(M.voeruit).then(function () { return { ok: true }; });
      },
      stop: function () {
        return M.gereed.then(M.stop).then(function () { return {}; });
      },
      controleer: function () {
        var p = M.project();
        var b = p.data.bestanden;
        return { code: b['main.ts'] || '', blokken: blokkenIn(b['main.blocks']), bestanden: b };
      },
      flash: function (b) {
        return M.gereed.then(function () { return M.zetOpMicrobit({ vraag: !!b.vraag }); });
      },
    },
  });

  M.opGewijzigd(function (project) {
    brug.meld('gewijzigd', { project: project });
  });
  M.opGereed(function () {
    isGereed = true;
    brug.meld('gereed', { ok: true });
  });
})();
