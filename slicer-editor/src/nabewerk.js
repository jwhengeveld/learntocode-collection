// Nabewerken van de G-code per merk, na de rekenkern.
//
// UltiMaker (Griffin-firmware, S-serie): de kop tussen ;START_OF_HEADER en ;END_OF_HEADER moet bovenaan het bestand
// staan (zoals Cura en OrcaSlicer het schrijven); de rekenkern zet er eerst zijn eigen HEADER/CONFIG-blok voor. Hier
// verplaatst, met de echte printtijd, het filamentvolume en de hoogte ingevuld.

export function nabewerk(tekst, { time_s = 0, used_m = 0, zMax = 0, diameter = 1.75 } = {}) {
  const begin = tekst.indexOf('\n;START_OF_HEADER');
  if (begin < 0) return tekst;
  const eind = tekst.indexOf(';END_OF_HEADER', begin);
  if (eind < 0) return tekst;
  const eindRegel = tekst.indexOf('\n', eind);
  let kop = tekst.slice(begin + 1, eindRegel + 1);
  const rest = tekst.slice(0, begin + 1) + tekst.slice(eindRegel + 1);
  const volume = Math.round(used_m * 1000 * Math.PI * (diameter / 2) ** 2);
  kop = kop
    .replace(/^;PRINT\.TIME:.*$/m, `;PRINT.TIME:${Math.round(time_s)}`)
    .replace(/^;EXTRUDER_TRAIN\.0\.MATERIAL\.VOLUME_USED:.*$/m, `;EXTRUDER_TRAIN.0.MATERIAL.VOLUME_USED:${volume}`)
    .replace(/^;PRINT\.SIZE\.MAX\.Z:.*$/m, `;PRINT.SIZE.MAX.Z:${Math.round(zMax * 100) / 100}`);
  return kop + rest;
}
