/*
 * De bronpagina in de taal van de editor (13-12-2026): `?taal=`, anders de site waar de bezoeker vandaan komt (zoals
 * kind.js), anders Nederlands. Laat het blok in die taal zien en verbergt de andere vier. Los bestand vanwege de CSP.
 */
(function () {
  'use strict';
  var SITE_TAAL = { 'oefenen.app': 'nl', 'learnbits.app': 'en', 'xn--ben-goa.app': 'de', 'ueben.app': 'de', 'entrainer.app': 'fr', 'repasar.app': 'es' };
  var vanHost = function (h) {
    h = String(h || '').toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0].replace(/\.localhost$/, '');
    for (var d in SITE_TAAL) if (h === d || h.slice(-(d.length + 1)) === '.' + d) return SITE_TAAL[d];
    return null;
  };
  var taal = 'nl';
  try {
    var q = new URLSearchParams(location.search), t = q.get('taal');
    if (t && /^(nl|en|de|fr|es)$/.test(t)) taal = t;
    else taal = vanHost(q.get('van')) || vanHost(sessionStorage.getItem('merkbalk-van')) || (document.referrer ? vanHost(new URL(document.referrer).host) : null) || 'nl';
  } catch (e) { /* oud */ }
  document.addEventListener('DOMContentLoaded', function () {
    var blokken = document.querySelectorAll('section.taal');
    if (!document.querySelector('section.taal[lang="' + taal + '"]')) taal = 'nl';
    for (var i = 0; i < blokken.length; i++) {
      var b = blokken[i];
      b.hidden = b.getAttribute('lang') !== taal;
      if (!b.hidden) document.title = b.getAttribute('data-titel');
    }
    document.documentElement.lang = taal;
  });
})();
