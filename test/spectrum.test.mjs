import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSpectrumToken, declareSpectrumPairs, measureSpectrumThemes } from '../scripts/lib/spectrum.mjs';

// Same shapes as `dist/json/variables.json` in @adobe/spectrum-tokens: a leaf has `value`; a token has `sets` per colour theme
// (light, dark, wireframe), and a set may itself be a token with its own per-theme `sets` (the colour stop it points at).
const leaf = (light, dark, wireframe = 'rgb(1, 2, 3)') => ({
  ref: '{x}',
  sets: { light: { value: light, uuid: 'u1' }, dark: { value: dark, uuid: 'u2' }, wireframe: { value: wireframe, uuid: 'u3' } },
});
const stop = (light, dark) => leaf(light, dark);
const variables = {
  'heading-color': leaf('rgb(19, 19, 19)', 'rgb(242, 242, 242)'),
  'body-color': leaf('rgb(41, 41, 41)', 'rgb(219, 219, 219)'),
  'neutral-subdued-content-color-default': leaf('rgb(80, 80, 80)', 'rgb(175, 175, 175)'),
  'accent-content-color-default': leaf('rgb(59, 99, 251)', 'rgb(86, 129, 255)'),
  'negative-content-color-default': leaf('rgb(215, 50, 32)', 'rgb(252, 67, 46)'),
  'background-base-color': leaf('rgb(255, 255, 255)', 'rgb(17, 17, 17)'),
  // a token that points at a different colour stop in each theme: sets.<theme>.sets.<theme>
  'background-layer-1-color': {
    sets: {
      light: stop('rgb(248, 248, 248)', 'rgb(27, 27, 27)'),
      dark: stop('rgb(248, 248, 248)', 'rgb(27, 27, 27)'),
      wireframe: stop('rgb(246, 248, 253)', 'rgb(0, 0, 0)'),
    },
  },
  white: { value: 'rgb(255, 255, 255)', uuid: 'u9' },
  'drop-shadow-x': { value: '0px' },
};
const file = (text = JSON.stringify(variables)) => ({ path: '@adobe/spectrum-tokens@15.7.0/dist/json/variables.json', text });

test('a plain value is the same in every theme', () => {
  assert.equal(resolveSpectrumToken(variables.white, 'dark'), 'rgb(255, 255, 255)');
});

test('a token with per-theme sets resolves in the theme asked for, through nested sets', () => {
  assert.equal(resolveSpectrumToken(variables['body-color'], 'light'), 'rgb(41, 41, 41)');
  assert.equal(resolveSpectrumToken(variables['body-color'], 'dark'), 'rgb(219, 219, 219)');
  assert.equal(resolveSpectrumToken(variables['background-layer-1-color'], 'light'), 'rgb(248, 248, 248)');
  assert.equal(resolveSpectrumToken(variables['background-layer-1-color'], 'dark'), 'rgb(27, 27, 27)');
});

test('anything that is not a colour value resolves to undefined', () => {
  assert.equal(resolveSpectrumToken(undefined, 'light'), undefined);
  assert.equal(resolveSpectrumToken({ sets: { dark: { value: '#fff' } } }, 'light'), undefined);
  assert.equal(resolveSpectrumToken(variables['drop-shadow-x'], 'light'), undefined);
});

test('spectrum rule: heading, body, subdued, accent and negative content on the base background and first layer', () => {
  const names = Object.keys(variables);
  const pairs = declareSpectrumPairs(names);
  assert.equal(pairs.length, 10);
  assert.deepEqual([...new Set(pairs.map((p) => p.text))].sort(), ['accent-content-color-default', 'body-color', 'heading-color', 'negative-content-color-default', 'neutral-subdued-content-color-default']);
  assert.deepEqual(pairs.filter((p) => p.background === 'background-base-color').map((p) => p.background_role), Array(5).fill('page'));
  assert.deepEqual(pairs.filter((p) => p.background === 'background-layer-1-color').map((p) => p.background_role), Array(5).fill('layer'));
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
});

test('a pair is skipped when either token is missing', () => {
  const pairs = declareSpectrumPairs(['body-color', 'background-base-color']);
  assert.deepEqual(pairs.map((p) => `${p.text} on ${p.background}`), ['body-color on background-base-color']);
});

test('measures the light and dark themes; wireframe is another theme', () => {
  const r = measureSpectrumThemes([file()]);
  assert.equal(r.measurable, true);
  const row = (mode, text, background) => r[mode].pairs.find((p) => p.text === text && p.background === background);
  assert.equal(row('light', 'heading-color', 'background-base-color').ratio, 18.58);
  assert.equal(row('light', 'body-color', 'background-layer-1-color').ratio, 13.69);
  assert.equal(row('light', 'accent-content-color-default', 'background-layer-1-color').ratio, 4.53);
  assert.equal(row('dark', 'body-color', 'background-base-color').ratio, 13.63);
  assert.equal(row('dark', 'negative-content-color-default', 'background-layer-1-color').ratio, 4.9);
  assert.equal(r.light.pairs.length, 10);
  assert.equal(r.dark.pairs.length, 10);
  assert.match(row('light', 'body-color', 'background-base-color').text_source.file, /dist\/json\/variables\.json$/);
});

test('is not measurable without the file, with unreadable JSON, or without pairs', () => {
  assert.equal(measureSpectrumThemes([]).measurable, false);
  assert.equal(measureSpectrumThemes([file('{not json')]).measurable, false);
  assert.equal(measureSpectrumThemes([file(JSON.stringify({ white: variables.white }))]).measurable, false);
});
