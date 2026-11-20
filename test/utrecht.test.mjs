import test from 'node:test';
import assert from 'node:assert/strict';
import { declareUtrechtPairs, measureUtrechtThemes } from '../scripts/lib/utrecht.mjs';

// Same shape as `dist/index.css` (light, under .utrecht-theme) and `dist/dark/index.css` (under .utrecht-theme--color-scheme-dark)
// in @utrecht/design-tokens: flat custom properties, many of them component tokens with their own background.
const light = `.utrecht-theme {
  --utrecht-document-background-color: hsl(0 0% 100%);
  --utrecht-document-color: hsl(0 0% 0%);
  --utrecht-link-color: hsl(211 60% 35%);
  --utrecht-link-hover-color: hsl(211 60% 40%);
  --utrecht-link-focus-color: hsl(211 60% 40%);
  --utrecht-link-active-color: hsl(211 60% 35%);
  --utrecht-link-visited-color: hsl(211 60% 35%);
  --utrecht-link-social-color: hsl(0 0% 100%);
  --utrecht-heading-2-color: hsl(0 0% 100%);
  --utrecht-blockquote-content-color: hsl(0 100% 40%);
  --utrecht-button-primary-action-color: hsl(0 0% 100%);
  --utrecht-button-primary-action-background-color: hsl(211 60% 35%);
}`;
const dark = `.utrecht-theme--color-scheme-dark, .utrecht-theme--color-scheme-dark ::backdrop {
  --utrecht-document-background-color: hsl(0 0% 15%);
  --utrecht-document-color: hsl(0 0% 95%);
  --utrecht-link-color: hsl(211 60% 60%);
  --utrecht-link-hover-color: hsl(211 60% 80%);
  --utrecht-link-focus-color: hsl(211 60% 80%);
  --utrecht-link-active-color: hsl(211 60% 60%);
  --utrecht-link-visited-color: hsl(211 60% 60%);
}`;
const files = (l = light, d = dark) => [
  { path: '@utrecht/design-tokens@8.1.0/dist/index.css', text: l },
  { path: '@utrecht/design-tokens@8.1.0/dist/dark/index.css', text: d },
];

test('utrecht rule: document and link text on the document background; component tokens are left out', () => {
  const names = ['--utrecht-document-background-color', '--utrecht-document-color', '--utrecht-link-color', '--utrecht-link-hover-color',
    '--utrecht-link-focus-color', '--utrecht-link-active-color', '--utrecht-link-visited-color', '--utrecht-link-social-color', '--utrecht-heading-2-color'];
  const pairs = declareUtrechtPairs(names);
  assert.deepEqual(pairs.map((p) => p.text), ['--utrecht-document-color', '--utrecht-link-color', '--utrecht-link-hover-color',
    '--utrecht-link-focus-color', '--utrecht-link-active-color', '--utrecht-link-visited-color']);
  assert.ok(pairs.every((p) => p.background === '--utrecht-document-background-color' && p.background_role === 'page' && p.kind === 'text'));
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name'));
});

test('no pairs without the document background token', () => {
  assert.deepEqual(declareUtrechtPairs(['--utrecht-document-color', '--utrecht-link-color']), []);
});

test('light and dark are read from their own files and measured separately', () => {
  const result = measureUtrechtThemes(files());
  assert.equal(result.measurable, true);
  assert.equal(result.light.pairs.length, 6);
  assert.equal(result.dark.pairs.length, 6);
  const docLight = result.light.pairs.find((p) => p.text === '--utrecht-document-color');
  const docDark = result.dark.pairs.find((p) => p.text === '--utrecht-document-color');
  assert.equal(docLight.ratio, 21);
  assert.ok(docDark.ratio > 13 && docDark.ratio < 14);
  assert.equal(docLight.text_source.file.endsWith('dist/index.css'), true);
  assert.equal(docDark.text_source.file.endsWith('dist/dark/index.css'), true);
});

test('a dark file that redefines nothing for the pairs leaves dark null', () => {
  const result = measureUtrechtThemes(files(light, '.utrecht-theme--color-scheme-dark { --utrecht-other: 1px; }'));
  assert.equal(result.measurable, true);
  assert.equal(result.dark, null);
});

test('unreadable or missing files are unread, not zero', () => {
  assert.deepEqual(measureUtrechtThemes([]), { measurable: false, light: null, dark: null });
  assert.equal(measureUtrechtThemes(files('.utrecht-theme { --utrecht-document-color: red; }', '')).measurable, false);
});
