import test from 'node:test';
import assert from 'node:assert/strict';
import { declareBlueprintPairs, measureBlueprintThemes } from '../scripts/lib/blueprint.mjs';

// Same shape as `lib/css/blueprint-design-tokens.css` in @blueprintjs/core: palette and intent tokens on :root, the default surface and text
// tones in plain hex, an `@supports (oklch(from ...))` block that recomputes some of them, and a dark block that redefines only some.
const css = `@charset "UTF-8";
:root{
  --bp-palette-white:#ffffff;
  --bp-palette-gray-1:#5f6b7c;
  --bp-palette-blue-3:#2d72d2;
  --bp-palette-orange-3:#c87619;
  --bp-intent-default-rest:var(--bp-palette-gray-1);
  --bp-intent-primary-rest:var(--bp-palette-blue-3);
  --bp-intent-primary-foreground:var(--bp-palette-white);
  --bp-intent-warning-rest:var(--bp-palette-orange-3);
  --bp-surface-background-color-default-rest:#ffffff;
  --bp-surface-background-color-default-hover:#f6f7f9;
  --bp-typography-color-muted:var(--bp-intent-default-rest);
  --bp-typography-color-default-rest:#1c2127;
  --bp-typography-color-default-hover:#111418;
  --bp-typography-color-primary-rest:var(--bp-intent-primary-rest);
  --bp-typography-color-warning-rest:var(--bp-intent-warning-rest);
}
@supports (color: oklch(from var(--any-color) l c h)){
  :root{
    --bp-typography-color-default-rest:oklch(from var(--bp-intent-default-rest) calc(l + -0.279) calc(c + -0.017) calc(h + -4));
  }
}
[data-bp-color-scheme=dark],
.bp6-dark{
  --bp-surface-background-color-default-rest:#111418;
  --bp-typography-color-default-rest:#a5aab3;
}
@supports (color: oklch(from var(--any-color) l c h)){
  [data-bp-color-scheme=dark],
  .bp6-dark{
    --bp-surface-background-color-default-rest:oklch(from var(--bp-intent-default-rest) calc(l * 0.362) calc(c * 0.308) calc(h + -1.44));
  }
}`;
const file = (text = css) => ({ path: '@blueprintjs/core@6.22.0/lib/css/blueprint-design-tokens.css', text });

test('blueprint rule: text tones at rest on the default surface; hover, active and disabled are left out', () => {
  const names = ['--bp-surface-background-color-default-rest', '--bp-typography-color-default-rest', '--bp-typography-color-default-hover',
    '--bp-typography-color-muted', '--bp-typography-color-primary-rest', '--bp-typography-color-success-rest', '--bp-typography-color-warning-rest',
    '--bp-typography-color-danger-rest', '--bp-typography-color-primary-disabled'];
  const pairs = declareBlueprintPairs(names);
  assert.deepEqual(pairs.map((p) => p.text.replace('--bp-typography-color-', '')), ['default-rest', 'muted', 'primary-rest', 'success-rest', 'warning-rest', 'danger-rest']);
  assert.ok(pairs.every((p) => p.background === '--bp-surface-background-color-default-rest' && p.background_role === 'surface' && p.kind === 'text'));
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name'));
  assert.deepEqual(declareBlueprintPairs(['--bp-typography-color-muted']), []);
});

test('light and dark are read from the one file; the oklch(from ...) recomputations are not read', () => {
  const r = measureBlueprintThemes([file()]);
  assert.equal(r.measurable, true);
  assert.equal(r.light.pairs.length, 4);
  assert.equal(r.dark.pairs.length, 4);
  const def = r.light.pairs.find((p) => p.text === '--bp-typography-color-default-rest');
  assert.ok(def.ratio > 16 && def.ratio < 16.4);
  const warn = r.light.pairs.find((p) => p.text === '--bp-typography-color-warning-rest');
  assert.ok(warn.ratio < 4.5);
  const darkDef = r.dark.pairs.find((p) => p.text === '--bp-typography-color-default-rest');
  assert.ok(darkDef.ratio > 7.8 && darkDef.ratio < 8.1);
  assert.equal(def.text_source.file.endsWith('lib/css/blueprint-design-tokens.css'), true);
});

test('a dark block that redefines none of the pair tokens leaves dark null', () => {
  const noDark = css.replace(/\[data-bp-color-scheme=dark\],\n\.bp6-dark\{[\s\S]*?\}\n@supports[\s\S]*$/, '');
  const r = measureBlueprintThemes([file(noDark)]);
  assert.equal(r.measurable, true);
  assert.equal(r.dark, null);
});

test('missing file or no surface token is unread, not zero', () => {
  assert.deepEqual(measureBlueprintThemes([]), { measurable: false, light: null, dark: null });
  assert.equal(measureBlueprintThemes([file(':root{ --bp-typography-color-muted:#fff; }')]).measurable, false);
});
