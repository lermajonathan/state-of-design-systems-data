import test from 'node:test';
import assert from 'node:assert/strict';
import { readBaseWebPalette, resolveBaseWebTheme, declareBaseWebPairs, measureBaseWebThemes } from '../scripts/lib/baseweb.mjs';

// Same shapes as the compiled CommonJS files in `baseui`: primitives as literals, a foundation file that points at them,
// and a semantic file whose entries point at the foundation or at the primitives.
const PRIM = `const primitiveColors = exports.default = {
  white: '#FFFFFF',
  gray50: '#F3F3F3',
  gray100: '#E8E8E8',
  gray700: '#5E5E5E',
  gray800: '#4B4B4B',
  black: '#000000',
  gray50Dark: '#161616',
  gray100Dark: '#292929',
  gray700Dark: '#ABABAB',
  gray800Dark: '#C4C4C4',
  gray900Dark: '#DEDEDE',
};`;
const FOUND_LIGHT = `exports.default = {
  primaryA: _tokens.primitiveLightColors.black,
  primaryB: _tokens.primitiveLightColors.white,
  accent: '#276EF1',
};`;
const FOUND_DARK = `exports.default = {
  primaryA: _tokens.primitiveDarkColors.gray900Dark,
  primaryB: _tokens.primitiveDarkColors.gray50Dark,
};`;
const SEM_LIGHT = `var _default = (foundation = x) => {
  const core = {
    // Background
    backgroundPrimary: foundation.primaryB,
    backgroundSecondary: _colorPrimitiveTokens.default.gray50,
    contentPrimary: foundation.primaryA,
    contentSecondary: _colorPrimitiveTokens.default.gray800,
    contentTertiary: _colorPrimitiveTokens.default.gray700,
    borderTransparent: (0, _util.hexToRgb)(foundation.primaryA, '0.08') || '',
  };`;
const SEM_DARK = `var _default = (foundation = x) => {
  const core = {
    backgroundPrimary: foundation.primaryB,
    backgroundSecondary: _colorPrimitiveTokens.primitiveDarkColors.gray100Dark,
    contentPrimary: foundation.primaryA,
    contentSecondary: _colorPrimitiveTokens.primitiveDarkColors.gray800Dark,
    contentTertiary: _colorPrimitiveTokens.primitiveDarkColors.gray700Dark,
  };`;
const pkg = (p) => `baseui@18.2.0/${p}`;
const files = (over = {}) => Object.entries({
  'tokens/color-primitive-tokens.js': PRIM,
  'themes/light-theme/color-foundation-tokens.js': FOUND_LIGHT,
  'themes/dark-theme/color-foundation-tokens.js': FOUND_DARK,
  'themes/light-theme/color-semantic-tokens.js': SEM_LIGHT,
  'themes/dark-theme/color-semantic-tokens.js': SEM_DARK,
  ...over,
}).map(([p, text]) => ({ path: pkg(p), text }));

test('primitives are read as literals, including the Dark variants', () => {
  const p = readBaseWebPalette(PRIM);
  assert.equal(p.gray50, '#F3F3F3');
  assert.equal(p.gray100Dark, '#292929');
});

test('a semantic entry resolves through the foundation file or straight to a primitive; anything else is left out', () => {
  const palette = readBaseWebPalette(PRIM);
  const light = resolveBaseWebTheme({ palette, foundation: FOUND_LIGHT, semantic: SEM_LIGHT });
  assert.equal(light.values.backgroundPrimary, '#FFFFFF');
  assert.equal(light.values.contentPrimary, '#000000');
  assert.equal(light.values.backgroundSecondary, '#F3F3F3');
  assert.equal(light.values.borderTransparent, undefined);
  assert.equal(light.lines.contentSecondary > 0, true);
  const dark = resolveBaseWebTheme({ palette, foundation: FOUND_DARK, semantic: SEM_DARK });
  assert.equal(dark.values.contentSecondary, '#C4C4C4');
});

test('base web rule: content primary, secondary and tertiary on background primary and secondary', () => {
  const pairs = declareBaseWebPairs(['contentPrimary', 'contentSecondary', 'contentTertiary', 'backgroundPrimary', 'backgroundSecondary', 'contentInversePrimary']);
  assert.deepEqual(pairs.map((p) => `${p.text}>${p.background}`), [
    'contentPrimary>backgroundPrimary', 'contentPrimary>backgroundSecondary',
    'contentSecondary>backgroundPrimary', 'contentSecondary>backgroundSecondary',
    'contentTertiary>backgroundPrimary', 'contentTertiary>backgroundSecondary']);
  assert.deepEqual(pairs.map((p) => p.background_role), ['page', 'surface', 'page', 'surface', 'page', 'surface']);
  assert.ok(pairs.every((p) => p.kind === 'text' && p.pair_rule === 'declared' && p.declared_via === 'name'));
  assert.deepEqual(declareBaseWebPairs(['contentPrimary']), []);
});

test('light and dark are measured from their own files', () => {
  const r = measureBaseWebThemes(files());
  assert.equal(r.measurable, true);
  assert.equal(r.light.pairs.length, 6);
  assert.equal(r.dark.pairs.length, 6);
  assert.equal(r.light.pairs.find((p) => p.text === 'contentPrimary' && p.background === 'backgroundPrimary').ratio, 21);
  assert.ok(r.dark.pairs.find((p) => p.text === 'contentPrimary' && p.background === 'backgroundPrimary').ratio > 1);
  assert.equal(r.light.pairs[0].text_source.file.endsWith('themes/light-theme/color-semantic-tokens.js'), true);
});

test('a missing file is unread, not zero', () => {
  assert.deepEqual(measureBaseWebThemes([]), { measurable: false, light: null, dark: null });
  const noDark = files({ 'themes/dark-theme/color-semantic-tokens.js': 'nothing here' });
  const r = measureBaseWebThemes(noDark);
  assert.equal(r.measurable, true);
  assert.equal(r.dark, null);
});
