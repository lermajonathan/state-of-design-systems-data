import test from 'node:test';
import assert from 'node:assert/strict';
import { declareDsfrPairs, measureDsfrThemes } from '../scripts/lib/dsfr.mjs';

// Same shapes as `dist/core/core.css` (light, on :root) and `dist/scheme/scheme.css` (dark, on :root[data-fr-theme=dark]) in @gouvfr/dsfr:
// the semantic names are aliases of colour tokens, and the dark file redefines the colour tokens, not the aliases.
const CORE = `:root {
  --grey-1000-50: #fff;
  --grey-975-75: #f6f6f6;
  --grey-200-850: #3a3a3a;
  --grey-50-1000: #161616;
  --grey-425-625: #666;
  --error-425-625: #ce0500;
  --background-default-grey: var(--grey-1000-50);
  --background-alt-grey: var(--grey-975-75);
  --text-default-grey: var(--grey-200-850);
  --text-title-grey: var(--grey-50-1000);
  --text-mention-grey: var(--grey-425-625);
  --text-default-error: var(--error-425-625);
  --text-disabled-grey: var(--grey-425-625);
  --text-action-high-blue-france: var(--grey-50-1000);
}`;
const SCHEME = `:root[data-fr-theme=dark] {
  --grey-1000-50: #161616;
  --grey-975-75: #1e1e1e;
  --grey-200-850: #cecece;
  --grey-50-1000: #fff;
  --grey-425-625: #929292;
  --error-425-625: #ff9575;
}`;
const files = (scheme = SCHEME) => [
  { path: '@gouvfr/dsfr@1.15.4/dist/core/core.css', text: CORE },
  { path: '@gouvfr/dsfr@1.15.4/dist/scheme/scheme.css', text: scheme },
];

test('dsfr rule: text tones on the default and alt backgrounds; disabled text is left out', () => {
  const names = ['--background-default-grey', '--background-alt-grey', '--background-contrast-grey', '--text-default-grey', '--text-title-grey', '--text-label-grey',
    '--text-mention-grey', '--text-action-high-blue-france', '--text-default-error', '--text-default-success', '--text-default-info', '--text-default-warning', '--text-disabled-grey'];
  const pairs = declareDsfrPairs(names);
  assert.equal(pairs.length, 18);
  assert.deepEqual([...new Set(pairs.map((p) => p.text.replace('--text-', '')))], ['default-grey', 'title-grey', 'label-grey', 'mention-grey', 'action-high-blue-france', 'default-error', 'default-success', 'default-info', 'default-warning']);
  assert.deepEqual([...new Set(pairs.map((p) => `${p.background}:${p.background_role}`))], ['--background-default-grey:page', '--background-alt-grey:surface']);
  assert.ok(pairs.every((p) => p.kind === 'text' && p.pair_rule === 'declared' && p.declared_via === 'name'));
  assert.deepEqual(declareDsfrPairs(['--text-default-grey']), []);
});

test('light from core.css, dark from the colour tokens the scheme file redefines', () => {
  const r = measureDsfrThemes(files());
  assert.equal(r.measurable, true);
  assert.equal(r.light.pairs.length, 10);
  assert.equal(r.dark.pairs.length, 10);
  const lightText = r.light.pairs.find((p) => p.text === '--text-default-grey' && p.background === '--background-default-grey');
  assert.ok(lightText.ratio > 11.3 && lightText.ratio < 11.5);
  const darkText = r.dark.pairs.find((p) => p.text === '--text-default-grey' && p.background === '--background-default-grey');
  assert.ok(darkText.ratio > 11.4 && darkText.ratio < 11.6);
  assert.equal(lightText.text_source.file.endsWith('dist/core/core.css'), true);
});

test('a scheme file that redefines nothing leaves dark null', () => {
  const r = measureDsfrThemes(files(':root[data-fr-theme=dark] { --shadow-color: red; }'));
  assert.equal(r.measurable, true);
  assert.equal(r.dark, null);
});

test('missing core file or no background token is unread, not zero', () => {
  assert.deepEqual(measureDsfrThemes([]), { measurable: false, light: null, dark: null });
  assert.equal(measureDsfrThemes([{ path: 'dist/core/core.css', text: ':root { --text-default-grey: #000; }' }]).measurable, false);
});
