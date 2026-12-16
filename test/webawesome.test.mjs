import test from 'node:test';
import assert from 'node:assert/strict';
import { readWebAwesomeTokens, declareWebAwesomePairs, measureWebAwesomeThemes } from '../scripts/lib/webawesome.mjs';

// Same shape as `dist/styles` in @awesome.me/webawesome: a palette of hex values with trailing oklch comments, variants that point the semantic
// names at a palette (the default selector is `:where(:root)`, the others are classes), and a theme with a light block and a dark block.
const PALETTE = `@layer wa-color-palette {
  :where(:root),
  .wa-palette-default {
    --wa-color-gray-95: #f1f2f3 /* oklch(96.067% 0.00172 247.84) */;
    --wa-color-gray-40: #545868 /* oklch(46.281% 0.02644 274.26) */;
    --wa-color-gray-10: #1b1d26 /* oklch(23.277% 0.01762 275.14) */;
    --wa-color-gray-05: #101219 /* oklch(18.342% 0.01472 272.42) */;
    --wa-color-gray-60: #9194a2 /* oklch(66.863% 0.02088 276.18) */;
    --wa-color-gray-90: #e0e2e7 /* oklch(91% 0.01 270) */;
    --wa-color-blue-40: #0053c0 /* oklch(48% 0.19 258) */;
    --wa-color-blue-70: #6fa2ff /* oklch(73% 0.15 258) */;
    --wa-color-blue-50: #0071ec /* oklch(55% 0.2 258) */;
    --wa-color-blue-95: #eef4ff /* oklch(96% 0.02 258) */;
  }
}`;
const NEUTRAL = `@layer wa-color-variant {
  :where(:root), /* default */
  .wa-neutral-gray {
    --wa-color-neutral-95: var(--wa-color-gray-95);
    --wa-color-neutral-90: var(--wa-color-gray-90);
    --wa-color-neutral-60: var(--wa-color-gray-60);
    --wa-color-neutral-40: var(--wa-color-gray-40);
    --wa-color-neutral-10: var(--wa-color-gray-10);
    --wa-color-neutral-05: var(--wa-color-gray-05);
  }
  .wa-neutral-blue {
    --wa-color-neutral-10: #ff0000;
  }
}`;
const BRAND = `@layer wa-color-variant {
  :where(:root), /* default */
  .wa-brand-blue {
    --wa-color-brand-95: var(--wa-color-blue-95);
    --wa-color-brand-70: var(--wa-color-blue-70);
    --wa-color-brand-50: var(--wa-color-blue-50);
    --wa-color-brand-40: var(--wa-color-blue-40);
  }
}`;
const THEME = `@layer wa-theme {
  :where(:root),
  .wa-theme-default,
  .wa-light,
  .wa-dark .wa-invert {
    color-scheme: light;
    --wa-color-surface-raised: white;
    --wa-color-surface-default: white;
    --wa-color-surface-lowered: var(--wa-color-neutral-95);
    --wa-color-text-normal: var(--wa-color-neutral-10);
    --wa-color-text-quiet: var(--wa-color-neutral-40);
    --wa-color-text-link: var(--wa-color-brand-40);
    --wa-color-brand-fill-quiet: var(--wa-color-brand-95);
    --wa-color-brand-fill-loud: var(--wa-color-brand-50);
    --wa-color-brand-on-quiet: var(--wa-color-brand-40);
    --wa-color-brand-on-loud: white;
  }
  .wa-dark,
  .wa-invert {
    color-scheme: dark;
    --wa-color-surface-raised: var(--wa-color-neutral-10);
    --wa-color-surface-default: var(--wa-color-neutral-05);
    --wa-color-surface-lowered: color-mix(in oklab, var(--wa-color-surface-default), black 20%);
    --wa-color-text-normal: var(--wa-color-neutral-95);
    --wa-color-text-quiet: var(--wa-color-neutral-60);
    --wa-color-text-link: var(--wa-color-brand-70);
    --wa-color-brand-fill-quiet: var(--wa-color-brand-40);
    --wa-color-brand-fill-loud: var(--wa-color-brand-50);
    --wa-color-brand-on-quiet: var(--wa-color-brand-95);
    --wa-color-brand-on-loud: white;
  }
}`;
const files = (parts = {}) => {
  const all = {
    'dist/styles/color/palettes/default.css': PALETTE,
    'dist/styles/color/variants/neutral.css': NEUTRAL,
    'dist/styles/color/variants/brand.css': BRAND,
    'dist/styles/themes/default.css': THEME,
    ...parts,
  };
  return Object.entries(all).filter(([, text]) => text !== undefined).map(([path, text]) => ({ path, text }));
};

