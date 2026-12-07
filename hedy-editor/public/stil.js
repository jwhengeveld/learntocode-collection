/*
 * Nakijken in stilte: draait de vertaalde code in een eigen Skulpt (dit verborgen iframe), zonder animatie, zonder
 * wachttijd bij `slaap` en zonder geluid. `vraag` krijgt de antwoorden op volgorde (daarna een lege tekst).
 * Wordt aangeroepen door de editor (window.HedyStil.controleer), nooit door de app zelf.
 */
/* global HedyLoper */
(function () {
  'use strict';
  var MAX_REGELS = 500;
  var MAX_VRAGEN = 50;

  function controleer(vertaald, level, antwoorden, maxMs) {
    var tekst = '';
    var vragen = [];
    var i = 0;
    var veld = document.getElementById('tekenveld');
    veld.innerHTML = '';
    return HedyLoper.draai({
      python: vertaald.python,
      turtle: vertaald.turtle,
      pressed: vertaald.pressed,
      music: vertaald.music,
      sleep: vertaald.sleep,
      regels: vertaald.regels,
      level: level,
      stil: true,
      maxMs: maxMs,
      uitvoer: function (s) {
        if (tekst.length < 100000) tekst += s;
      },
      wis: function () {
        tekst = '';
      },
      vraag: function (prompt) {
        if (vragen.length < MAX_VRAGEN) vragen.push(prompt);
        var a = i < antwoorden.length ? antwoorden[i] : '';
        i++;
        return Promise.resolve(a);
      },
      toets: function () {
        return Promise.resolve(null);
      },
      tekenveld: veld,
      breedte: 400,
      hoogte: 300,
    }).then(function (r) {
      var regels = tekst.split('\n');
      if (regels.length && regels[regels.length - 1] === '') regels.pop();
      return {
        ok: r.ok,
        fout: r.fout || (r.gestopt ? { code: 'Gestopt', regel: null, tekst: 'Gestopt.' } : undefined),
        uitvoer: regels.slice(0, MAX_REGELS),
        getekend: !!(vertaald.turtle && r.turtlePad && r.turtlePad.length),
        turtlePad: (r.turtlePad || []).slice(0, 500),
        vragen: vragen,
      };
    });
  }

  window.HedyStil = { controleer: controleer };
})();
