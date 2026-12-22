/*
 * EduBlocks-editor: de brug tussen de app en de editor (window.EduEditor, src/editor.ts), via Leerbrug v1
 * (leerbrug.js, spec in universal-bridge/LEERBRUG.md).
 *
 * Dit bestand valt onder de AGPL-3.0, net als de EduBlocks-blokken waar het mee samen draait (zie bron.html).
 *
 * Leerbrug ({leerbrug: 1, editor: 'edublocks', soort, id?}):
 *   hallo                       → {versie, editor, kan, modus, taal, categorieen: [{id, naam}]}
 *                                 (id = Engelse EduBlocks-naam, taalloos; naam in de taal uit ?taal=)
 *   laad {project, beperk?}     → project = {editor: 'edublocks', formaat: 'blockly-xml', data: {modus: 'python' | 'html', xml}};
 *                                 beperk = {categorieen: [...]}: alleen deze categorieën in de werkbalk (Engelse id's,
 *                                 of namen); {categorieen}
 *   project                     → {project: {editor, formaat: 'blockly-xml', data: {modus, xml}}, code}
 *   beperk {categorieen}        → zet de werkbalk (leeg of weg = alle); {categorieen}
 *   controleer {antwoorden?, maxMs?}
 *                               → Python: {modus, code, blokken, uitvoer, vragen, ok, fout?: {regel, tekst, soort}}
 *                                 HTML:   {modus, code, blokken, uitvoer, html, titel, elementen: [{tag, tekst, attr}]}
 *   markeer {blok}              → het eerste blok van dit type (of id) licht op; {gelukt}
 *   markeer {palet, hier?}      → "laat zien waar": de categorie met dit bloktype gaat open en het blok in het palet
 *                                 gloeit met het label `hier`; {gelukt, categorie}
 *   voeruit / stop              → zoals de knoppen
 * Foutmeldingen bij een opdracht staan in de taal van de editor (src/talen/, vak ui).
 * Gebeurtenissen: gewijzigd {project, code} (800 ms na de laatste wijziging, niet na laad), uitgevoerd {ok, fout?}.
 *
 * Tijdelijk ook het oude protocol ({edublocks: 1, ...}: laad {modus, project: xml, categorieen}, project → {modus,
 * project: xml, code}; gewijzigd {modus, project, code}).
 */