test('tokens are read per mode: default palette and variants only, trailing comments dropped, var() chains and the white literal resolved', () => {
  const light = readWebAwesomeTokens(files(), 'light');
  const dark = readWebAwesomeTokens(files(), 'dark');
  assert.equal(light['--wa-color-text-normal'].value, '#1b1d26');
  assert.equal(light['--wa-color-surface-default'].value, '#ffffff');
  assert.equal(light['--wa-color-brand-on-loud'].value, '#ffffff');
  assert.equal(dark['--wa-color-text-normal'].value, '#f1f2f3');
  assert.equal(dark['--wa-color-surface-default'].value, '#101219');
  assert.notEqual(light['--wa-color-text-normal'].value, '#ff0000', 'the .wa-neutral-blue variant is not the default');
  assert.equal(dark['--wa-color-surface-lowered'], undefined, 'a color-mix() is not a plain colour');
  assert.equal(light['--wa-color-text-normal'].source.file, 'dist/styles/themes/default.css');
  assert.equal(typeof light['--wa-color-text-normal'].source.line, 'number');
});

test('web awesome rule: text on the default and raised surfaces, and the on-X on fill-X pairs the system names for each variant', () => {
  const names = ['text-normal', 'text-quiet', 'text-link', 'surface-default', 'surface-raised', 'surface-lowered', 'brand-on-quiet', 'brand-fill-quiet', 'brand-on-normal', 'brand-fill-normal', 'brand-on-loud', 'brand-fill-loud', 'danger-on-loud', 'danger-fill-loud'].map((n) => `--wa-color-${n}`);
  const pairs = declareWebAwesomePairs(names);
  assert.equal(pairs.length, 6 + 3 + 1);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.ok(!pairs.some((p) => /lowered/.test(p.background)));
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === '--wa-color-surface-default').map((p) => p.background_role))], ['page']);
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === '--wa-color-brand-fill-loud').map((p) => p.background_role))], ['emphasis']);
});

test('measured in light and dark from the default theme, palette and variants', () => {
  const result = measureWebAwesomeThemes(files());
  assert.equal(result.measurable, true);
  assert.equal(result.light.pairs.length, 6 + 2);
  assert.equal(result.dark.pairs.length, 6 + 2);
  const light = result.light.pairs.find((p) => p.text === '--wa-color-text-normal' && p.background === '--wa-color-surface-default');
  assert.ok(light.ratio > 16 && light.ratio < 17, `ratio ${light.ratio}`);
  const loud = result.light.pairs.find((p) => p.text === '--wa-color-brand-on-loud');
  assert.ok(loud.ratio > 4.5 && loud.ratio < 5.5, `ratio ${loud.ratio}`);
  assert.equal(loud.text_source.file, 'dist/styles/themes/default.css');
  const dark = result.dark.pairs.find((p) => p.text === '--wa-color-text-normal' && p.background === '--wa-color-surface-default');
  assert.ok(dark.ratio > 15, `ratio ${dark.ratio}`);
});

test('no theme file or no palette: not measurable', () => {
  assert.deepEqual(measureWebAwesomeThemes([]), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureWebAwesomeThemes(files({ 'dist/styles/themes/default.css': undefined })), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureWebAwesomeThemes(files({ 'dist/styles/color/palettes/default.css': undefined, 'dist/styles/color/variants/neutral.css': undefined, 'dist/styles/color/variants/brand.css': undefined })), { measurable: false, light: null, dark: null });
});
