import test from 'node:test';
import assert from 'node:assert/strict';
import { declareCmsPairs, measureCmsTheme } from '../scripts/lib/cms.mjs';

// Same shape as `dist/css/core-theme.css` in @cmsgov/design-system: custom properties on :root, one light theme, links as `--link__color` references.
const css = `:root, ::before, ::after, ::backdrop {
--color-white: #ffffff;
--color-primary: #0071bc;
--color-muted: #5a5a5a;
--color-muted-inverse: #e9ecf1;
--color-base: #262626;
--color-base-inverse: #ffffff;
--color-background: #ffffff;
--color-background-inverse: #00395e;
--color-error: #e31c3d;
--link__color: var(--color-primary);
--link__color--hover: var(--color-primary);
--link-inverse__color: var(--color-base-inverse);
--text-input__color: var(--color-base);
}`;
const file = (text = css) => ({ path: '@cmsgov/design-system@18.2.0/dist/css/core-theme.css', text });

test('cms rule: base, muted and link text on the page background; inverse, status and component tokens are left out', () => {
  const names = ['--color-background', '--color-background-inverse', '--color-base', '--color-muted', '--link__color', '--link__color--hover',
    '--color-base-inverse', '--color-muted-inverse', '--link-inverse__color', '--color-error', '--text-input__color'];
  const pairs = declareCmsPairs(names);
  assert.deepEqual(pairs.map((p) => p.text), ['--color-base', '--color-muted', '--link__color']);
  assert.ok(pairs.every((p) => p.background === '--color-background' && p.background_role === 'page' && p.kind === 'text'));
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name'));
  assert.deepEqual(declareCmsPairs(['--color-base']), []);
});

test('the one light theme is measured through var() references; there is no dark reading', () => {
  const r = measureCmsTheme([file()]);
  assert.equal(r.measurable, true);
  assert.equal(r.dark, null);
  assert.equal(r.light.pairs.length, 3);
  const link = r.light.pairs.find((p) => p.text === '--link__color');
  assert.ok(link.ratio > 5.1 && link.ratio < 5.2);
  const base = r.light.pairs.find((p) => p.text === '--color-base');
  assert.ok(base.ratio > 15 && base.ratio < 15.3);
  assert.equal(base.text_source.file.endsWith('dist/css/core-theme.css'), true);
});

test('missing file or no background token is unread, not zero', () => {
  assert.deepEqual(measureCmsTheme([]), { measurable: false, light: null, dark: null });
  assert.equal(measureCmsTheme([file(':root { --color-base: #000; }')]).measurable, false);
});
