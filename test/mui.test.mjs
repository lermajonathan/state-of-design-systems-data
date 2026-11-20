import test from 'node:test';
import assert from 'node:assert/strict';
import { readMuiScales, resolveMuiColors, declareMuiPairs, measureMuiThemes } from '../scripts/lib/mui.mjs';

// Same shapes as `colors/<name>.js` and `styles/createPalette.js` in @mui/material (compiled CommonJS, comments included).
const scale = (name, entries) => `"use strict";
exports.default = void 0;
/** ![${name} 50](https://mui.com/static/colors-preview/${name}-50-24x24.png) */
const ${name} = {
${entries.map(([k, v]) => `  /**\n   * Preview: ![${name} ${k}](x.png)\n   */\n  ${k}: '${v}'`).join(',\n')}
};
var _default = exports.default = ${name};`;
const COLORS = [
  ['common', [['black', '#000'], ['white', '#fff']]],
  ['blue', [[200, '#90caf9'], [700, '#1976d2']]],
  ['purple', [[200, '#ce93d8'], [500, '#9c27b0']]],
  ['red', [[200, '#ef9a9a'], [700, '#d32f2f']]],
  ['lightBlue', [[200, '#81d4fa'], [700, '#0288d1']]],
  ['green', [[200, '#a5d6a7'], [800, '#2e7d32']]],
  ['orange', [[200, '#ffcc80'], [800, '#ef6c00']]],
];
const PALETTE = `"use strict";
var _common = _interopRequireDefault(require("../colors/common"));
var _blue = _interopRequireDefault(require("../colors/blue"));
var _purple = _interopRequireDefault(require("../colors/purple"));
var _red = _interopRequireDefault(require("../colors/red"));
var _orange = _interopRequireDefault(require("../colors/orange"));
var _lightBlue = _interopRequireDefault(require("../colors/lightBlue"));
var _green = _interopRequireDefault(require("../colors/green"));
function getLight() {
  return {
    text: {
      primary: 'rgba(0, 0, 0, 0.87)',
      secondary: 'rgba(0, 0, 0, 0.6)',
      disabled: 'rgba(0, 0, 0, 0.38)'
    },
    divider: 'rgba(0, 0, 0, 0.12)',
    background: {
      paper: _common.default.white,
      default: _common.default.white
    }
  };
}
const light = exports.light = getLight();
function getDark() {
  return {
    text: {
      primary: _common.default.white,
      secondary: 'rgba(255, 255, 255, 0.7)',
      disabled: 'rgba(255, 255, 255, 0.5)'
    },
    background: {
      paper: '#121212',
      default: '#121212'
    }
  };
}
const dark = exports.dark = getDark();
function getDefaultPrimary(mode = 'light') {
  if (mode === 'dark') {
    return {
      main: _blue.default[200],
      light: _blue.default[50]
    };
  }
  return {
    main: _blue.default[700],
    light: _blue.default[400]
  };
}
function getDefaultSecondary(mode = 'light') {
  if (mode === 'dark') {
    return { main: _purple.default[200] };
  }
  return { main: _purple.default[500] };
}
function getDefaultError(mode = 'light') {
  if (mode === 'dark') {
    return { main: _red.default[200] };
  }
  return { main: _red.default[700] };
}
function getDefaultInfo(mode = 'light') {
  if (mode === 'dark') {
    return { main: _lightBlue.default[200] };
  }
  return { main: _lightBlue.default[700] };
}
function getDefaultSuccess(mode = 'light') {
  if (mode === 'dark') {
    return { main: _green.default[200] };
  }
  return { main: _green.default[800] };
}
function getDefaultWarning(mode = 'light') {
  if (mode === 'dark') {
    return { main: _orange.default[200] };
  }
  return { main: _orange.default[800] };
}
function createPalette(palette) {}`;
const files = (palette = PALETTE) => [
  { path: '@mui/material@9.5.0/styles/createPalette.js', text: palette },
  ...COLORS.map(([name, entries]) => ({ path: `@mui/material@9.5.0/colors/${name}.js`, text: scale(name, entries) })),
];

test('colour scales are read as data, with numeric and named keys, ignoring the comment links', () => {
  const scales = readMuiScales(files());
  assert.equal(scales.blue[700], '#1976d2');
  assert.equal(scales.common.white, '#fff');
  assert.equal(scales.lightBlue[200], '#81d4fa');
});

test('light mode: translucent text, white surfaces and the light mains', () => {
  const light = resolveMuiColors(files(), 'light');
  assert.equal(light['text.primary'], 'rgba(0, 0, 0, 0.87)');
  assert.equal(light['text.secondary'], 'rgba(0, 0, 0, 0.6)');
  assert.equal(light['background.default'], '#fff');
  assert.equal(light['background.paper'], '#fff');
  assert.equal(light['primary.main'], '#1976d2');
  assert.equal(light['warning.main'], '#ef6c00');
});

test('dark mode: white text, #121212 surfaces and the dark mains', () => {
  const dark = resolveMuiColors(files(), 'dark');
  assert.equal(dark['text.primary'], '#fff');
  assert.equal(dark['background.default'], '#121212');
  assert.equal(dark['primary.main'], '#90caf9');
  assert.equal(dark['success.main'], '#a5d6a7');
});

test('pairs: text and the six mains on the page and the surface; disabled text is not a pair', () => {
  const names = ['text.primary', 'text.secondary', 'text.disabled', 'primary.main', 'secondary.main', 'error.main', 'info.main', 'success.main', 'warning.main', 'background.default', 'background.paper'];
  const pairs = declareMuiPairs(names);
  assert.equal(pairs.length, 16);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.ok(!pairs.some((p) => p.text === 'text.disabled'));
  assert.deepEqual([...new Set(pairs.map((p) => p.background_role))].sort(), ['page', 'surface']);
});

test('translucent text is composited on the background before measuring', () => {
  const result = measureMuiThemes(files());
  assert.equal(result.measurable, true);
  const row = result.light.pairs.find((p) => p.text === 'text.primary' && p.background === 'background.default');
  // rgba(0,0,0,.87) on white = #212121: 16.1 (floored to 2 decimals)
  assert.ok(row.ratio > 15.9 && row.ratio < 16.2, `ratio ${row.ratio}`);
  assert.equal(result.light.pairs.length, 16);
  assert.equal(result.dark.pairs.length, 16);
});

test('files missing: not measurable instead of guessing', () => {
  assert.deepEqual(measureMuiThemes(files().slice(1)), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureMuiThemes([]), { measurable: false, light: null, dark: null });
});
