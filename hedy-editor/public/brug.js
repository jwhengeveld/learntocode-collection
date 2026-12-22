/*
 * Hedy-editor: de brug tussen de app en de editor (window.HedyEditor, src/editor.ts), via Leerbrug v1
 * (leerbrug.js, spec in universal-bridge/LEERBRUG.md).
 *
 * Dit bestand valt onder de EUPL-1.2, net als de Hedy-onderdelen waar het mee samen draait (zie bron.html).
 *
 * Leerbrug ({leerbrug: 1, editor: 'hedy', soort, id?}):
 *   hallo                  → {versie, editor: 'hedy', kan, gereed}
 *   laad {project}         → project = {editor: 'hedy', formaat: 'hedy', data: {code, level}}
 *   project                → {project: {editor, formaat: 'hedy', data: {code, level}}}
 *   controleer {antwoorden?, maxMs?}
 *                          → {ok, fout?: {regel, tekst, code}, waarschuwing?, code, blokken (de commando's), uitvoer,
 *                             vragen, getekend, pad?}
 *   markeer {regel}        → licht een regel op (null = weg); {gelukt}
 *   voeruit / stop         → zoals de knoppen
 * Gebeurtenissen: gewijzigd {project} (800 ms stilte), uitgevoerd {ok, fout?}, gereed {ok, tekst?} (Pyodide).
 *
 * Tijdelijk ook het oude protocol ({hedy: 1, ...}: hallo, laad {code, level}, code, controleer, voeruit, stop; en
 * gewijzigd {code}), tot elke app op Leerbrug draait.
 */
(function () {
  'use strict';

  var E = window.HedyEditor;
  var L = window.Leerbrug;
  if (!E || !L || window.parent === window) return; // los geopend: de editor werkt, maar zonder app

  function project() {
    return { editor: 'hedy', formaat: 'hedy', data: { code: E.code(), level: E.level() } };
  }
  function foutVan(f) {
    return f ? { regel: f.regel == null ? null : f.regel, tekst: String(f.tekst || ''), code: f.code } : undefined;
  }

  var gereedOk = null;
  var brug = L.maak({
    editor: 'hedy',
    meldNu: E.meldNu,
    oud: 'hedy',
    kan: ['laad', 'project', 'controleer', 'markeer', 'voeruit', 'stop'],
    hallo: function (oud) {
      return oud ? {} : { gereed: gereedOk };
    },
    opEerste: function () {
      if (gereedOk !== null) brug.meld('gereed', { ok: gereedOk });
    },
    bij: {
      laad: function (b, c) {
        var code = b.code;
        var level = b.level;
        if (!c.oud && b.project) {
          var p = b.project;
          if (!p || typeof p !== 'object' || (p.editor && p.editor !== 'hedy')) throw new Error('project hoort niet bij hedy');
          code = p.data && p.data.code;
          level = typeof b.level === 'number' ? b.level : p.data && p.data.level;
        }
        if (typeof code !== 'string') throw new Error('code moet een tekst zijn');
        E.zetCode(code, level);
        return {};
      },
      code: function () {
        return { code: E.code(), level: E.level() };
      },
      project: function () {
        return { project: project() };
      },
      controleer: function (b, c) {
        return E.controleer({
          antwoorden: L.tekstLijst(b.antwoorden),
          maxMs: typeof b.maxMs === 'number' ? b.maxMs : undefined,
          code: c.oud && typeof b.code === 'string' ? b.code : undefined,
          level: c.oud && typeof b.level === 'number' ? b.level : undefined,
        }).then(function (r) {
          if (c.oud) return r;
          var u = { ok: !!r.ok, code: E.code(), blokken: r.commands || [], uitvoer: r.uitvoer || [], vragen: r.vragen || [], getekend: !!r.getekend };
          if (r.fout) u.fout = foutVan(r.fout);
          if (r.waarschuwing) u.waarschuwing = foutVan(r.waarschuwing);
          if (r.turtlePad) u.pad = r.turtlePad;
          return u;
        });
      },
      markeer: function (b) {
        return { gelukt: E.markeer(typeof b.regel === 'number' ? b.regel : null) };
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

  E.opGewijzigd(function (code) {
    brug.meld('gewijzigd', { project: project() }, { code: code });
  });
  E.opUitgevoerd(function (u) {
    var b = { ok: !!u.ok };
    if (u.fout) b.fout = u.fout;
    brug.meld('uitgevoerd', b);
  });
  E.gereed.then(function (ok) {
    gereedOk = !!ok;
    var b = { ok: gereedOk };
    if (!ok) b.tekst = E.laadfout();
    brug.meld('gereed', b);
  });
})();
