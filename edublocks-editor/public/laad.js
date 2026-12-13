/*
 * EduBlocks-editor: kiest de taal uit `?taal=` (nl, en, de, fr of es; anders nl), zet <html lang> en laadt daarna op
 * volgorde de Blockly-teksten (en.js als basis, de gekozen taal erover), editor.js, leerbrug.js en brug.js. Zo zijn de
 * berichten er voordat editor.js Blockly gebruikt. Scripts die zo worden toegevoegd met async = false draaien in de
 * volgorde waarin ze erbij komen. Een los bestand omdat de CSP geen inline scripts toestaat.
 * Zolang niet alles vertaald is verbergt de klasse `vertaalt` de Nederlandse knoppen (editor.css; editor.ts haalt hem weg).
 */
(function () {
  'use strict';
  var TALEN = ['nl', 'en', 'de', 'fr', 'es'];
  var t = (new URLSearchParams(location.search).get('taal') || '').trim().toLowerCase();
  if (TALEN.indexOf(t) < 0) t = 'nl';
  var html = document.documentElement;
  html.lang = t;
  if (t !== 'nl') html.classList.add('vertaalt');
  var lijst = ['./blockly/msg/en.js'];
  if (t !== 'en') lijst.push('./blockly/msg/' + t + '.js');
  lijst.push('./editor.js', './leerbrug.js', './brug.js');
  lijst.forEach(function (src) {
    var s = document.createElement('script');
    s.src = src;
    s.async = false;
    if (src === './editor.js') s.onerror = function () { html.classList.remove('vertaalt'); };
    document.head.appendChild(s);
  });
})();
