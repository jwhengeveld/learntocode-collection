/*
 * De loper: draait de Python die de Hedy-transpiler maakte in Skulpt, met dezelfde voorvoegsels als hedy.org
 * (bron/hedy-js/pythonPrefixes.ts, EUPL-1.2). Naar het voorbeeld van runPythonProgram() in Hedy's app.ts.
 *
 * Eén Skulpt per venster: de editor gebruikt de loper zichtbaar (uitvoer, tekenveld, invoerveld), en een verborgen
 * iframe (stil.html) gebruikt een eigen loper om na te kijken zonder het scherm van het kind te storen.
 */
import { normal_prefix, turtle_prefix, pressed_prefix, music_prefix } from '../bron/hedy-js/pythonPrefixes';

declare const Sk: any;

export interface Fout {
  code: string;
  regel: number | null;
  tekst: string;
}

export interface Opdracht {
  python: string;
  turtle?: boolean;
  pressed?: boolean;
  music?: boolean;
  sleep?: boolean;
  level: number;
  /** [python_van, python_tot, hedy_regel] uit de source map */
  regels?: [number, number, number][];
  /** stil: geen animatie, geen wachttijd bij slaap, geen geluid */
  stil?: boolean;
  maxMs?: number;
  uitvoer(tekst: string): void;
  wis?(): void;
  vraag(prompt: string): Promise<string>;
  /** voor 'als ... ingedrukt': de naam van de toets, of null voor 'anders' */
  toets?(): Promise<string | null>;
  speel?(noot: string): void;
  tekenveld?: HTMLElement | null;
  breedte?: number;
  hoogte?: number;
}

export interface Uitkomst {
  ok: boolean;
  fout?: Fout;
  gestopt?: boolean;
  turtlePad: number[][];
}

/* Hedy's opname van het pad van de schildpad (app.ts, turtle_recording_prefix). */
const TURTLE_OPNAME = `
__hedy_turtle_path = []
__hedy_turtle_forward = t.forward


def __hedy_recording_forward(distance):
    __hedy_turtle_forward(distance)
    if len(__hedy_turtle_path) <= 20000:
        __hedy_turtle_path.append([t.xcor(), t.ycor()])


t.forward = __hedy_recording_forward
`;

/*
 * De Skulpt-module 'extensions' (in Hedy: skulpt-stdlib-extensions.js): wis en 'als ... ingedrukt'.
 * Hier zonder jQuery; het werk gebeurt in de haak die draai() per keer neerzet (Sk.hedyHaak).
 */
const EXTENSIONS = `var $builtinmodule = function (name) {
  var mod = {};
  mod.clear = new Sk.builtin.func(function () {
    if (Sk.hedyHaak && Sk.hedyHaak.wis) Sk.hedyHaak.wis();
    return Sk.builtin.none.none$;
  });
  function roep(naam) {
    var f = Sk.misceval.loadname(naam, Sk.globals);
    return Sk.misceval.asyncToPromise(function () { return Sk.misceval.callOrSuspend(f); }, { '*': function () {} }, Sk.hedyHaak.programma);
  }
  mod.if_pressed = new Sk.builtin.func(function (mapping) {
    var p = Sk.hedyHaak.toets().then(function (toets) {
      if (toets !== null) {
        for (var k in mapping.entries) {
          var paar = mapping.entries[k];
          var teken = paar[0].v;
          if (Object.prototype.hasOwnProperty.call(Sk.globals, teken)) {
            var w = Sk.globals[teken];
            teken = w.hasOwnProperty('v') ? w.v : (w.$d && w.$d.entries['data'] ? w.$d.entries['data'][1].v : teken);
          }
          if (String(teken) === toets) return roep(paar[1].v);
        }
      }
      return roep(mapping.entries['else'][1].v);
    }).then(function () { return Sk.builtin.none.none$; });
    return new Sk.misceval.promiseToSuspension(p);
  });
  return mod;
};`;

/*
 * Hedy's eigen Skulpt-bouw stopt een programma zo: asyncToPromise krijgt een volgnummer mee en vergelijkt dat bij
 * elke pauze (vraag, slaap, yield) met sessionStorage.currentProgram. Een nieuw nummer = het oude programma stopt.
 * Blokkeert de browser sessionStorage (strenge cookie-instellingen), dan zetten we er een geheugenversie voor in de plaats.
 * Let op: dit leunt op die aanpassing in Hedy's skulpt.min.js; een kale Skulpt heeft geen derde argument.
 */
