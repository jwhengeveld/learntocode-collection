// De twee modi die we gebruiken: welke blokken (EduBlocks, bron/edublocks) en welke categorieën in de werkbalk.
// Niet gebruikt: micro:bit, Raspberry Pi, CircuitPython (hardware), en in Python 'Graphs' (pygal/matplotlib) en
// 'Requests' (internet). In HTML 'Script' (JavaScript in de voorvertoning staat uit, zie de CSP).

// Python
import pyCommonDef from '@/modes/common/blocks/python/common/definitions';
import pyCommonGen from '@/modes/common/blocks/python/common/generators';
import pyDeprDef from '@/modes/python/blocks/deprecated/definitions';
import pyDeprGen from '@/modes/python/blocks/deprecated/generators';
import pyImpDef from '@/modes/python/blocks/imports/definitions';
import pyImpGen from '@/modes/python/blocks/imports/generators';
import pyVarDef from '@/modes/common/blocks/python/variables/definitions';
import pyVarGen from '@/modes/common/blocks/python/variables/generators';
import pyStDef from '@/modes/python/blocks/statements/definitions';
import pyStGen from '@/modes/python/blocks/statements/generators';
import pyTxtDef from '@/modes/python/blocks/text/definitions';
import pyTxtGen from '@/modes/python/blocks/text/generators';
import pyMathDef from '@/modes/python/blocks/math/definitions';
import pyMathGen from '@/modes/python/blocks/math/generators';
import pyLogDef from '@/modes/python/blocks/logic/definitions';
import pyLogGen from '@/modes/python/blocks/logic/generators';
import pyLijstDef from '@/modes/python/blocks/lists/definitions';
import pyLijstGen from '@/modes/python/blocks/lists/generators';
import pyLusDef from '@/modes/python/blocks/loops/definitions';
import pyLusGen from '@/modes/python/blocks/loops/generators';
import pyFunDef from '@/modes/python/blocks/definitions/definitions';
import pyFunGen from '@/modes/python/blocks/definitions/generators';
import pyTurDef from '@/modes/python/blocks/turtle/definitions';
import pyTurGen from '@/modes/python/blocks/turtle/generators';
import pyRndDef from '@/modes/python/blocks/random/definitions';
import pyRndGen from '@/modes/python/blocks/random/generators';
import tbPyImports from '@/modes/python/blocks/imports/toolbox.xml';
import tbPyVars from '@/modes/common/blocks/python/variables/toolbox.xml';
import tbPyStatements from '@/modes/python/blocks/statements/toolbox.xml';
import tbPyText from '@/modes/python/blocks/text/toolbox.xml';
import tbPyMath from '@/modes/python/blocks/math/toolbox.xml';
import tbPyLogic from '@/modes/python/blocks/logic/toolbox.xml';
import tbPyLists from '@/modes/python/blocks/lists/toolbox.xml';
import tbPyLoops from '@/modes/python/blocks/loops/toolbox.xml';
import tbPyDefs from '@/modes/python/blocks/definitions/toolbox.xml';
import tbPyTurtle from '@/modes/python/blocks/turtle/toolbox.xml';
import tbPyRandom from '@/modes/python/blocks/random/toolbox.xml';

// HTML
import hCommonDef from '@/modes/html/blocks/common/definitions';
import hCommonGen from '@/modes/html/blocks/common/generators';
import hDeprDef from '@/modes/html/blocks/deprecated/definitions';
import hDeprGen from '@/modes/html/blocks/deprecated/generators';
import hPageDef from '@/modes/html/blocks/page/definitions';
import hPageGen from '@/modes/html/blocks/page/generators';
import hStrDef from '@/modes/html/blocks/structure/definitions';
import hStrGen from '@/modes/html/blocks/structure/generators';
import hTxtDef from '@/modes/html/blocks/text/definitions';
import hTxtGen from '@/modes/html/blocks/text/generators';
import hAttrDef from '@/modes/html/blocks/attributes/definitions';
import hAttrGen from '@/modes/html/blocks/attributes/generators';
import hStyleDef from '@/modes/html/blocks/style/definitions';
import hStyleGen from '@/modes/html/blocks/style/generators';
import hMediaDef from '@/modes/html/blocks/media/definitions';
import hMediaGen from '@/modes/html/blocks/media/generators';
import hFormDef from '@/modes/html/blocks/forms/definitions';
import hFormGen from '@/modes/html/blocks/forms/generators';
import hTabDef from '@/modes/html/blocks/tables/definitions';
import hTabGen from '@/modes/html/blocks/tables/generators';
import hLijstDef from '@/modes/html/blocks/lists/definitions';
import hLijstGen from '@/modes/html/blocks/lists/generators';
import tbHPage from '@/modes/html/blocks/page/toolbox.xml';
import tbHStructure from '@/modes/html/blocks/structure/toolbox.xml';
import tbHText from '@/modes/html/blocks/text/toolbox.xml';
import tbHAttr from '@/modes/html/blocks/attributes/toolbox.xml';
import tbHStyle from '@/modes/html/blocks/style/toolbox.xml';
import tbHMedia from '@/modes/html/blocks/media/toolbox.xml';
import tbHForms from '@/modes/html/blocks/forms/toolbox.xml';
import tbHTables from '@/modes/html/blocks/tables/toolbox.xml';
import tbHLists from '@/modes/html/blocks/lists/toolbox.xml';

