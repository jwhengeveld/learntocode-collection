/*
 * Trinket-editor: Python draaien in Skulpt (1.2.0, ongewijzigd, MIT). Gedeeld door de editor (zichtbaar) en
 * stil.html (nakijken). Zelfde rol als trinket-oss' public/js/skulpt/wrapper.js, maar zonder jQuery, assets,
 * proxy of externe bibliotheken.
 *
 * PythonLoper.draai(o) → Promise<{ok, fout?: {regel, tekst, soort}}>
 *   o.bestanden {naam: inhoud}, o.hoofd ('main.py'), o.schrijf(tekst), o.vraag(prompt) → Promise<string>,
 *   o.tekenDoel (element), o.animeer (bool), o.maxMs (getal of null), o.gestopt() → bool
 */
(function () {
  'use strict';

  /*
   * Uitleg (in de taal van ?taal=, zie talen.js) bij de fouten die kinderen het vaakst zien. Skulpt noemt bijna elke
   * syntaxfout "bad input"; daarom kijkt syntaxUitleg zelf naar de regel (en de regel erboven). Woorden uit de code
   * staan tussen backticks. De regexes lezen de Engelse berichten van Skulpt: die blijven Engels.
   */
  var TT = window.TrinketTaal;
  var T = TT ? TT.T : function (k) { return k; };
  var BEKEND = ['print', 'input', 'int', 'str', 'float', 'range', 'len', 'if', 'elif', 'else', 'for', 'while', 'def', 'return', 'import', 'True', 'False', 'None', 'and', 'or', 'not', 'in'];
  var BLOK = /^\s*(if|elif|else|for|while|def|class|try|except|finally|with)\b/;

  function sluitenOpen(regel) {
    // Telt haakjes en kijkt of een tekst openblijft (strings en # tellen mee zoals in Python).
    var open = 0, q = null;
    for (var i = 0; i < regel.length; i++) {
      var c = regel[i];
      if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
      if (c === '#') break;
      if (c === '"' || c === "'") q = c;
      else if ('([{'.indexOf(c) >= 0) open++;
      else if (')]}'.indexOf(c) >= 0) open--;
    }
    return { haakjes: open, tekst: q };
  }
  function inspring(r) { return /^[ \t]*/.exec(r)[0].replace(/\t/g, '    ').length; }
  function zonderCommentaar(r) { return r.replace(/#.*$/, '').replace(/\s+$/, ''); }

  function syntaxUitleg(bericht, code, nr) {
    var regels = String(code || '').split('\n');
    var r = regels[nr - 1];
    var vorigeNr = nr - 1;
    while (vorigeNr >= 1 && !regels[vorigeNr - 1].trim()) vorigeNr--;
    var vorige = vorigeNr >= 1 ? zonderCommentaar(regels[vorigeNr - 1]) : '';
    if (/unindent does not match/i.test(bericht)) return T('py.unindent');
    if (/'return' outside function/i.test(bericht)) return T('py.returnBuiten');
    if (/EOF in multi-line statement/i.test(bericht)) return T('py.eofHaakje');
    if (r === undefined || !r.trim()) {
      if (/:$/.test(vorige)) return T('py.naDubbelePuntRegel');
      return T('py.eindeOnbegrepen');
    }
    var schoon = zonderCommentaar(r);
    var s = sluitenOpen(r);
    if (s.tekst) return T('py.tekstOpen', { teken: s.tekst });
    if (vorigeNr >= 1 && sluitenOpen(regels[vorigeNr - 1]).haakjes > 0) return T('py.haakjeVorige', { regel: vorigeNr });
    if (s.haakjes > 0) return T('py.haakjeOpen');
    if (s.haakjes < 0) return T('py.haakjeTeVeel');
    if (/^\s*print\s+[^\s(=]/.test(schoon)) return T('py.printHaakjes');
    if (/^\s*elif\s*:/.test(schoon)) return T('py.elifLeeg');
    if (/^\s*(if|elif|while)\b[^=!<>]*[^=!<>]=[^=]/.test(schoon)) return T('py.isIs');
    if (/^\s*else\b.+:$/.test(schoon) && !/^\s*else\s*:$/.test(schoon)) return T('py.elseVoorwaarde');
    if (BLOK.test(schoon) && !/:$/.test(schoon)) return T('py.dubbelePunt');
    if (/:$/.test(vorige) && BLOK.test(vorige) && inspring(r) <= inspring(regels[vorigeNr - 1])) return T('py.inspringen');
    if (vorigeNr >= 1 && inspring(r) > inspring(regels[vorigeNr - 1]) && !/:$/.test(vorige)) return T('py.teVeelIn');
    if (/^\s*(else|elif)\b/.test(schoon)) return T('py.elseOnderIf', { woord: /^\s*(else|elif)/.exec(schoon)[1] });
    if (/^\s*(def|for|while|if)\b/.test(schoon) && /\s(=|==)\s*$/.test(schoon.replace(/:$/, ''))) return T('py.onvolledig');
    if (/[“”‘’]/.test(r)) return T('py.schuin');
    return T('py.regelOnbegrepen');
  }

  function typeUitleg(m) {
    if (/concatenate 'str' and '(int|float)'|for \+: '(int|float)' and 'str'|for \+: 'str' and '(int|float)'/.test(m))
      return T('py.plakken');
    if (/for [-*\/%]: 'str'|for [-*\/%]: '(int|float)' and 'str'/.test(m)) return T('py.rekenen');
    if (/'NoneType'/.test(m)) return T('py.none');
    var n;
    if ((n = /'(\w+)' object is not callable/.exec(m))) return T('py.nietAanroepbaar', soortWaarden(n[1]));
    if ((n = /(\w+)\(\) takes (\d+) positional arguments? but (\d+) (were|was)/.exec(m))) return T('py.aantalArgs', { functie: n[1], verwacht: n[2], gekregen: n[3] });
    if (/missing \d+ required positional argument/.test(m)) return T('py.teWeinigArgs');
    if ((n = /'(\w+)' object is not iterable/.exec(m))) return T('py.nietDoorlopen', soortWaarden(n[1]));
    if (/has no len\(\)/.test(m)) return T('py.len');
    if (/'str' does not support item assignment/.test(m)) return T('py.strToewijzen');
    if (/'tuple' does not support item assignment/.test(m)) return T('py.tuple');
    if (/not supported between instances of/.test(m)) return T('py.vergelijken');
    if (/can't multiply sequence by non-int/.test(m)) return T('py.vermenigvuldigen');
    if (/can only concatenate list/.test(m)) return T('py.lijstPlus');
    if (/indices must be integers/.test(m)) return T('py.index');
    return T('py.typeAnders');
  }
  /* Soort waarde met lidwoord ({soort}) en met hoofdletter ({Soort}), bv. 'een getal' / 'Een getal'. */
  function soortWaarden(t) {
    var bekend = TT && Object.prototype.hasOwnProperty.call(TT.woorden.nl, 'soort.' + t);
    var s = bekend ? T('soort.' + t) : T('soort.anders', { t: t });
    return { soort: s, Soort: s.charAt(0).toUpperCase() + s.slice(1) };
  }

  var UITLEG = {
    NameError: function (m) {
      var n = /name '(.+?)' is not defined/.exec(m);
      if (!n) return T('py.naamOnbekend');
      var naam = n[1];
      var klein = BEKEND.filter(function (b) { return b.toLowerCase() === naam.toLowerCase() && b !== naam; })[0];
      if (klein) return T('py.hoofdletter', { naam: klein });
      return T('py.nietGekend', { naam: naam });
    },
    SyntaxError: function (m, code, regel) { return syntaxUitleg(m, code, regel); },
    IndentationError: function (m, code, regel) {
      if (/expected an indented block/.test(m)) return T('py.inspringen');
      if (/unexpected indent/.test(m)) return T('py.teVeelIn');
      return syntaxUitleg(m, code, regel);
    },
    TabError: function () { return T('py.tab'); },
    TypeError: typeUitleg,
    ValueError: function (m) {
      var n = /invalid literal for int\(\) with base \d+: '(.*)'/.exec(m);
      if (n) return T('py.int', { tekst: n[1] });
      if (/could not convert string to float/.test(m)) return T('py.float');
      if (/math domain error/.test(m)) return T('py.math');
      if (/empty range for randrange/.test(m)) return T('py.randint');
      if (/is not in list/.test(m)) return T('py.nietInLijst');
      return T('py.waardeAnders');
    },
    ZeroDivisionError: function () { return T('py.nul'); },
    IndexError: function (m) {
      if (/string index/.test(m)) return T('py.strIndex');
      if (/pop from empty/.test(m)) return T('py.popLeeg');
      return T('py.lijstIndex');
    },
    KeyError: function (m) { return m ? T('py.sleutelNaam', { sleutel: m }) : T('py.sleutel'); },
    AttributeError: function (m) {
      var n = /'(\w+)' object has no attribute '(\w+)'/.exec(m) || /module '(\w+)' has no attribute '(\w+)'/.exec(m);
      if (n && /Turtle|turtle|Screen/.test(n[1])) return T('py.schildpad', { attr: n[2] });
      if (n) { var w = soortWaarden(n[1]); w.attr = n[2]; return T('py.attr', w); }
      return T('py.attrAnders');
    },
    ImportError: function (m) {
      var n = /named '?([\w.]+)'?/.exec(m);
      return n ? T('py.importNaam', { module: n[1] }) : T('py.import');
    },
    ModuleNotFoundError: function (m) { return UITLEG.ImportError(m); },
    RecursionError: function () { return T('py.recursie'); },
    UnboundLocalError: function (m) {
      var n = /variable '(\w+)'/.exec(m);
      return n ? T('py.unboundNaam', { naam: n[1] }) : T('py.unbound');
    },
    OverflowError: function () { return T('py.overflow'); },
    AssertionError: function () { return T('py.assert'); },
    TimeoutError: function () { return T('py.timeout'); },
    KeyboardInterrupt: function () { return T('melding.gestopt'); },
  };

  function tekstVan(v) {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    if (v.v !== undefined && typeof v.v !== 'object') return String(v.v);
    try { return String(Sk.misceval.objectRepr(v)); } catch { return String(v); }
  }

  function foutInfo(err, hoofd, bestanden) {
    if (err && err.tp$name) {
      var soort = err.tp$name;
      var bericht = err.args && err.args.v && err.args.v.length ? tekstVan(err.args.v[0]) : '';
      var regel = null;
      var tb = err.traceback || [];
      var bestand = hoofd;
      for (var i = 0; i < tb.length; i++) {
        if (!tb[i].filename || tb[i].filename.indexOf(hoofd.replace(/\.py$/, '')) >= 0) { regel = tb[i].lineno; break; }
      }
      if (regel == null && tb.length) {
        regel = tb[0].lineno;
        var f = String(tb[0].filename || '').replace(/^\.\//, '');
        if (bestanden && bestanden[f] !== undefined) bestand = f;
      }
      if (soort === 'TimeoutError' || /run time limit/i.test(bericht)) soort = 'TimeoutError';
      var nl; // uitleg in de gekozen taal
      try { nl = UITLEG[soort] ? UITLEG[soort](bericht, bestanden ? bestanden[bestand] : '', regel) : T('py.misgegaan'); } catch { nl = T('py.misgegaan'); }
      return { soort: soort, regel: regel, tekst: nl + ' (' + soort + (bericht ? ': ' + bericht : '') + ')' };
    }
    return { soort: 'Error', regel: null, tekst: String((err && err.message) || err) };
  }

  function draai(o) {
    var hoofd = o.hoofd || 'main.py';
    var bestanden = o.bestanden || {};
    var code = bestanden[hoofd] || '';
    var maat = o.tekenDoel ? Math.max(200, Math.min(o.tekenDoel.clientWidth || 400, (o.tekenDoel.clientHeight || 416) - 16)) : 400;
    Sk.TurtleGraphics = {
      target: o.tekenDoel || 'turtle',
      width: maat, height: maat,
      worldWidth: 400, worldHeight: 400,
      animate: o.animeer !== false,
      allowUndo: false,
    };
    Sk.configure({
      output: function (t) { o.schrijf(String(t)); },
      read: function (pad) {
        var naam = pad.replace(/^\.\//, '');
        if (Object.prototype.hasOwnProperty.call(bestanden, naam) && /\.py$/.test(naam) && naam !== hoofd) return bestanden[naam];
        if (Sk.builtinFiles && Sk.builtinFiles.files[pad] !== undefined) return Sk.builtinFiles.files[pad];
        throw 'File not found: \'' + pad + '\'';
      },
      inputfun: function (prompt) { return o.vraag(String(prompt == null ? '' : prompt)); },
      inputfunTakesPrompt: true,
      __future__: Sk.python3,
      execLimit: o.maxMs || null,
      yieldLimit: 100,
      killableWhile: true,
      killableFor: true,
    });
    var stopHandler = function () {
      if (o.gestopt && o.gestopt()) throw new Sk.builtin.KeyboardInterrupt('gestopt');
      return null;
    };
    return Sk.misceval
      .asyncToPromise(function () {
        return Sk.importMainWithBody(hoofd.replace(/\.py$/, ''), false, code, true);
      }, { '*': stopHandler })
      .then(
        function () { return { ok: true }; },
        function (err) { return { ok: false, fout: foutInfo(err, hoofd, bestanden) }; },
      );
  }

  /* Heeft de schildpad iets op papier gezet? De bovenste laag is de schildpad zelf, de lagen eronder het papier. */
  function getekend(doel) {
    var lagen = doel ? doel.querySelectorAll('canvas') : [];
    for (var i = 0; i < lagen.length - 1; i++) {
      var c = lagen[i];
      if (!c.width || !c.height) continue;
      var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (var j = 3; j < d.length; j += 4) if (d[j] !== 0) return true;
    }
    return false;
  }

  window.PythonLoper = { draai: draai, getekend: getekend, gebruiktTurtle: function (code) { return /^\s*(import\s+turtle|from\s+turtle\s+import)/m.test(code || ''); } };
})();
