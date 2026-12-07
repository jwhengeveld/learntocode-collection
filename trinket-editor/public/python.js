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
   * Nederlandse uitleg bij de fouten die kinderen het vaakst zien. Skulpt noemt bijna elke syntaxfout "bad input";
   * daarom kijkt syntaxUitleg zelf naar de regel (en de regel erboven). Woorden uit de code staan tussen backticks.
   */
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
    if (/unindent does not match/i.test(bericht)) return 'Deze regel springt niet even ver in als de regels erboven. Zet hem precies onder het blok waar hij bij hoort.';
    if (/'return' outside function/i.test(bericht)) return '`return` kan alleen binnen een functie (onder `def`).';
    if (/EOF in multi-line statement/i.test(bericht)) return 'Er staat een haakje open dat nergens sluit. Tel de haakjes ( en ).';
    if (r === undefined || !r.trim()) {
      if (/:$/.test(vorige)) return 'Na een regel met een dubbele punt hoort nog een regel die inspringt (4 spaties).';
      return 'Python begrijpt het einde van je programma niet. Staan alle haakjes en aanhalingstekens dicht?';
    }
    var schoon = zonderCommentaar(r);
    var s = sluitenOpen(r);
    if (s.tekst) return 'Een tekst begint met ' + s.tekst + ' maar sluit niet. Zet aan het eind hetzelfde aanhalingsteken.';
    if (vorigeNr >= 1 && sluitenOpen(regels[vorigeNr - 1]).haakjes > 0) return 'Op regel ' + vorigeNr + ' staat een haakje open dat niet sluit.';
    if (s.haakjes > 0) return 'Er staat een haakje open dat niet sluit. Tel de haakjes ( en ).';
    if (s.haakjes < 0) return 'Er staat een haakje te veel dicht.';
    if (/^\s*print\s+[^\s(=]/.test(schoon)) return 'In Python 3 gaat alles wat je print tussen haakjes: `print(...)`.';
    if (/^\s*elif\s*:/.test(schoon)) return 'Na `elif` hoort een voorwaarde. Wil je "anders", gebruik dan `else:`.';
    if (/^\s*(if|elif|while)\b[^=!<>]*[^=!<>]=[^=]/.test(schoon)) return 'Om te vergelijken gebruik je `==` (twee is-tekens). Eén `=` stopt een waarde in een variabele.';
    if (/^\s*else\b.+:$/.test(schoon) && !/^\s*else\s*:$/.test(schoon)) return 'Na `else` komt geen voorwaarde, alleen een dubbele punt: `else:`.';
    if (BLOK.test(schoon) && !/:$/.test(schoon)) return 'Aan het eind van deze regel hoort een dubbele punt `:`.';
    if (/:$/.test(vorige) && BLOK.test(vorige) && inspring(r) <= inspring(regels[vorigeNr - 1])) return 'Na een regel met een dubbele punt moet de volgende regel inspringen (4 spaties).';
    if (vorigeNr >= 1 && inspring(r) > inspring(regels[vorigeNr - 1]) && !/:$/.test(vorige)) return 'Deze regel springt in, maar daar is geen reden voor. Haal de spaties vooraan weg.';
    if (/^\s*(else|elif)\b/.test(schoon)) return '`' + /^\s*(else|elif)/.exec(schoon)[1] + '` hoort direct onder een `if`, even ver ingesprongen.';
    if (/^\s*(def|for|while|if)\b/.test(schoon) && /\s(=|==)\s*$/.test(schoon.replace(/:$/, ''))) return 'Deze regel is niet compleet.';
    if (/[“”‘’]/.test(r)) return 'Er staan schuine aanhalingstekens in deze regel. Gebruik gewone: \' of ".';
    return 'Python begrijpt deze regel niet. Kijk naar haakjes, aanhalingstekens, de dubbele punt en het inspringen.';
  }

  function typeUitleg(m) {
    if (/concatenate 'str' and '(int|float)'|for \+: '(int|float)' and 'str'|for \+: 'str' and '(int|float)'/.test(m))
      return 'Je plakt tekst en een getal aan elkaar. Maak van het getal tekst met `str()`, of gebruik een f-string. Komt het getal uit `input()`? Dat is tekst: maak er een getal van met `int()`.';
    if (/for [-*\/%]: 'str'|for [-*\/%]: '(int|float)' and 'str'/.test(m)) return 'Rekenen kan alleen met getallen. Komt de waarde uit `input()`? Maak er eerst een getal van met `int()`.';
    if (/'NoneType'/.test(m)) return 'Hier staat `None`: niets. Geeft je functie wel iets terug met `return`?';
    var n;
    if ((n = /'(\w+)' object is not callable/.exec(m))) return 'Dit is een ' + soortNl(n[1]) + ', geen functie, maar je zet er haakjes achter. Heeft een variabele dezelfde naam als een functie?';
    if ((n = /(\w+)\(\) takes (\d+) positional arguments? but (\d+) (were|was)/.exec(m))) return '`' + n[1] + '` verwacht ' + n[2] + ' waarde(n) tussen de haakjes, maar krijgt er ' + n[3] + '.';
    if (/missing \d+ required positional argument/.test(m)) return 'De functie krijgt minder waarden tussen de haakjes dan hij nodig heeft.';
    if ((n = /'(\w+)' object is not iterable/.exec(m))) return 'Door een ' + soortNl(n[1]) + ' kun je niet heen lopen. Wil je een aantal keer herhalen? Gebruik `range(...)`.';
    if (/has no len\(\)/.test(m)) return '`len()` werkt op tekst en lijsten, niet op een getal.';
    if (/'str' does not support item assignment/.test(m)) return 'Je kunt één letter van een tekst niet veranderen. Maak een nieuwe tekst.';
    if (/'tuple' does not support item assignment/.test(m)) return 'Een tuple (met ronde haakjes) kun je niet veranderen. Gebruik een lijst met [ ].';
    if (/not supported between instances of/.test(m)) return 'Je vergelijkt tekst met een getal. Maak ze eerst hetzelfde, bijvoorbeeld met `int()`.';
    if (/can't multiply sequence by non-int/.test(m)) return 'Tekst of een lijst kun je alleen keer een heel getal doen.';
    if (/can only concatenate list/.test(m)) return 'Bij een lijst kun je alleen een lijst optellen. Eén ding erbij? Gebruik `.append(...)`.';
    if (/indices must be integers/.test(m)) return 'De plek in een lijst of tekst moet een heel getal zijn. Komt hij uit `input()`? Gebruik `int()`.';
    return 'Deze bewerking past niet bij dit soort waarde (tekst, getal of lijst).';
  }
  function soortNl(t) {
    return { int: 'getal', float: 'kommagetal', str: 'tekst', list: 'lijst', dict: 'woordenboek', NoneType: 'niets (None)', bool: 'waar/niet waar' }[t] || t;
  }

  var UITLEG = {
    NameError: function (m) {
      var n = /name '(.+?)' is not defined/.exec(m);
      if (!n) return 'Python kent deze naam niet.';
      var naam = n[1];
      var klein = BEKEND.filter(function (b) { return b.toLowerCase() === naam.toLowerCase() && b !== naam; })[0];
      if (klein) return 'Python let op hoofdletters: schrijf `' + klein + '`.';
      return '`' + naam + '` kent Python (nog) niet. Is het goed gespeld? Is het een variabele, geef hem dan eerst een waarde. Bedoel je tekst, zet er dan aanhalingstekens omheen.';
    },
    SyntaxError: function (m, code, regel) { return syntaxUitleg(m, code, regel); },
    IndentationError: function (m, code, regel) {
      if (/expected an indented block/.test(m)) return 'Na een regel met een dubbele punt moet de volgende regel inspringen (4 spaties).';
      if (/unexpected indent/.test(m)) return 'Deze regel springt in, maar daar is geen reden voor. Haal de spaties vooraan weg.';
      return syntaxUitleg(m, code, regel);
    },
    TabError: function () { return 'Vooraan de regel staan tabs en spaties door elkaar. Gebruik alleen spaties.'; },
    TypeError: typeUitleg,
    ValueError: function (m) {
      var n = /invalid literal for int\(\) with base \d+: '(.*)'/.exec(m);
      if (n) return '`int()` kan van \'' + n[1] + '\' geen heel getal maken. Alleen cijfers, zonder letters, spaties of komma.';
      if (/could not convert string to float/.test(m)) return '`float()` kan van deze tekst geen getal maken. Gebruik een punt, geen komma: 2.5';
      if (/math domain error/.test(m)) return 'Deze berekening kan niet, bijvoorbeeld de wortel van een negatief getal.';
      if (/empty range for randrange/.test(m)) return 'Bij `random.randint(a, b)` moet het eerste getal kleiner zijn dan het tweede.';
      if (/is not in list/.test(m)) return 'Die waarde staat niet in de lijst.';
      return 'Deze waarde kan hier niet.';
    },
    ZeroDivisionError: function () { return 'Je deelt door nul. Dat kan niet, ook niet in Python.'; },
    IndexError: function (m) {
      if (/string index/.test(m)) return 'Die plek in de tekst bestaat niet. Tellen begint bij 0.';
      if (/pop from empty/.test(m)) return 'De lijst is leeg; er valt niets uit te halen.';
      return 'Die plek in de lijst bestaat niet. Tellen begint bij 0, dus de laatste plek is `len(lijst) - 1`.';
    },
    KeyError: function (m) { return (m ? '`' + m + '`' : 'Die sleutel') + ' staat niet in het woordenboek.'; },
    AttributeError: function (m) {
      var n = /'(\w+)' object has no attribute '(\w+)'/.exec(m) || /module '(\w+)' has no attribute '(\w+)'/.exec(m);
      if (n && /Turtle|turtle|Screen/.test(n[1])) return 'De schildpad kent `' + n[2] + '` niet. Kijk hoe je het spelt, bijvoorbeeld `forward`, `left`, `right`, `color`, `penup`.';
      if (n) return 'Een ' + soortNl(n[1]) + ' kent `' + n[2] + '` niet. Is het goed gespeld?';
      return 'Dit ding kent die functie of eigenschap niet.';
    },
    ImportError: function (m) {
      var n = /named '?([\w.]+)'?/.exec(m);
      return (n ? '`' + n[1] + '`' : 'Die module') + ' is er hier niet. Je kunt bijvoorbeeld `turtle`, `random`, `math` en `time` gebruiken, of een eigen bestand.';
    },
    ModuleNotFoundError: function (m) { return UITLEG.ImportError(m); },
    RecursionError: function () { return 'Een functie roept zichzelf steeds opnieuw aan en stopt nooit.'; },
    UnboundLocalError: function (m) {
      var n = /variable '(\w+)'/.exec(m);
      return 'In je functie verander je ' + (n ? '`' + n[1] + '`' : 'een variabele') + ' voordat die daar een waarde heeft. Geef de waarde mee tussen de haakjes en geef het resultaat terug met `return`.';
    },
    OverflowError: function () { return 'Dit getal wordt te groot.'; },
    AssertionError: function () { return 'Een `assert` klopt niet.'; },
    TimeoutError: function () { return 'Je programma duurde te lang. Zit er een herhaling in die nooit stopt?'; },
    KeyboardInterrupt: function () { return 'Gestopt.'; },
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
      var nl;
      try { nl = UITLEG[soort] ? UITLEG[soort](bericht, bestanden ? bestanden[bestand] : '', regel) : 'Er ging iets mis.'; } catch { nl = 'Er ging iets mis.'; }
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
