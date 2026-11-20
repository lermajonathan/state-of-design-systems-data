import test from 'node:test';
import assert from 'node:assert/strict';
import { declareClarityPairs, measureClarityThemes } from '../scripts/lib/clarity.mjs';

// Same shapes as `styles/module.tokens.css` (light, on :root) and `styles/theme.dark.css` (dark, on [cds-theme~=dark]) in @cds/core.
const LIGHT = `:root {
  --cds-global-color-white: hsl(0, 0%, 100%);
  --cds-global-color-black: hsl(0, 0%, 0%);
  --cds-global-color-construction-25: hsl(198, 33%, 99%);
  --cds-global-color-construction-600: hsl(198, 14%, 36%);
  --cds-global-color-blue-700: hsl(198, 100%, 34%);
  --cds-alias-object-app-background: var(--cds-global-color-construction-25);
  --cds-alias-object-container-background: var(--cds-global-color-white);
  --cds-alias-typography-color-100: var(--cds-global-color-white);
  --cds-alias-typography-color-200: var(--cds-global-color-construction-600);
  --cds-alias-typography-color-300: var(--cds-global-color-construction-600);
  --cds-alias-typography-color-500: var(--cds-global-color-black);
  --cds-alias-typography-link-color: var(--cds-global-color-blue-700);
  --cds-alias-typography-info-hover: var(--cds-global-color-blue-700);
}`;
const DARK = `[cds-theme~=dark] {
  --cds-global-color-construction-1000: hsl(198, 30%, 15%);
  --cds-global-color-construction-900: hsl(198, 28%, 18%);
  --cds-global-color-construction-300: hsl(198, 14%, 82%);
  --cds-alias-object-app-background: var(--cds-global-color-construction-1000);
  --cds-alias-object-container-background: var(--cds-global-color-construction-900);
  --cds-alias-typography-color-200: var(--cds-global-color-construction-300);
  --cds-alias-typography-color-500: var(--cds-global-color-white);
}`;
const files = (dark = DARK) => [
  { path: '@cds/core@6.17.0/styles/module.tokens.css', text: LIGHT },
  { path: '@cds/core@6.17.0/styles/theme.dark.css', text: dark },
];

test('clarity rule: typography colour 200 to 500 and link colour on container and app backgrounds; colour 100 is left out', () => {
  const names = ['--cds-alias-object-container-background', '--cds-alias-object-app-background', '--cds-alias-typography-color-100',
    '--cds-alias-typography-color-200', '--cds-alias-typography-color-300', '--cds-alias-typography-color-450', '--cds-alias-typography-color-500',
    '--cds-alias-typography-link-color', '--cds-alias-typography-info-hover'];
  const pairs = declareClarityPairs(names);
  assert.deepEqual(pairs.map((p) => p.text.replace('--cds-alias-typography-', '')), ['color-200', 'color-200', 'color-300', 'color-300', 'color-450', 'color-450', 'color-500', 'color-500', 'link-color', 'link-color']);
  assert.deepEqual(pairs.map((p) => p.background_role).slice(0, 2), ['surface', 'page']);
  assert.ok(pairs.every((p) => p.kind === 'text' && p.pair_rule === 'declared' && p.declared_via === 'name'));
  assert.deepEqual(declareClarityPairs(['--cds-alias-typography-color-500']), []);
});

test('light from the tokens file and dark from the theme file, measured separately', () => {
  const r = measureClarityThemes(files());
  assert.equal(r.measurable, true);
  assert.equal(r.light.pairs.length, 8);
  assert.equal(r.dark.pairs.length, 8);
  const black = r.light.pairs.find((p) => p.text === '--cds-alias-typography-color-500' && p.background === '--cds-alias-object-container-background');
  assert.equal(black.ratio, 21);
  const white = r.dark.pairs.find((p) => p.text === '--cds-alias-typography-color-500' && p.background === '--cds-alias-object-container-background');
  assert.ok(white.ratio > 13 && white.ratio < 13.2);
  assert.equal(black.text_source.file.endsWith('styles/module.tokens.css'), true);
});

test('a dark file that redefines none of the pair tokens leaves dark null', () => {
  const r = measureClarityThemes(files('[cds-theme~=dark] { --cds-other: 1px; }'));
  assert.equal(r.measurable, true);
  assert.equal(r.dark, null);
});

test('missing files or no background token are unread, not zero', () => {
  assert.deepEqual(measureClarityThemes([]), { measurable: false, light: null, dark: null });
  assert.equal(measureClarityThemes([{ path: 'styles/module.tokens.css', text: ':root { --cds-alias-typography-color-500: #000; }' }]).measurable, false);
});
