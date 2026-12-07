// Vervangt EduBlocks' EditorUtilities (die hangt aan Vue, Firebase en de projectopslag). De blokdefinities gebruiken er
// alleen `blocklyInstance` van: de werkruimte waarin schaduwblokken worden aangemaakt. src/editor.ts zet hem.
export const EditorUtilities: { blocklyInstance: any } = { blocklyInstance: undefined };
