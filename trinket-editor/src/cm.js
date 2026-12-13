/*
 * CodeMirror 6 voor de trinket-editor: één bundel (esbuild, scripts/bouw.mjs → public/vendor/cm.js) met de talen
 * die we gebruiken. Werkt met aanraken (zoals in hedy-editor). Zet window.CodeVeld neer; editor.js gebruikt alleen dat.
 *
 * CodeVeld.maakView(parent, {opVoerUit}) → view
 * CodeVeld.maakState(tekst, naam, opWijziging) → EditorState (één per bestand; wisselen met view.setState)
 * CodeVeld.tekst(state) → string
 * CodeVeld.foutRegel(view, regel|null)  rode regel tot het kind weer typt, en de cursor erheen
 * CodeVeld.naarEinde(view)              focus + cursor achteraan (voor de test)
 */
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, Decoration } from '@codemirror/view';
import { EditorState, StateEffect, StateField } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { HighlightStyle, syntaxHighlighting, indentUnit, bracketMatching, indentOnInput } from '@codemirror/language';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { tags as t } from '@lezer/highlight';
import { python } from '@codemirror/lang-python';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';

const kleuren = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword], color: '#1f4fa3', fontWeight: '600' },
  { tag: [t.string, t.special(t.string), t.attributeValue], color: '#1a7a3a' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#7a3cc2' },
  { tag: [t.lineComment, t.blockComment, t.comment], color: '#6b7280', fontStyle: 'italic' },
  { tag: [t.tagName, t.typeName, t.className], color: '#9b2c6a', fontWeight: '600' },
  { tag: [t.attributeName, t.propertyName], color: '#a15c00' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#0b5f7a' },
  { tag: t.invalid, color: '#b42318' },
]);

const thema = EditorView.theme({
  '&': { height: '100%', fontSize: '16px', backgroundColor: '#fff' },
  '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '1.5' },
  '.cm-content': { padding: '6px 0' },
  '.cm-gutters': { backgroundColor: '#f4f6fa', color: '#6b7280', border: 'none', borderRight: '1px solid #dde2ec' },
  '.cm-activeLine': { backgroundColor: '#f2f6fd' },
  '.cm-activeLineGutter': { backgroundColor: '#e6ecf7', color: '#1f3a68' },
  '.cm-foutregel': { backgroundColor: '#fdecec' },
  '.cm-markeerregel': { backgroundColor: '#efebfc', boxShadow: 'inset 3px 0 0 #9d84ee' },
  '&.cm-focused': { outline: 'none' },
});

const TAAL = { py: () => python(), html: () => html(), htm: () => html(), css: () => css(), js: () => javascript() };

const zetFout = StateEffect.define();
const foutVeld = StateField.define({
  create: () => Decoration.none,
  update(deco, tr) {
    if (tr.docChanged) deco = Decoration.none;
    for (const e of tr.effects) {
      if (!e.is(zetFout)) continue;
      /* Een getal = de foutregel (rood); {regel, klasse} = een andere markering (leerbrug `markeer`). */
      const n = e.value && typeof e.value === 'object' ? e.value.regel : e.value;
      const klasse = e.value && typeof e.value === 'object' ? e.value.klasse : 'cm-foutregel';
      deco = n == null || n < 1 || n > tr.state.doc.lines
        ? Decoration.none
        : Decoration.set([Decoration.line({ class: klasse }).range(tr.state.doc.line(n).from)]);
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

let voerUitHandler = null;

function maakState(tekst, naam, opWijziging) {
  const ext = (String(naam).split('.').pop() || '').toLowerCase();
  const inspring = ext === 'py' ? 4 : 2;
  return EditorState.create({
    doc: String(tekst ?? '').replace(/\r\n?/g, '\n'),
    extensions: [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      drawSelection(),
      history(),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      indentUnit.of(' '.repeat(inspring)),
      EditorState.tabSize.of(inspring),
      EditorView.lineWrapping,
      keymap.of([
        { key: 'Mod-Enter', run: () => (voerUitHandler && voerUitHandler(), true) },
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...historyKeymap,
        indentWithTab,
      ]),
      TAAL[ext] ? TAAL[ext]() : [],
      syntaxHighlighting(kleuren),
      thema,
      foutVeld,
      EditorView.contentAttributes.of({ 'aria-label': (window.TrinketTaal ? window.TrinketTaal.T('aria.code') : 'Code') + ': ' + naam, spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off' }),
      EditorView.updateListener.of((u) => { if (u.docChanged && opWijziging) opWijziging(); }),
    ],
  });
}

function maakView(parent, opties) {
  voerUitHandler = opties && opties.opVoerUit;
  return new EditorView({ parent, state: EditorState.create({ doc: '' }) });
}

function foutRegel(view, regel) {
  const effects = [zetFout.of(regel ?? null)];
  if (regel != null && regel >= 1 && regel <= view.state.doc.lines) {
    const pos = view.state.doc.line(regel).from;
    view.dispatch({ effects: [...effects, EditorView.scrollIntoView(pos, { y: 'center' })], selection: { anchor: pos } });
  } else view.dispatch({ effects });
}

/** Leerbrug `markeer`: een regel licht op (geen fout), tot het kind weer typt; null = weg. */
function markeerRegel(view, regel) {
  if (regel != null && regel >= 1 && regel <= view.state.doc.lines) {
    const pos = view.state.doc.line(regel).from;
    view.dispatch({ effects: [zetFout.of({ regel, klasse: 'cm-markeerregel' }), EditorView.scrollIntoView(pos, { y: 'center' })] });
    return true;
  }
  view.dispatch({ effects: [zetFout.of(null)] });
  return false;
}

function naarEinde(view) {
  view.focus();
  view.dispatch({ selection: { anchor: view.state.doc.length }, scrollIntoView: true });
}

window.CodeVeld = { maakView, maakState, foutRegel, markeerRegel, naarEinde, tekst: (s) => s.doc.toString() };
