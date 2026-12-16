import test from 'node:test';
import assert from 'node:assert/strict';
import { readWixTokens, declareWixPairs, measureWixTheme } from '../scripts/lib/wix.mjs';

// Same shape as `dist/statics/tokens-default.global.css` in @wix/design-system: a banner comment, then one minified rule with every token.
const DEFAULT = `/*! @wix/design-system v1.350.0 */
:root, .wds-tokens{--wds-theme-version:"1.350.0";--wds-space-100:6px;--wds-color-blue-100:#116dff;--wds-color-ink-100:#000624;--wds-color-ink-70:#44485f;--wds-color-white:#ffffff;--wds-color-sky-10:#e7f0ff;--wds-color-text-standard-primary:var(--wds-color-ink-100);--wds-color-text-standard-secondary:var(--wds-color-ink-70);--wds-color-text-standard-primary-light:#ffffff;--wds-color-text-disabled:#bbb;--wds-color-text-primary:var(--wds-color-blue-100);--wds-color-fill-surface-default:var(--wds-color-white);--wds-color-fill-surface-raised:#ffffff;--wds-color-fill-surface-standard:var(--wds-color-sky-10);--wds-color-fill-surface-overlay:rgba(0,6,36,0.5);}
`;
const DARK = `:root, .wds-tokens{--wds-color-text-standard-primary:#FFFFFF;--wds-color-text-standard-secondary:#D4D3D2;--wds-color-fill-surface-default:#212122;--wds-color-fill-surface-standard:#2D354E;}`;
const files = (parts = {}) => Object.entries({ 'dist/statics/tokens-default.global.css': DEFAULT, ...parts }).filter(([, t]) => t !== undefined).map(([path, text]) => ({ path, text }));

test('tokens are read from the minified rule with var() chains resolved and the banner ignored', () => {
  const t = readWixTokens(DEFAULT);
  assert.equal(t['--wds-color-text-standard-primary'].value, '#000624');
  assert.equal(t['--wds-color-fill-surface-standard'].value, '#e7f0ff');
  assert.equal(t['--wds-color-fill-surface-raised'].value, '#ffffff');
  assert.equal(t['--wds-color-text-primary'].value, '#116dff');
  assert.equal(typeof t['--wds-color-text-standard-primary'].line, 'number');
});

test('wix rule: standard primary and secondary text on the default (page) and standard (surface) fills; status, light and disabled text are left out', () => {
  const pairs = declareWixPairs(Object.keys(readWixTokens(DEFAULT)));
  assert.equal(pairs.length, 4);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.ok(!pairs.some((p) => /light|disabled|destructive|success|warning|urgent/.test(p.text) || /overlay|raised|sunken/.test(p.background)));
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === '--wds-color-fill-surface-default').map((p) => p.background_role))], ['page']);
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === '--wds-color-fill-surface-standard').map((p) => p.background_role))], ['surface']);
});

test('measured in light from the default theme only; dark is null because the public theme has none', () => {
  const result = measureWixTheme(files({ 'dist/statics/tokens-bm-dark.global.css': DARK }));
  assert.equal(result.measurable, true);
  assert.equal(result.light.pairs.length, 4);
  assert.equal(result.dark, null);
  const primary = result.light.pairs.find((p) => p.text === '--wds-color-text-standard-primary' && p.background === '--wds-color-fill-surface-default');
  assert.ok(primary.ratio > 19.9 && primary.ratio < 20, `ratio ${primary.ratio}`);
  assert.equal(primary.text_source.file, 'dist/statics/tokens-default.global.css');
  const secondary = result.light.pairs.find((p) => p.text === '--wds-color-text-standard-secondary' && p.background === '--wds-color-fill-surface-standard');
  assert.ok(secondary.ratio > 7.8 && secondary.ratio < 7.9, `ratio ${secondary.ratio}`);
});

test('no default theme file: not measurable, even with another theme present', () => {
  assert.deepEqual(measureWixTheme([]), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureWixTheme(files({ 'dist/statics/tokens-default.global.css': undefined, 'dist/statics/tokens-bm-light.global.css': DEFAULT })), { measurable: false, light: null, dark: null });
});