(function () {
  'use strict';

  var E = window.EduEditor;
  var L = window.Leerbrug;
  if (!E || !L || window.parent === window) return; // los geopend: de editor werkt, maar zonder app

  function envelop(p) {
    return { editor: 'edublocks', formaat: 'blockly-xml', data: { modus: p.modus, xml: p.project } };
  }
  function lijst(c) {
    if (c != null && !Array.isArray(c)) throw new Error(E.tekst('brugLijst'));
    return L.tekstLijst(c);
  }

  var brug = L.maak({
    editor: 'edublocks',
    meldNu: E.meldNu,
    oud: 'edublocks',
    kan: ['laad', 'project', 'beperk', 'controleer', 'markeer', 'voeruit', 'stop'],
    hallo: function () {
      return { modus: E.modus(), taal: E.taal(), categorieen: E.categorieen() };
    },
    bij: {
      laad: function (b, c) {
        var modus = b.modus;
        var xml = b.project;
        var cats = b.categorieen;
        if (!c.oud) {
          var p = b.project || {};
          if (typeof p !== 'object' || (p.editor && p.editor !== 'edublocks')) throw new Error(E.tekst('brugProject'));
          modus = p.data && p.data.modus;
          xml = p.data && p.data.xml;
          cats = b.beperk && b.beperk.categorieen;
        }
        if (xml != null && typeof xml !== 'string') throw new Error(E.tekst('brugXml'));
        if (modus != null && modus !== 'python' && modus !== 'html') throw new Error(E.tekst('brugModus'));
        E.laad(modus, xml || '', lijst(cats));
        return { categorieen: E.categorieen() };
      },
      project: function (b, c) {
        var p = E.project();
        if (c.oud) return { modus: p.modus, project: p.project, code: p.code };
        return { project: envelop(p), code: p.code };
      },
      beperk: function (b) {
        var p = E.project();
        E.laad(p.modus, p.project, lijst(b.categorieen));
        return { categorieen: E.categorieen() };
      },
      controleer: function (b) {
        return E.controleer({
          antwoorden: L.tekstLijst(b.antwoorden),
          maxMs: typeof b.maxMs === 'number' ? b.maxMs : undefined,
        });
      },
      markeer: function (b) {
        if (typeof b.palet === 'string') return wijsInPalet(b.palet, b.hier);
        return { gelukt: E.markeer(typeof b.blok === 'string' ? b.blok : null) };
      },
      voeruit: function () {
        return E.voerUit().then(function (u) {
          var a = { ok: !!u.ok };
          if (u.fout) a.fout = u.fout;
          return a;
        });
      },
      stop: function () {
        E.stop();
        return {};
      },
    },
  });

  /*
   * "Laat zien waar": de categorie met dit bloktype openen en het blok in het palet laten gloeien. pxt-blockly zet het
   * bloktype als klasse op het blok in de flyout; we openen de categorieën één voor één (een klik op de rij) tot het
   * blok erin staat.
   */
  function wijsInPalet(type, hier) {
    var op = String(type).replace(/[^\w-]/g, '');
    var rijen = Array.prototype.slice.call(document.querySelectorAll('.blocklyTreeRow'));
    var vast = window.Blockly && window.Blockly.getMainWorkspace && window.Blockly.getMainWorkspace();
    if (!vast) return { gelukt: false };
    if (!op || !rijen.length) return { gelukt: false };
    var zoek = function () {
      var el = document.querySelector('.blocklyFlyout g.blocklyDraggable.' + op);
      if (!el) {
        /* Zonder klasse: via Blockly, de flyout van de werkbalk. */
        try {
          var ws = window.Blockly.getMainWorkspace();
          var tb = ws.getToolbox && ws.getToolbox();
          var fl0 = (tb && (tb.getFlyout ? tb.getFlyout() : tb.flyout_)) || (ws.getFlyout && ws.getFlyout());
          var fws = fl0 && (fl0.getWorkspace ? fl0.getWorkspace() : fl0.workspace_);
          var b = fws && fws.getTopBlocks(false).filter(function (x) { return x.type === type; })[0];
          el = b && b.getSvgRoot ? b.getSvgRoot() : null;
        } catch (e) {
          el = null;
        }
      }
      if (!el) return null;
      var fl = el.closest('.blocklyFlyout');
      var r = el.getBoundingClientRect();
      var f = fl && fl.getBoundingClientRect();
      return f && r.width && r.top >= f.top - 4 && r.bottom <= f.bottom + 4 && f.width > 0 ? el : null;
    };
    var kies = function (rij) {
      ['pointerdown', 'pointerup'].forEach(function (t) { rij.dispatchEvent(new PointerEvent(t, { bubbles: true, isPrimary: true })); });
      rij.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      rij.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      rij.click();
    };
    return new Promise(function (goed) {
      var i = 0;
      (function volgende() {
        if (i >= rijen.length) return goed({ gelukt: false });
        var rij = rijen[i++];
        kies(rij);
        setTimeout(function () {
          var el = zoek();
          if (!el) return volgende();
          var naam = ((rij.querySelector('.blocklyTreeLabel') || rij).textContent || '').trim();
          goed({ gelukt: L.wijs(el, hier), categorie: naam || null });
        }, 220);
      })();
    });
  }

  E.opGewijzigd(function (p) {
    brug.meld('gewijzigd', { project: envelop(p), code: p.code }, { modus: p.modus, project: p.project, code: p.code });
  });
  E.opUitgevoerd(function (u) {
    var b = { ok: !!u.ok };
    if (u.fout) b.fout = u.fout;
    brug.meld('uitgevoerd', b);
  });
})();