export type Modus = 'python' | 'html';

/* Categorienamen en kopjes in het Nederlands (de blokken zelf tonen Python- of HTML-code). */
const NAMEN: Record<string, string> = {
  Imports: 'Importeren', Variables: 'Variabelen', Statements: 'Opdrachten', Output: 'Uitvoer', Input: 'Invoer',
  Text: 'Tekst', Math: 'Rekenen', Logic: 'Logica', Lists: 'Lijsten', Loops: 'Herhalen', Definitions: 'Functies',
  Turtle: 'Schildpad', Random: 'Willekeurig', Convert: 'Omzetten', Time: 'Tijd', Scope: 'Bereik', Inline: 'In de regel',
  Page: 'Pagina', Structure: 'Indeling', Attributes: 'Kenmerken', Style: 'Opmaak', Media: 'Media', Forms: 'Formulieren',
  Tables: 'Tabellen', Background: 'Achtergrond', Border: 'Rand', Display: 'Weergave', Spacing: 'Ruimte', Other: 'Overig',
  External: 'Apart',
};
/* De tekst die een blok uit de werkbalk meebrengt (geen code: namen, kenmerken en CSS-waarden blijven). */
const STANDAARD: Record<string, string> = {
  'Hello World': 'Hallo wereld', Hello: 'Hallo', ' Hello ': ' Hallo ', World: 'wereld', 'What is your name?': 'Hoe heet je?',
  Heading: 'Kop', Paragraph: 'Alinea', Span: 'Stukje tekst', Text: 'Tekst', 'Website Name': 'Naam van je website',
  'Option 1': 'Keuze 1', Submit: 'Verstuur', Label: 'Label',
};
function vertaal(xml: string): string {
  return xml
    .replace(/(<category name=|<label text=)"([^"]*)"/g, (h, kop, naam) => `${kop}"${NAMEN[naam] ?? naam}"`)
    .replace(/(<field name="(?:value|text)">)([^<]*)(<\/field>)/g, (h, a, w, b) => `${a}${STANDAARD[w] ?? w}${b}`);
}
/* Importblokken voor modules die Skulpt niet heeft of die naar internet gaan. */
function zonderImports(xml: string): string {
  return xml.replace(/\s*<block type="import_(pygal|processing|requests|json)"><\/block>/g, '');
}

/** Eén categorie van de werkbalk: `id` is de Engelse naam uit EduBlocks, `naam` wat het kind ziet. */
export interface Categorie {
  id: string;
  naam: string;
  xml: string;
}
function categorie(xml: string): Categorie {
  const id = /<category name="([^"]*)"/.exec(xml)?.[1] ?? '';
  return { id, naam: NAMEN[id] ?? id, xml: vertaal(xml) };
}

export const MODI: Record<Modus, { registreer: () => void; categorieen: Categorie[]; startblok?: string }> = {
  python: {
    registreer() {
      for (const f of [pyCommonDef, pyCommonGen, pyDeprDef, pyDeprGen, pyImpDef, pyImpGen, pyVarDef, pyVarGen, pyStDef, pyStGen,
        pyTxtDef, pyTxtGen, pyMathDef, pyMathGen, pyLogDef, pyLogGen, pyLijstDef, pyLijstGen, pyLusDef, pyLusGen, pyFunDef,
        pyFunGen, pyTurDef, pyTurGen, pyRndDef, pyRndGen]) f();
    },
    categorieen: [zonderImports(tbPyImports), tbPyVars, tbPyStatements, tbPyText, tbPyMath, tbPyLogic, tbPyLists, tbPyLoops,
      tbPyDefs, tbPyTurtle, tbPyRandom].map(categorie),
    startblok: 'events_start_here',
  },
  html: {
    registreer() {
      for (const f of [hCommonDef, hCommonGen, hDeprDef, hDeprGen, hPageDef, hPageGen, hStrDef, hStrGen, hTxtDef, hTxtGen,
        hAttrDef, hAttrGen, hStyleDef, hStyleGen, hMediaDef, hMediaGen, hFormDef, hFormGen, hTabDef, hTabGen, hLijstDef,
        hLijstGen]) f();
    },
    categorieen: [tbHPage, tbHStructure, tbHText, tbHAttr, tbHStyle, tbHMedia, tbHForms, tbHTables, tbHLists].map(categorie),
  },
};

/**
 * De werkbalk van een modus. Met `kies` alleen de categorieën die erin staan (Engelse id of Nederlandse naam,
 * hoofdletters maken niet uit), in de volgorde van de werkbalk. Herkent hij er geen enkele, dan de hele werkbalk.
 */
export function werkbalk(modus: Modus, kies?: string[] | null): string {
  const alle = MODI[modus].categorieen;
  const gewild = kies && kies.length ? new Set(kies.map((k) => k.trim().toLowerCase())) : null;
  const gekozen = gewild ? alle.filter((c) => gewild.has(c.id.toLowerCase()) || gewild.has(c.naam.toLowerCase())) : alle;
  return '<xml>' + (gekozen.length ? gekozen : alle).map((c) => c.xml).join('\n') + '</xml>';
}
