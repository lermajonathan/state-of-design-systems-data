import test from 'node:test';
import assert from 'node:assert/strict';
import { declareCloudscapePairs, measureCloudscapeThemes } from '../scripts/lib/cloudscape.mjs';

// Same shape as `index-visual-refresh.json` in @cloudscape-design/design-tokens: `tokens` with `$value: { light, dark }` and a `$description`.
const tokens = {
  'color-background-layout-main': { $value: { light: '#ffffff', dark: '#161d26' }, $description: 'main content area' },
  'color-background-container-content': { $value: { light: '#ffffff', dark: '#161d26' } },
  'color-text-body-default': { $value: { light: '#0f141a', dark: '#c6c6cd' } },
  'color-text-body-secondary': { $value: { light: '#424650', dark: '#c6c6cd' } },
  'color-text-heading-default': { $value: { light: '#0f141a', dark: '#ebebf0' } },
  'color-text-link-default': { $value: { light: '#006ce0', dark: '#42b4ff' } },
  'color-text-status-error': { $value: { light: '#db0000', dark: '#ff7a7a' } },
  'color-text-status-inactive': { $value: 'transparent' },
  'color-text-button-primary-default': { $value: { light: '#ffffff', dark: '#161d26' } },
};
const file = (obj = { tokens, contexts: {} }) => ({ path: '@cloudscape-design/design-tokens@3.0.117/index-visual-refresh.json', text: JSON.stringify(obj) });

test('cloudscape rule: body, heading, link and status text on the main layout background; component tokens are left out', () => {
  const pairs = declareCloudscapePairs(Object.keys(tokens));
  assert.deepEqual(pairs.map((p) => p.text.replace('color-text-', '')), ['body-default', 'body-secondary', 'heading-default', 'link-default', 'status-error', 'status-inactive']);
  assert.ok(pairs.every((p) => p.background === 'color-background-layout-main' && p.background_role === 'page' && p.kind === 'text'));
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name'));
  assert.deepEqual(declareCloudscapePairs(['color-text-body-default']), []);
});

test('light and dark come from the two values of each token; a value that is not a plain colour is left out', () => {
  const r = measureCloudscapeThemes([file()]);
  assert.equal(r.measurable, true);
  assert.equal(r.light.pairs.length, 5);
  assert.equal(r.dark.pairs.length, 5);
  const body = r.light.pairs.find((p) => p.text === 'color-text-body-default');
  assert.ok(body.ratio > 18.4 && body.ratio < 18.6);
  const darkBody = r.dark.pairs.find((p) => p.text === 'color-text-body-default');
  assert.ok(darkBody.ratio > 9.9 && darkBody.ratio < 10.1);
  assert.equal(body.text_source.file.endsWith('index-visual-refresh.json'), true);
  assert.equal(r.light.pairs.some((p) => p.text === 'color-text-status-inactive'), false);
});

test('missing, unreadable or empty file is unread, not zero', () => {
  assert.deepEqual(measureCloudscapeThemes([]), { measurable: false, light: null, dark: null });
  assert.equal(measureCloudscapeThemes([{ path: 'index-visual-refresh.json', text: 'not json' }]).measurable, false);
  assert.equal(measureCloudscapeThemes([file({ tokens: {} })]).measurable, false);
});
