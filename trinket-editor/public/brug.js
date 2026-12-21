/*
 * Trinket-editor: de brug tussen de app en de editor (window.TrinketEditor), via Leerbrug v1 (leerbrug.js, spec in
 * universal-bridge/LEERBRUG.md). Alleen berichten van het venster erboven, alleen van een toegestane
 * oorsprong; antwoorden alleen aan die oorsprong (dat regelt leerbrug.js).
 *
 * Leerbrug ({leerbrug: 1, editor: 'trinket', soort, id?}):
 *   hallo                       → {versie, editor, kan}
 *   laad {project}              → project = {editor: 'trinket', formaat: 'bestanden', data: {modus: 'python'|'html', bestanden: {naam: inhoud}}}
 *   project                     → {project: {editor, formaat: 'bestanden', data: {modus, bestanden}}}
 *   controleer {antwoorden?, maxMs?, klik?}
 *                               → Python: {modus, ok, uitvoer, vragen, getekend, fout?: {regel, tekst, soort}}
 *                                 HTML:   {modus, ok, html, tekst, tekstVoor, geklikt, dom, elementen: [{tag}], consolefouten}
 *                                 klik: CSS-selectors die na het laden op volgorde worden aangeklikt.
 *   markeer {regel, bestand?}   → licht een regel op (null = weg); {gelukt}
 *   voeruit / stop              → zoals de knoppen
 * Gebeurtenissen: gewijzigd {project} (800 ms na het laatste typen), uitgevoerd {ok, fout?}.
 *
 * Tijdelijk ook het oude protocol ({trinket: 1, ...}: laad {modus, bestanden}, bestanden, controleer met elementen als
 * {tag: aantal}; gewijzigd {bestanden}).
 */
(function () {
  'use strict';

  var E = window.TrinketEditor;
  var L = window.Leerbrug;
  var T = window.TrinketTaal ? window.TrinketTaal.T : function (k) { return k; };
  if (!E || !L || window.parent === window) return;

  function bestandenUit(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error(T('brug.bestanden'));
    var uit = {};
    var namen = Object.keys(x);
    if (namen.length > 20) throw new Error(T('brug.teVeel'));
    namen.forEach(function (n) {
      if (typeof x[n] !== 'string' || x[n].length > 200000) throw new Error(T('brug.inhoud', { naam: n }));
      uit[n] = x[n];
    });
    return uit;
  }
  function envelop(bestanden) {
    return { editor: 'trinket', formaat: 'bestanden', data: { modus: E.modus(), bestanden: bestanden || E.bestanden() } };
  }
  /* {tag: aantal} → [{tag}, …] (de ene vorm van Leerbrug), hooguit 500. */
  function elementLijst(telling) {
    var uit = [];
    Object.keys(telling || {}).forEach(function (tag) {
      for (var i = 0; i < telling[tag] && uit.length < 500; i++) uit.push({ tag: tag });
    });
    return uit;
  }

  var brug = L.maak({
    editor: 'trinket',
    meldNu: E.meldNu,
    oud: 'trinket',
    kan: ['laad', 'project', 'controleer', 'markeer', 'voeruit', 'stop'],
    bij: {
      laad: function (b, c) {
        if (c.oud) {
          E.laad(b.modus, bestandenUit(b.bestanden));
          return {};
        }
        var p = b.project;
        if (!p || typeof p !== 'object' || (p.editor && p.editor !== 'trinket') || !p.data) throw new Error(T('brug.project'));
        E.laad(p.data.modus, bestandenUit(p.data.bestanden));
        return {};
      },
      bestanden: function () {
        return { modus: E.modus(), bestanden: E.bestanden() };
      },
      project: function () {
        return { project: envelop() };
      },
      controleer: function (b, c) {
        return E.controleer({
          antwoorden: Array.isArray(b.antwoorden) ? b.antwoorden.slice(0, 100).map(String) : undefined,
          maxMs: typeof b.maxMs === 'number' ? b.maxMs : undefined,
          klik: Array.isArray(b.klik) ? b.klik.slice(0, 20).map(String).filter(function (k) { return k.length <= 200; }) : undefined,
        }).then(function (r) {
          if (c.oud) return r;
          r.modus = E.modus();
          if (r.modus === 'html') r.elementen = elementLijst(r.elementen);
          return r;
        });
      },
      markeer: function (b) {
        return { gelukt: E.markeer(typeof b.regel === 'number' ? b.regel : null, typeof b.bestand === 'string' ? b.bestand : undefined) };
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

  E.opGewijzigd(function (bestanden) {
    brug.meld('gewijzigd', { project: envelop(bestanden) }, { bestanden: bestanden });
  });
  E.opUitgevoerd(function (u) {
    var b = { ok: !!u.ok };
    if (u.fout) b.fout = u.fout;
    brug.meld('uitgevoerd', b);
  });
})();