(function zorgVoorSessionStorage() {
  try {
    /* Het nakijk-iframe deelt sessionStorage met de editor: het krijgt altijd een eigen geheugenversie, anders zou
       nakijken het programma van het kind stoppen. */
    if (/\/stil\.html$/.test(location.pathname)) throw new Error('eigen opslag');
    window.sessionStorage.setItem('hedy-proef', '1');
    window.sessionStorage.removeItem('hedy-proef');
  } catch {
    const mem = new Map<string, string>();
    const vervanging = {
      getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
      setItem: (k: string, v: string) => void mem.set(k, String(v)),
      removeItem: (k: string) => void mem.delete(k),
    };
    try {
      Object.defineProperty(window, 'sessionStorage', { value: vervanging, configurable: true });
    } catch {
      /* dan maar niet */
    }
  }
})();
let programmaNummer = 0;
function nieuwProgramma(): string {
  programmaNummer = Math.max(programmaNummer, Number(window.sessionStorage.getItem('currentProgram') || 0)) + 1;
  window.sessionStorage.setItem('currentProgram', String(programmaNummer));
  return String(programmaNummer);
}

let bezig = false;
let huidige = { gestopt: false };
let lopend: Promise<Uitkomst> | null = null;
let wachtendeInvoer: ((reden: Error) => void) | null = null;
let wachtendeTimers: Array<{ id: number; fn: () => void }> = [];

const regelsIn = (s: string) => s.split('\n').length - 1;

function skulptBericht(err: any): string | null {
  const m = err && err.args && err.args.v && err.args.v[0] && err.args.v[0].v;
  return typeof m === 'string' ? m : null;
}

function soortVan(err: any): string {
  return (err && err.tp$name) || (err && err.constructor && err.constructor.name) || 'Error';
}

