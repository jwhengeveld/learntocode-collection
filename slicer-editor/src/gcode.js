// G-code lezen voor het voorbeeld en de controle: lagen (lijnstukken met extrusie), grenzen van wat er geprint wordt
// (na de startcode), temperaturen en laaghoogte. Zonder browser-API's (ook in de test).

/**
 * @param {string} tekst
 * @param {{lagen?: boolean}} o  lagen: ook de lijnstukken per laag bewaren (voor het voorbeeld)
 */
export function leesGcode(tekst, o = {}) {
  const uit = {
    regels: 0,
    temp: { spuitkop: [], bed: [] }, // [waarde] in volgorde van M104/M109 en M140/M190
    grenzen: null, // [x0, y0, x1, y1] van de extrusie na de startcode
    grenzenAlles: null, // idem, inclusief startcode (veeglijn)
    zMax: 0,
    lagen: [], // [{z, hoogte, stukken: Float32Array [x0,y0,x1,y1,...], filament: Uint8Array (per stuk, 0-based)}]
    wissels: 0, // filamentwissels (T<n>) na het eerste filament
    filamenten: [], // de filamenten (0-based) die echt extruderen, in volgorde van gebruik
    eersteFilament: null,
    laaghoogtes: new Set(),
    startEinde: -1, // regelnummer waar de startcode eindigt
    eersteLaagZ: null,
  };
  let x = 0, y = 0, z = 0, e = 0, rel = false, relE = true, inModel = false;
  let laag = null, stukken = [], fil = [], tool = 0, toolGezien = false;
  const gr = (b, px, py) => (b ? [Math.min(b[0], px), Math.min(b[1], py), Math.max(b[2], px), Math.max(b[3], py)] : [px, py, px, py]);
  const nieuweLaag = (zz, h) => {
    if (laag && o.lagen) {
      laag.stukken = new Float32Array(stukken);
      laag.filament = Uint8Array.from(fil);
    }
    stukken = [];
    fil = [];
    laag = { z: zz, hoogte: h, stukken: null, filament: null };
    uit.lagen.push(laag);
  };
  let i = 0, n = 0;
  const L = tekst.length;
  while (i < L) {
    let j = tekst.indexOf('\n', i);
    if (j < 0) j = L;
    const r = tekst.slice(i, j);
    i = j + 1;
    n++;
    if (!r) continue;
    const c0 = r.charCodeAt(0);
    if (c0 === 59 /* ; */) {
      if (r.startsWith('; MACHINE_START_GCODE_END') || r.startsWith(';MACHINE_START_GCODE_END')) {
        inModel = true;
        uit.startEinde = n;
      } else if (r.startsWith('; CHANGE_LAYER') || r.startsWith(';LAYER_CHANGE')) {
        if (!inModel) {
          inModel = true;
          uit.startEinde = n;
        }
        nieuweLaag(z, 0);
      } else if (laag && (r.startsWith('; Z_HEIGHT:') || r.startsWith(';Z:'))) laag.z = parseFloat(r.slice(r.indexOf(':') + 1));
      else if (laag && !laag.hoogte && (r.startsWith('; LAYER_HEIGHT:') || r.startsWith(';HEIGHT:'))) {
        laag.hoogte = parseFloat(r.slice(r.indexOf(':') + 1));
        uit.laaghoogtes.add(Math.round(laag.hoogte * 1000) / 1000);
      }
      continue;
    }
    const s = r.indexOf(';') >= 0 ? r.slice(0, r.indexOf(';')) : r;
    const w = s.trim().split(/\s+/);
    const cmd = w[0];
    if (cmd === 'G0' || cmd === 'G1' || cmd === 'G2' || cmd === 'G3') {
      let nx = x, ny = y, nz = z, de = 0;
      for (let k = 1; k < w.length; k++) {
        const a = w[k][0], v = parseFloat(w[k].slice(1));
        if (Number.isNaN(v)) continue;
        if (a === 'X') nx = rel ? x + v : v;
        else if (a === 'Y') ny = rel ? y + v : v;
        else if (a === 'Z') nz = rel ? z + v : v;
        else if (a === 'E') {
          de = relE ? v : v - e;
          e = relE ? e + v : v;
        }
      }
      if (de > 0 && (nx !== x || ny !== y)) {
        uit.grenzenAlles = gr(gr(uit.grenzenAlles, x, y), nx, ny);
        if (inModel) {
          uit.grenzen = gr(gr(uit.grenzen, x, y), nx, ny);
          if (uit.eersteLaagZ == null) uit.eersteLaagZ = nz;
          if (nz > uit.zMax) uit.zMax = nz;
          if (o.lagen && laag) {
            stukken.push(x, y, nx, ny);
            fil.push(tool);
          }
          if (!uit.filamenten.includes(tool)) uit.filamenten.push(tool);
          if (uit.eersteFilament == null) uit.eersteFilament = tool;
        }
      }
      x = nx;
      y = ny;
      z = nz;
    } else if (cmd.charCodeAt(0) === 84 /* T */ && /^T\d+$/.test(cmd)) {
      // T<n>: filamentwissel (Bambu: na M620 S<n>A; Creality CFS en Prusa MMU3: gewoon T<n>). T255/T1000 = Bambu-intern.
      const n = +cmd.slice(1);
      if (n < 64) {
        if (toolGezien && n !== tool) uit.wissels++;
        tool = n;
        toolGezien = true;
      }
    } else if (cmd === 'G90') rel = false;
    else if (cmd === 'G91') rel = true;
    else if (cmd === 'M82') relE = false;
    else if (cmd === 'M83') relE = true;
    else if (cmd === 'G92') {
      for (let k = 1; k < w.length; k++) if (w[k][0] === 'E') e = parseFloat(w[k].slice(1)) || 0;
    } else if (cmd === 'M104' || cmd === 'M109') {
      const sw = w.find((t) => t[0] === 'S' || t[0] === 'R');
      if (sw) uit.temp.spuitkop.push({ waarde: parseFloat(sw.slice(1)), regel: n, inModel });
    } else if (cmd === 'M140' || cmd === 'M190') {
      const sw = w.find((t) => t[0] === 'S' || t[0] === 'R');
      if (sw) uit.temp.bed.push({ waarde: parseFloat(sw.slice(1)), regel: n, inModel });
    }
  }
  if (laag && o.lagen) {
    laag.stukken = new Float32Array(stukken);
    laag.filament = Uint8Array.from(fil);
  }
  uit.regels = n;
  uit.laaghoogtes = [...uit.laaghoogtes].sort((a, b) => a - b);
  // lagen zonder extrusie (alleen een wisselmarkering) weglaten
  if (o.lagen) uit.lagen = uit.lagen.filter((l) => l.stukken && l.stukken.length);
  return uit;
}

/** Een waarde uit het CONFIG-blok van Bambu/Orca-G-code (`; sleutel = waarde`). */
export function instelling(tekst, sleutel) {
  const m = new RegExp(`^; ${sleutel} = (.*)$`, 'm').exec(tekst);
  return m ? m[1] : null;
}
