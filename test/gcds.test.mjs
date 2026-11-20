import test from 'node:test';
import assert from 'node:assert/strict';
import { declareGcdsPairs, measureGcdsTheme } from '../scripts/lib/gcds.mjs';

// Same shape as `build/web/css/global/color.css` in @gcds-core/tokens: literal hex values on :root, one light theme.
const css = `:root {
  --gcds-border-default: #8c8c8c;
  --gcds-bg-dark: #333333;
  --gcds-bg-light: #f2f2f2;
  --gcds-bg-primary: #26374a;
  --gcds-bg-white: #ffffff;
  --gcds-danger-text: #b3192e;
  --gcds-disabled-text: #808080;
  --gcds-link-default: #1f497a;
  --gcds-link-hover: #1354ec;
  --gcds-link-light: #ffffff;
  --gcds-link-visited: #4b248f;
  --gcds-text-light: #ffffff;
  --gcds-text-primary: #333333;
  --gcds-text-secondary: #595959;
}`;
const file = (text = css) => ({ path: '@gcds-core/tokens@1.6.0/build/web/css/global/color.css', text });

test('gcds rule: text, danger and link states on the white and light backgrounds; light-on-dark and disabled tones are left out', () => {
  const pairs = declareGcdsPairs(['--gcds-bg-white', '--gcds-bg-light', '--gcds-bg-dark', '--gcds-text-primary', '--gcds-text-secondary', '--gcds-text-light', '--gcds-danger-text',
    '--gcds-disabled-text', '--gcds-link-default', '--gcds-link-hover', '--gcds-link-visited', '--gcds-link-light']);
  assert.deepEqual([...new Set(pairs.map((p) => p.text))], ['--gcds-text-primary', '--gcds-text-secondary', '--gcds-danger-text', '--gcds-link-default', '--gcds-link-hover', '--gcds-link-visited']);
  assert.equal(pairs.length, 12);
  assert.deepEqual([...new Set(pairs.map((p) => `${p.background}:${p.background_role}`))], ['--gcds-bg-white:page', '--gcds-bg-light:surface']);
  assert.ok(pairs.every((p) => p.kind === 'text' && p.pair_rule === 'declared' && p.declared_via === 'name'));
  assert.deepEqual(declareGcdsPairs(['--gcds-text-primary']), []);
});

test('the one light theme is measured; there is no dark reading', () => {
  const r = measureGcdsTheme([file()]);
  assert.equal(r.measurable, true);
  assert.equal(r.dark, null);
  assert.equal(r.light.pairs.length, 12);
  const primary = r.light.pairs.find((p) => p.text === '--gcds-text-primary' && p.background === '--gcds-bg-white');
  assert.ok(primary.ratio > 12.6 && primary.ratio < 12.7);
  const hover = r.light.pairs.find((p) => p.text === '--gcds-link-hover' && p.background === '--gcds-bg-light');
  assert.ok(hover.ratio > 5.3 && hover.ratio < 5.4);
});

test('a missing file or a file without the backgrounds is unread, not zero', () => {
  assert.deepEqual(measureGcdsTheme([]), { measurable: false, light: null, dark: null });
  assert.equal(measureGcdsTheme([file(':root { --gcds-text-primary: #333333; }')]).measurable, false);
});
