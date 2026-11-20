import test from 'node:test';
import assert from 'node:assert/strict';
import { readZendeskTokens, declareZendeskPairs, measureZendeskTheme } from '../scripts/lib/zendesk.mjs';

// Same shape as `dist/esm/elements/palette/index.js` and `theme/index.js` in @zendeskgarden/react-theming: JavaScript object literals with hex palettes
// and light and dark variables written as `hue.shade` references (`neutralHue.900`, `palette.white`).
const PALETTE = `const PALETTE = {
  black: '#000',
  white: '#fff',
  product: {
    support: '#00a656'
  },
  grey: {
    100: '#f8f9f9',
    300: '#d8dcde',
    700: '#5c6970',
    900: '#293239',
    1000: '#1c2227',
    1100: '#151a1e'
  },
  blue: {
    700: '#1f73b7',
    600: '#2694d6'
  },
  green: {
    100: '#eff8f0',
    700: '#038153',
    900: '#0b3b29',
    300: '#addfb0',
    1000: '#06271a',
    600: '#2d9b5a'
  }
};
export { PALETTE as default };`;
const THEME = `const colors = {
  primaryHue: 'blue',
  dangerHue: 'red',
  warningHue: 'yellow',
  successHue: 'green',
  neutralHue: 'grey',
  variables: {
    dark: {
      background: {
        default: 'neutralHue.1100',
        raised: 'neutralHue.1000',
        emphasis: 'neutralHue.700',
        primaryEmphasis: 'primaryHue.600',
        successEmphasis: 'successHue.600',
        success: 'successHue.1000',
        disabled: 'rgba(white, 100)'
      },
      foreground: {
        default: 'neutralHue.300',
        subtle: 'neutralHue.700',
        onEmphasis: 'neutralHue.1100',
        successEmphasis: 'successHue.300'
      }
    },
    light: {
      background: {
        default: 'palette.white',
        raised: 'palette.white',
        emphasis: 'neutralHue.700',
        primaryEmphasis: 'primaryHue.700',
        successEmphasis: 'successHue.700',
        success: 'successHue.100'
      },
      foreground: {
        default: 'neutralHue.900',
        subtle: 'neutralHue.700',
        onEmphasis: 'palette.white',
        successEmphasis: 'successHue.900'
      }
    }
  }
};
export { colors as default };`;
const files = (parts = {}) => Object.entries({ 'dist/esm/elements/palette/index.js': PALETTE, 'dist/esm/elements/theme/index.js': THEME, ...parts }).filter(([, t]) => t !== undefined).map(([path, text]) => ({ path, text }));

test('variables are read per mode: hue references resolved through the theme hues and the palette, rgba() values left out', () => {
  const light = readZendeskTokens(files(), 'light');
  const dark = readZendeskTokens(files(), 'dark');
  assert.equal(light['foreground.default'].value, '#293239');
  assert.equal(light['background.default'].value, '#fff');
  assert.equal(light['background.primaryEmphasis'].value, '#1f73b7');
  assert.equal(dark['foreground.default'].value, '#d8dcde');
  assert.equal(dark['background.default'].value, '#151a1e');
  assert.equal(dark['background.disabled'], undefined);
  assert.equal(light['foreground.default'].source.file, 'dist/esm/elements/theme/index.js');
  assert.equal(typeof light['foreground.default'].source.line, 'number');
  assert.ok(dark['foreground.default'].source.line < light['foreground.default'].source.line);
});

test('garden rule: base text on default and raised, onEmphasis on the emphasis fills, and status emphasis text on its status background; coloured text is left out', () => {
  const names = Object.keys(readZendeskTokens(files(), 'light'));
  const pairs = declareZendeskPairs([...names, 'foreground.primary', 'foreground.danger', 'background.emphasis']);
  assert.equal(pairs.length, 4 + 3 + 1);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.ok(!pairs.some((p) => /primary$|danger$|disabled/.test(p.text)));
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === 'background.default').map((p) => p.background_role))], ['page']);
  assert.deepEqual([...new Set(pairs.filter((p) => p.text === 'foreground.onEmphasis').map((p) => p.background_role))], ['emphasis']);
  assert.deepEqual(pairs.filter((p) => p.text === 'foreground.successEmphasis').map((p) => p.background), ['background.success']);
});

test('measured in light and dark from the palette and theme files', () => {
  const result = measureZendeskTheme(files());
  assert.equal(result.measurable, true);
  assert.equal(result.light.pairs.length, 4 + 3 + 1);
  assert.equal(result.dark.pairs.length, 4 + 3 + 1);
  const base = result.light.pairs.find((p) => p.text === 'foreground.default' && p.background === 'background.default');
  assert.ok(base.ratio > 13 && base.ratio < 13.1, `ratio ${base.ratio}`);
  const blue = result.light.pairs.find((p) => p.text === 'foreground.onEmphasis' && p.background === 'background.primaryEmphasis');
  assert.ok(blue.ratio >= 5 && blue.ratio < 5.1, `ratio ${blue.ratio}`);
  const dark = result.dark.pairs.find((p) => p.text === 'foreground.default' && p.background === 'background.default');
  assert.ok(dark.ratio > 12.6 && dark.ratio < 12.7, `ratio ${dark.ratio}`);
});

test('no palette or no theme file: not measurable', () => {
  assert.deepEqual(measureZendeskTheme([]), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureZendeskTheme(files({ 'dist/esm/elements/palette/index.js': undefined })), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureZendeskTheme(files({ 'dist/esm/elements/theme/index.js': undefined })), { measurable: false, light: null, dark: null });
});
