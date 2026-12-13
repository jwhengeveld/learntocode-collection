/*
 * HTML/CSS/JS samenvoegen tot één document. inlineLocalFiles is overgenomen uit trinket-oss
 * (public/js/embed/html.js, CC0 1.0): <link href="x.css"> en <script src="x.js"></script> worden vervangen door de
 * inhoud van die bestanden, in dezelfde volgorde.
 */
(function () {
  'use strict';

  function inlineLocalFiles(html, files) {
    html = html.replace(/<link\s+[^>]*href=["']([^"']+\.css)["'][^>]*>/gi, function (match, href) {
      if (Object.prototype.hasOwnProperty.call(files, href)) return '<style>' + files[href] + '</style>';
      return match;
    });
    html = html.replace(/<script\s+[^>]*src=["']([^"']+\.js)["'][^>]*><\/script>/gi, function (match, src) {
      if (Object.prototype.hasOwnProperty.call(files, src)) return '<script>' + files[src] + '<\/script>';
      return match;
    });
    return html;
  }

  function hoofdpagina(bestanden, voorkeur) {
    if (voorkeur && /\.html?$/i.test(voorkeur) && bestanden[voorkeur] !== undefined) return voorkeur;
    if (bestanden['index.html'] !== undefined) return 'index.html';
    return Object.keys(bestanden).find(function (n) { return /\.html?$/i.test(n); }) || null;
  }

  /* Tagnamen met aantallen, zoals de browser de bron leest (zonder scripts te draaien). */
  function elementen(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var tel = {};
    doc.querySelectorAll('*').forEach(function (el) {
      var t = el.tagName.toLowerCase();
      tel[t] = (tel[t] || 0) + 1;
    });
    return tel;
  }

  /*
   * Zet een voorvertoning in `plek` (vervangt wat er stond). Meldt fouten (opFout) en na het laden de tekst
   * (opKlaar). Geeft het iframe terug.
   */
  function toon(plek, html, opties) {
    opties = opties || {};
    var oud = plek.querySelector('iframe');
    if (oud) { if (oud._weg) oud._weg(); else oud.remove(); }
    var f = document.createElement('iframe');
    f.setAttribute('sandbox', opties.modals ? 'allow-scripts allow-modals' : 'allow-scripts');
    f.setAttribute('title', window.TrinketTaal ? window.TrinketTaal.T('titel.voorvertoning') : 'Voorvertoning');
    f.setAttribute('referrerpolicy', 'no-referrer');
    if (opties.klasse) f.className = opties.klasse;
    var verstuurd = false;
    function luister(e) {
      if (e.source !== f.contentWindow || !e.data || e.data.trinketVoorbeeld !== 1) return;
      if (e.data.soort === 'fout' && opties.opFout) opties.opFout(String(e.data.tekst));
      if (e.data.soort === 'klaar' && opties.opKlaar) opties.opKlaar(e.data);
    }
    window.addEventListener('message', luister);
    f.addEventListener('load', function () {
      if (verstuurd) return;
      verstuurd = true;
      // regelWoord: "(regel 3)" bij een JS-fout, in de taal van de editor (de voorvertoning kent ?taal= niet).
      f.contentWindow.postMessage({ trinketVoorbeeld: 1, regelWoord: window.TrinketTaal ? window.TrinketTaal.T('web.regel') : 'regel', html: html, wacht: opties.wacht || 50, klik: opties.klik || [] }, '*');
    });
    f._weg = function () { window.removeEventListener('message', luister); f.remove(); };
    f.src = 'voorbeeld.html';
    plek.appendChild(f);
    return f;
  }

  window.HtmlLoper = { inlineLocalFiles: inlineLocalFiles, hoofdpagina: hoofdpagina, elementen: elementen, toon: toon };
})();
