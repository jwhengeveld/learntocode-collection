// De teksten van DabbleCAD die een kind ziet, in het Nederlands. Letterlijk: de bouw vervangt alleen een hele
// tekenreeks tussen aanhalingstekens (niet in core/, waar ook waarden staan). Een tekst die niet meer in de bron
// staat, meldt de bouw (dan is DabbleCAD bijgewerkt en moet de vertaling mee).
export const NL = {
  // bovenbalk
  'Saving…': 'Bewaren…',
  'All changes saved': 'Bewaard',
  'Could not save': 'Bewaren lukte niet',
  // vormpaneel
  'Solid': 'Vol',
  'Hole': 'Gat',
  'Solid (S). Click to choose a colour.': 'Vol (S). Klik om een kleur te kiezen.',
  'Hole (H)': 'Gat (H): wordt een gat als je het samenvoegt',
  'Shape': 'Vorm',
  'Group': 'Samenvoegen',
  'Multicolor': 'Elk deel zijn eigen kleur',
  'Edit parts': 'Delen aanpassen',
  'Width (mm)': 'Breedte (mm)',
  'Length (mm)': 'Lengte (mm)',
  'Height (mm)': 'Hoogte (mm)',
  'Diameter (mm)': 'Doorsnede (mm)',
  'Lock': 'Vastzetten',
  'Unlock': 'Losmaken',
  'Shape category': 'Soort vormen',
  // rechtermuismenu
  'Paste here': 'Hier plakken',
  'Paste': 'Plakken',
  'Select all': 'Alles kiezen',
  'Show all': 'Alles laten zien',
  'Fit all in view': 'Alles in beeld',
  'Home view': 'Terug naar het begin',
  'Copy': 'Kopiëren',
  'Cut': 'Knippen',
  'Duplicate': 'Kopie maken',
  'Delete': 'Weghalen',
  'Intersect': 'Alleen de overlap houden',
  'Ungroup': 'Uit elkaar',
  'Make solid': 'Vol maken',
  'Make hole': 'Gat maken',
  'Align': 'Uitlijnen',
  'Mirror': 'Spiegelen',
  'Drop to workplane': 'Neerzetten',
  // werkvlak en kijkkubus
  'Workplane': 'Werkvlak',
  'TOP': 'BOVEN',
  'BOTTOM': 'ONDER',
  'FRONT': 'VOOR',
  'BACK': 'ACHTER',
  'RIGHT': 'RECHTS',
  'LEFT': 'LINKS',
  'Home view (Home)': 'Terug naar het begin',
  'Fit all in view (F)': 'Alles in beeld (F)',
  'Zoom in (+)': 'Inzoomen (+)',
  'Zoom out (−)': 'Uitzoomen (−)',
};

// Teksten met een stukje code erin: [patroon (RegExp-bron), vervanging].
export const NL_PATRONEN = [
  ['`\\$\\{first\\.children\\.length\\} parts · ', '`${first.children.length} delen · '],
];