/* Skulpt-fouten die geen Hedy-tekst dragen, in gewone woorden. */
function vertaalLooptijdfout(err: any): { code: string; tekst: string } {
  const soort = soortVan(err);
  const bericht = skulptBericht(err);
  if (soort === 'TimeoutError') return { code: 'Program too long', tekst: 'Je programma duurt te lang. Zit er een herhaling in die nooit stopt?' };
  if (soort === 'ZeroDivisionError') return { code: 'Runtime Zero Division', tekst: 'Je deelt door nul. Dat kan niet.' };
  if (soort === 'IndexError') return { code: 'Runtime Index Error', tekst: 'Je gebruikt een plek in een lijst die niet bestaat, of de lijst is leeg.' };
  if (soort === 'RecursionError' || soort === 'RangeError') return { code: 'Runtime Recursion', tekst: 'Je programma roept zichzelf te vaak aan.' };
  if (soort === 'NameError') return { code: 'Var Undefined', tekst: 'Je gebruikt een naam die nog geen waarde heeft.' };
  if (soort === 'Exception' && bericht) return { code: 'Runtime Value Error', tekst: bericht };
  if (bericht && /[`]/.test(bericht)) return { code: 'Runtime Value Error', tekst: bericht };
  return { code: 'Runtime ' + soort, tekst: 'Er ging iets mis tijdens het uitvoeren van je programma.' + (bericht ? ' (' + bericht + ')' : '') };
}

function hedyRegel(err: any, prefixRegels: number, regels: [number, number, number][] = []): number | null {
  const tb = err && err.traceback;
  if (!Array.isArray(tb) || !tb.length) return null;
  /* Het spoor begint bij de binnenste aanroep; die kan in het voorvoegsel zitten (int_with_error en zo).
     Neem de binnenste regel die in de code van het kind valt. */
  for (const spoor of tb) {
    const py = Number(spoor && spoor.lineno) - prefixRegels;
    if (!(py > 0)) continue;
    let beste: [number, number, number] | null = null;
    for (const r of regels) {
      if (r[0] <= py && py <= r[1] && (!beste || r[1] - r[0] < beste[1] - beste[0])) beste = r;
    }
    if (beste) return beste[2];
  }
  return null;
}

function grofPad(pad: number[][]): number[][] {
  const uit: number[][] = [];
  for (const p of pad) {
    const q = [Math.round(p[0]), Math.round(p[1])];
    const v = uit[uit.length - 1];
    if (!v || v[0] !== q[0] || v[1] !== q[1]) uit.push(q);
  }
  return uit;
}

export function stop(): void {
  if (!bezig) return;
  huidige.gestopt = true;
  nieuwProgramma(); // laat Hedy's Skulpt het lopende programma afbreken bij de volgende pauze
  Sk.execLimit = 1;
  Sk.execStart = new Date(0);
  if (wachtendeInvoer) wachtendeInvoer(new Error('gestopt'));
  /* Een slaap die nog loopt: meteen laten aflopen, dan valt de stop bij de volgende stap. */
  for (const t of wachtendeTimers.splice(0)) {
    clearTimeout(t.id);
    t.fn();
  }
}

/** Stopt wat er loopt, wacht tot Skulpt echt klaar is, en draait dan het nieuwe programma. */
export function draai(o: Opdracht): Promise<Uitkomst> {
  const vorige = lopend;
  if (vorige) stop();
  const p = (vorige ? vorige.catch(() => null) : Promise.resolve(null)).then(() => draaiNu(o));
  lopend = p;
  p.finally(() => {
    if (lopend === p) lopend = null;
  });
  return p;
}

function draaiNu(o: Opdracht): Promise<Uitkomst> {
  bezig = true;
  const run = { gestopt: false };
  huidige = run;

  let prefix = normal_prefix;
  if (o.turtle) prefix += turtle_prefix + TURTLE_OPNAME;
  if (o.pressed) prefix += pressed_prefix;
  if (o.music) prefix += music_prefix;
  const prefixRegels = regelsIn(prefix);
  const code = prefix + o.python;

  const programma = nieuwProgramma();
  Sk.hedyHaak = {
    programma,
    wis: () => o.wis && o.wis(),
    toets: () => (o.toets ? o.toets() : Promise.resolve(null)),
  };

  const doel = o.tekenveld || null;
  if (o.turtle && doel) {
    const breedte = o.breedte || doel.clientWidth || 400;
    const hoogte = o.hoogte || 300;
    Sk.TurtleGraphics = { target: doel, width: breedte, height: hoogte, worldWidth: breedte, worldHeight: hoogte, animate: !o.stil };
  } else if (o.turtle) {
    const los = document.createElement('div');
    Sk.TurtleGraphics = { target: los, width: 400, height: 300, worldWidth: 400, worldHeight: 300, animate: false };
  }

  (Sk as any).builtins.play = new Sk.builtin.func((noot: any) => {
    if (!o.stil && o.speel) o.speel(String(noot && noot.v));
    return Sk.builtin.none.none$;
  });

  const stilTimeout = (fn: () => void) => setTimeout(fn, 0);
  const zichtbaarTimeout = (fn: () => void, ms: number) => {
    const t = { id: 0, fn };
    t.id = window.setTimeout(() => {
      wachtendeTimers = wachtendeTimers.filter((x) => x !== t);
      fn();
    }, ms);
    wachtendeTimers.push(t);
    return t.id;
  };

  const limiet = o.stil
    ? Math.min(Math.max(o.maxMs || 3000, 200), 20000)
    : o.turtle || o.pressed || o.music
      ? 6000000
      : o.level < 7
        ? 3000000
        : o.sleep
          ? 30000
          : 10000;

  Sk.configure({
    output: (t: string) => o.uitvoer(String(t)),
    read: (x: string) => {
      if (x === './extensions.js') return EXTENSIONS;
      if (Sk.builtinFiles === undefined || Sk.builtinFiles.files[x] === undefined) throw "File not found: '" + x + "'";
      return Sk.builtinFiles.files[x];
    },
    inputfun: (prompt: string) => {
      if (!o.stil) Sk.execStart = new Date(Date.now() + 1000 * 60 * 60 * 24);
      return new Promise<string>((ok, nee) => {
        wachtendeInvoer = nee;
        o.vraag(String(prompt)).then(
          (antwoord) => {
            wachtendeInvoer = null;
            if (!o.stil) Sk.execStart = new Date();
            ok(antwoord);
          },
          (err) => {
            wachtendeInvoer = null;
            nee(err);
          },
        );
      });
    },
    inputfunTakesPrompt: true,
    setTimeout: o.stil ? stilTimeout : zichtbaarTimeout,
    __future__: Sk.python3,
    execLimit: limiet,
    yieldLimit: 100,
    killableWhile: true,
    killableFor: true,
  });

  const pad = (): number[][] => {
    try {
      const p = Sk.globals && Sk.globals['__hedy_turtle_path'];
      return p ? grofPad(Sk.ffi.remapToJs(p)) : [];
    } catch {
      return [];
    }
  };

  return Sk.misceval
    .asyncToPromise(() => Sk.importMainWithBody('<stdin>', false, code, true), { '*': () => {} }, programma)
    .then(
      (): Uitkomst => (run.gestopt ? { ok: false, gestopt: true, turtlePad: pad() } : { ok: true, turtlePad: pad() }),
      (err: any): Uitkomst => {
        if (run.gestopt) return { ok: false, gestopt: true, turtlePad: pad() };
        const { code: c, tekst } = vertaalLooptijdfout(err);
        return { ok: false, fout: { code: c, regel: hedyRegel(err, prefixRegels, o.regels), tekst }, turtlePad: pad() };
      },
    )
    .finally(() => {
      bezig = false;
      wachtendeInvoer = null;
      wachtendeTimers = [];
    });
}

(window as any).HedyLoper = { draai, stop, bezig: () => bezig };
