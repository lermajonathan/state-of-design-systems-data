import test from 'node:test';
import assert from 'node:assert/strict';
import { readPajamasTokens, declarePajamasPairs, measurePajamasThemes } from '../scripts/lib/pajamas.mjs';

// Same shape as `src/tokens/build/css/tokens.css` and `tokens.dark.css` in @gitlab/ui: custom properties with `var()` references and trailing doc comments.
const LIGHT = `/**
 * Do not edit directly, this file was auto-generated.
 */

:root, .gl-light-scope {
  --gl-color-neutral-0: #ffffff;
  --gl-color-neutral-10: #fbfafd;
  --gl-color-neutral-600: #626168;
  --gl-color-neutral-800: #3a383f;
  --gl-color-blue-700: #1f5cb8;
  --gl-color-orange-600: #b24800;
  --gl-color-red-600: #c91c00;
  --gl-color-green-600: #217645;
  --gl-background-color-default: var(--gl-color-neutral-0); /** Used for the default background color. */
  --gl-background-color-subtle: var(--gl-color-neutral-10); /** Used to slightly differentiate. */
  --gl-background-color-overlay: rgba(0, 0, 0, 0.64); /** Overlay. */
  --gl-text-color-default: var(--gl-color-neutral-800); /** Default text. */
  --gl-text-color-subtle: var(--gl-color-neutral-600); /** Supplemental text. */
  --gl-text-color-strong: var(--gl-color-neutral-800);
  --gl-text-color-link: var(--gl-color-blue-700);
  --gl-text-color-warning: var(--gl-color-orange-600);
  --gl-text-color-danger: var(--gl-color-red-600);
  --gl-text-color-success: var(--gl-color-green-600);
  --gl-text-color-disabled: var(--gl-color-neutral-600);
  --gl-text-color-heading: var(--gl-color-neutral-800);
}`;
const DARK = `:root.gl-dark, .gl-dark-scope {
  --gl-color-neutral-0: #ffffff;
  --gl-color-neutral-50: #ececef;
  --gl-color-neutral-900: #28272d;
  --gl-color-neutral-950: #1f1e24;
  --gl-color-blue-200: #9dc7f1;
  --gl-color-orange-300: #e9be74;
  --gl-color-red-300: #fd9d8f;
  --gl-color-green-300: #91d4a8;
  --gl-background-color-default: var(--gl-color-neutral-950);
  --gl-background-color-subtle: var(--gl-color-neutral-900);
  --gl-text-color-default: var(--gl-color-neutral-50);
  --gl-text-color-subtle: var(--gl-color-neutral-50);
  --gl-text-color-strong: var(--gl-color-neutral-0);
  --gl-text-color-link: var(--gl-color-blue-200);
  --gl-text-color-warning: var(--gl-color-orange-300);
  --gl-text-color-danger: var(--gl-color-red-300);
  --gl-text-color-success: var(--gl-color-green-300);
}`;
const files = (light = LIGHT, dark = DARK) => [
  { path: 'src/tokens/build/css/tokens.css', text: light },
  { path: 'src/tokens/build/css/tokens.dark.css', text: dark },
];

test('custom properties are read per file, var() chains resolved, trailing doc comments ignored', () => {
  const t = readPajamasTokens(LIGHT);
  assert.equal(t['--gl-background-color-default'].value, '#ffffff');
  assert.equal(t['--gl-text-color-link'].value, '#1f5cb8');
  assert.equal(t['--gl-background-color-overlay'].value, 'rgba(0, 0, 0, 0.64)');
  assert.equal(typeof t['--gl-text-color-default'].line, 'number');
});

test('pajamas rule: seven text tokens on the default (page) and subtle (surface) backgrounds; disabled, heading and overlay are left out', () => {
  const pairs = declarePajamasPairs(Object.keys(readPajamasTokens(LIGHT)));
  assert.equal(pairs.length, 14);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.ok(!pairs.some((p) => /disabled|heading/.test(p.text) || /overlay/.test(p.background)));
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === '--gl-background-color-default').map((p) => p.background_role))], ['page']);
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === '--gl-background-color-subtle').map((p) => p.background_role))], ['surface']);
});

test('measured in light and in dark from their own files', () => {
  const result = measurePajamasThemes(files());
  assert.equal(result.measurable, true);
  assert.equal(result.light.pairs.length, 14);
  assert.equal(result.dark.pairs.length, 14);
  const light = result.light.pairs.find((p) => p.text === '--gl-text-color-default' && p.background === '--gl-background-color-default');
  assert.ok(light.ratio > 11 && light.ratio < 12, `ratio ${light.ratio}`);
  assert.equal(light.text_source.file, 'src/tokens/build/css/tokens.css');
  assert.equal(typeof light.text_source.line, 'number');
  const dark = result.dark.pairs.find((p) => p.text === '--gl-text-color-strong' && p.background === '--gl-background-color-default');
  assert.equal(dark.text_source.file, 'src/tokens/build/css/tokens.dark.css');
  assert.ok(dark.ratio > 15, `ratio ${dark.ratio}`);
});

test('light file only: light measured, dark null; no light file: not measurable', () => {
  const lightOnly = measurePajamasThemes(files().slice(0, 1));
  assert.equal(lightOnly.measurable, true);
  assert.equal(lightOnly.dark, null);
  assert.deepEqual(measurePajamasThemes(files().slice(1)), { measurable: false, light: null, dark: null });
  assert.deepEqual(measurePajamasThemes([]), { measurable: false, light: null, dark: null });
});
