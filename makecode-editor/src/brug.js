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
 *   markeer {palet, hier?, categorie?}
 *                             → "laat zien waar": de categorie (naam zoals in de werkbalk, van de app) gaat open en het
 *                               blok (blok-id, `basic_show_icon`) gloeit in de flyout met het label `hier`; {gelukt, categorie}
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

  /*
   * "Laat zien waar": de editor van MakeCode staat in een eigen iframe (app/index.html, zelfde oorsprong). Daar de
   * categorie openen met een klik op de rij in de werkbalk, en het blok in de flyout laten gloeien (Blockly van pxt).
   * De gloed staat in dit venster, op de plek van het blok (de iframe zit erboven).
   */
  function wijsInPalet(id, hier, categorie) {
    var ifr = document.querySelector('iframe');
    var fw = ifr && ifr.contentWindow;
    var fd = ifr && ifr.contentDocument;
    if (!fw || !fd) return { gelukt: false };
    var naam = typeof categorie === 'string' ? categorie.trim() : '';
    var rij = naam && Array.prototype.slice.call(fd.querySelectorAll('.blocklyTreeRow')).filter(function (r) { return (r.textContent || '').replace(/[^\p{L}\p{N} ]/gu, '').trim() === naam; })[0];
    if (rij) rij.click();
    var type = String(id).split('.')[0];
    return new Promise(function (goed) {
      setTimeout(function () {
        /* Het blok in de flyout: het bloktype staat in zijn klassen (pxt-blockly); anders via Blockly, als dat er is. */
        var el = fd.querySelector('.blocklyFlyout g.blocklyDraggable.' + type.replace(/[^\w-]/g, ''));
        if (!el) try {
          var ws = fw.Blockly && fw.Blockly.getMainWorkspace && fw.Blockly.getMainWorkspace();
          var fl = ws && (ws.getFlyout ? ws.getFlyout() : null) || (ws && ws.getToolbox && ws.getToolbox() && ws.getToolbox().flyout_);
          var fws = fl && (fl.getWorkspace ? fl.getWorkspace() : fl.workspace_);
          var blok = fws && fws.getTopBlocks(false).filter(function (x) { return x.type === type; })[0];
          el = blok && blok.getSvgRoot ? blok.getSvgRoot() : null;
        } catch (e) {
          el = null;
        }
        var gelukt = false;
        if (el) {
          /* De plek in dit venster, steeds opnieuw berekend (de gloed schuift mee als de flyout scrolt). */
          var doel = el;
          var plek = function () {
            var r = doel.getBoundingClientRect();
            var f = ifr.getBoundingClientRect();
            return { left: r.left + f.left, top: r.top + f.top, right: r.right + f.left, width: r.width, height: r.height };
          };
          gelukt = L.wijs({ getBoundingClientRect: plek }, hier);
        }
        goed({ gelukt: gelukt, categorie: rij ? naam : null });
      }, 600);
    });
  }

  var brug = L.maak({
    editor: 'makecode',
    meldNu: M.meldNu,
    kan: ['laad', 'project', 'beperk', 'voeruit', 'stop', 'controleer', 'flash', 'markeer'],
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
      markeer: function (b) {
        return typeof b.palet === 'string' ? M.gereed.then(function () { return wijsInPalet(b.palet, b.hier, b.categorie); }) : { gelukt: false };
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
