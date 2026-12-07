/*
 * Nakijken van Python zonder het scherm van het kind te veranderen: eigen Skulpt in een verborgen iframe.
 * De editor (zelfde oorsprong) roept window.nakijken(bestanden, hoofd, antwoorden, maxMs) aan.
 */
(function () {
  'use strict';
  window.nakijken = function (bestanden, hoofd, antwoorden, maxMs) {
    var uitvoer = '';
    var vragen = [];
    var rest = (antwoorden || []).slice();
    var doel = document.getElementById('doel');
    doel.innerHTML = '';
    return window.PythonLoper.draai({
      bestanden: bestanden,
      hoofd: hoofd,
      tekenDoel: doel,
      animeer: false,
      maxMs: maxMs,
      schrijf: function (t) { uitvoer += t; },
      vraag: function (p) {
        // Alleen print-uitvoer telt; de vraag zelf staat in `vragen`.
        vragen.push(p);
        return Promise.resolve(rest.length ? rest.shift() : '');
      },
    }).then(function (r) {
      var regels = uitvoer.replace(/\n$/, '').split('\n');
      if (uitvoer === '') regels = [];
      var res = { ok: r.ok, uitvoer: regels, vragen: vragen, getekend: window.PythonLoper.getekend(doel) };
      if (r.fout) res.fout = r.fout;
      return res;
    });
  };
})();
