import test from 'node:test';
import assert from 'node:assert/strict';
import { readOrbitPalette, resolveOrbitColors, declareOrbitPairs, measureOrbitTheme } from '../scripts/lib/orbit.mjs';

// Same shape as `dist/index.js` in @kiwicom/orbit-design-tokens: palette literals, then tokens that point at `foundation2.palette.<scale>.<tone>`.
const JS = `import { parseToRgba, guard, rgba } from 'color2k';

// src/js/defaultFoundation.ts
var blue = {
  dark: "#005AA3",
  normal: "#0070C8"
};
var cloud = {
  dark: "#BAC7D5",
  light: "#F5F7F9",
  normal: "#E8EDF1"
};
var green = { dark: "#296B33", normal: "#048724" };
var ink = {
  dark: "#252A31",
  normal: "#4F5E71"
};
var orange = { dark: "#8A4500", normal: "#B36200" };
var product = { dark: "#007061", normal: "#00A991" };
var red = { dark: "#970C0C", normal: "#D21C1C" };
var white = { normal: "#FFFFFF", normalActive: "#E7ECF1" };
var palette = { blue, cloud, green, ink, orange, product, red, white };

// src/js/createTokens.ts
var createTokens = (foundation2) => ({
  alertColorTextCritical: foundation2.palette.red.dark,
  paletteCloudLight: foundation2.palette.cloud.light,
  paletteWhite: foundation2.palette.white.normal,
  textPrimaryBackground: transparentColor_default(foundation2.palette.ink.dark, 10),
  textPrimaryForeground: foundation2.palette.ink.dark,
  textSecondaryForeground: foundation2.palette.ink.normal,
  textInfoForeground: foundation2.palette.blue.normal,
  textSuccessForeground: foundation2.palette.green.normal,
  textWarningForeground: foundation2.palette.orange.normal,
  textCriticalForeground: foundation2.palette.red.normal,
  textLinkPrimaryForeground: foundation2.palette.product.dark,
  textLinkPrimaryForegroundHover: foundation2.palette.product.dark,
  textLinkSecondaryForeground: foundation2.palette.ink.dark,
  textWhiteForeground: foundation2.palette.white.normal
});
var createTokens_default = createTokens;`;
const file = (text = JS) => ({ path: '@kiwicom/orbit-design-tokens@11.0.0/dist/index.js', text });

test('palette literals are read as data, one scale per variable', () => {
  const palette = readOrbitPalette(JS);
  assert.equal(palette.ink.dark, '#252A31');
  assert.equal(palette.cloud.light, '#F5F7F9');
  assert.equal(palette.white.normal, '#FFFFFF');
  assert.equal(palette.green.normal, '#048724');
});

test('tokens that point at the palette resolve to colours; transparent helpers are left out', () => {
  const colors = resolveOrbitColors(JS);
  assert.equal(colors.textPrimaryForeground, '#252A31');
  assert.equal(colors.paletteWhite, '#FFFFFF');
  assert.equal(colors.paletteCloudLight, '#F5F7F9');
  assert.equal(colors.textPrimaryBackground, undefined);
});

test('orbit rule: eight text tokens on paletteWhite (surface) and paletteCloudLight (page); hover, white and alert tokens are left out', () => {
  const pairs = declareOrbitPairs(Object.keys(resolveOrbitColors(JS)));
  assert.equal(pairs.length, 16);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.deepEqual([...new Set(pairs.map((p) => p.text))].sort(), ['textCriticalForeground', 'textInfoForeground', 'textLinkPrimaryForeground', 'textLinkSecondaryForeground', 'textPrimaryForeground', 'textSecondaryForeground', 'textSuccessForeground', 'textWarningForeground']);
  assert.deepEqual(pairs.filter((p) => p.background === 'paletteWhite').map((p) => p.background_role).filter((v, i, a) => a.indexOf(v) === i), ['surface']);
  assert.deepEqual(pairs.filter((p) => p.background === 'paletteCloudLight').map((p) => p.background_role).filter((v, i, a) => a.indexOf(v) === i), ['page']);
});

test('measured: light only, 16 pairs, ratios from the real hex values', () => {
  const result = measureOrbitTheme([file()]);
  assert.equal(result.measurable, true);
  assert.equal(result.dark, null);
  assert.equal(result.light.pairs.length, 16);
  const row = result.light.pairs.find((p) => p.text === 'textPrimaryForeground' && p.background === 'paletteWhite');
  assert.ok(row.ratio > 14.4 && row.ratio < 14.5, `ratio ${row.ratio}`);
  const green = result.light.pairs.find((p) => p.text === 'textSuccessForeground' && p.background === 'paletteCloudLight');
  assert.ok(green.ratio < 4.5, `ratio ${green.ratio}`);
});

test('file missing or no pair: not measurable instead of guessing', () => {
  assert.deepEqual(measureOrbitTheme([]), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureOrbitTheme([file('var x = 1;')]), { measurable: false, light: null, dark: null });
});
