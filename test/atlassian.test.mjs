import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRawTokens, declareAtlassianPairs, measureAtlassianThemes } from '../scripts/lib/atlassian.mjs';

// Same shape as `dist/esm/artifacts/tokens-raw/atlassian-light.js` in @atlaskit/tokens: a JSON array assigned to `var tokens`.
const token = (cleanName, value) => ({
  attributes: { group: 'paint', state: 'active' },
  value,
  filePath: 'schema/themes/x.tsx',
  isSource: true,
  original: { value: 'Original' },
  name: `${cleanName}.[default]`,
  path: cleanName.split('.'),
  cleanName,
});
const file = (name, tokens) => ({
  path: `@atlaskit/tokens@20.11.0/dist/esm/artifacts/tokens-raw/${name}.js`,
  text: `/**\n * THIS FILE WAS CREATED VIA CODEGEN DO NOT MODIFY\n */\n\nvar tokens = ${JSON.stringify(tokens, null, 2)};\nexport default tokens;`,
});

const light = [
  token('color.text', '#292A2E'),
  token('color.text.subtle', '#505258'),
  token('color.text.subtlest', '#6B6E76'),
  token('color.text.danger', '#AE2E24'),
  token('color.text.disabled', '#080F214A'),
  token('color.text.inverse', '#FFFFFF'),
  token('color.link', '#1868DB'),
  token('elevation.surface', '#FFFFFF'),
  token('elevation.surface.raised', '#FFFFFF'),
  token('elevation.surface.sunken', '#F8F8F8'),
  token('color.background.brand.bold', '#1868DB'),
  token('elevation.shadow.raised', [{ radius: 1, offset: { x: 0, y: 1 }, color: '#1E1F2131', opacity: 0.31 }]),
];
const dark = [
  token('color.text', '#CECFD2'),
  token('color.text.subtle', '#A9ABAF'),
  token('color.text.subtlest', '#96999E'),
  token('color.text.danger', '#FD9891'),
  token('color.text.inverse', '#1F1F21'),
  token('color.link', '#669DF1'),
  token('elevation.surface', '#1F1F21'),
  token('elevation.surface.raised', '#242528'),
  token('color.background.brand.bold', '#669DF1'),
];

test('reads the raw token array as name to value and leaves out values that are not strings', () => {
  const values = parseRawTokens(file('atlassian-light', light).text);
  assert.equal(values['color.text'], '#292A2E');
  assert.equal(values['elevation.surface.raised'], '#FFFFFF');
  assert.equal('elevation.shadow.raised' in values, false);
});

test('parses the array as data and never runs the file', () => {
  const text = 'var tokens = [{"cleanName":"color.text","value":"#000000"}];\nglobalThis.__ran = true;\nexport default tokens;';
  assert.equal(parseRawTokens(text)['color.text'], '#000000');
  assert.equal(globalThis.__ran, undefined);
});

test('returns nothing when the file has no token array', () => {
  assert.deepEqual(parseRawTokens('export default {};'), {});
  assert.deepEqual(parseRawTokens('var tokens = [not json];'), {});
});

test('atlassian rule: text and link on the page and raised surface, text.inverse on the bold brand fill; disabled is left out', () => {
  const names = light.map((t) => t.cleanName);
  const pairs = declareAtlassianPairs(names);
  const key = (p) => `${p.text} on ${p.background}`;
  assert.deepEqual(
    pairs.filter((p) => p.background_role !== 'emphasis').map(key).sort(),
    ['color.link', 'color.text', 'color.text.danger', 'color.text.subtle', 'color.text.subtlest']
      .flatMap((t) => ['elevation.surface', 'elevation.surface.raised'].map((b) => `${t} on ${b}`)).sort(),
  );
  assert.deepEqual(pairs.filter((p) => p.background_role === 'emphasis').map(key), ['color.text.inverse on color.background.brand.bold']);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.ok(!pairs.some((p) => /disabled|sunken/.test(key(p))));
  assert.deepEqual(pairs.filter((p) => p.background === 'elevation.surface').map((p) => p.background_role), Array(5).fill('page'));
  assert.deepEqual(pairs.filter((p) => p.background === 'elevation.surface.raised').map((p) => p.background_role), Array(5).fill('layer'));
});

test('a pair is skipped when either token is missing', () => {
  const pairs = declareAtlassianPairs(['color.text', 'elevation.surface']);
  assert.deepEqual(pairs.map((p) => `${p.text} on ${p.background}`), ['color.text on elevation.surface']);
});

test('measures atlassian-light and atlassian-dark and ignores the other themes in the package', () => {
  const files = [
    file('atlassian-light', light),
    file('atlassian-dark', dark),
    file('atlassian-light-increased-contrast', [token('color.text', '#000000'), token('elevation.surface', '#FFFFFF')]),
  ];
  const r = measureAtlassianThemes(files);
  assert.equal(r.measurable, true);
  const row = (mode, text, background) => r[mode].pairs.find((p) => p.text === text && p.background === background);
  assert.equal(row('light', 'color.text', 'elevation.surface').ratio, 14.33);
  assert.equal(row('light', 'color.text.subtlest', 'elevation.surface').ratio, 5.1);
  assert.equal(row('light', 'color.text.inverse', 'color.background.brand.bold').ratio, 5.19);
  assert.equal(row('dark', 'color.text', 'elevation.surface').ratio, 10.56);
  assert.equal(row('dark', 'color.text', 'elevation.surface.raised').ratio, 9.83);
  assert.equal(row('dark', 'color.text.inverse', 'color.background.brand.bold').ratio, 6);
  assert.equal(r.light.pairs.length, 11);
  assert.equal(r.dark.pairs.length, 11);
  assert.match(row('light', 'color.text', 'elevation.surface').text_source.file, /tokens-raw\/atlassian-light\.js$/);
});

test('is not measurable without the light theme file or without pairs; dark is null when its file is missing', () => {
  assert.equal(measureAtlassianThemes([file('atlassian-dark', dark)]).measurable, false);
  assert.equal(measureAtlassianThemes([file('atlassian-light', [token('color.border', '#000000')])]).measurable, false);
  const r = measureAtlassianThemes([file('atlassian-light', light)]);
  assert.equal(r.measurable, true);
  assert.equal(r.dark, null);
});
