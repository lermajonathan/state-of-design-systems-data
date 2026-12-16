import test from 'node:test';
import assert from 'node:assert/strict';
import { readSaltTokens, declareSaltPairs, measureSaltTheme } from '../scripts/lib/salt.mjs';

// Same shape as `css/theme.css` in @salt-ds/theme: primitives as multi-line `r, g, b` triples under `.salt-theme`, palette tokens under
// `.salt-theme[data-mode=light|dark]`, and system tokens under `.salt-theme` that point at the palette with `var()`.
const THEME = `/* css/foundations/color.css */
.salt-theme {
  --salt-color-white-rgb:
    255,
    255,
    255;
  --salt-color-white: rgb(var(--salt-color-white-rgb));
  --salt-color-gray-900-rgb:
    22,
    22,
    22;
  --salt-color-gray-800-rgb:
    36,
    37,
    38;
  --salt-color-gray-200-rgb:
    97,
    101,
    110;
  --salt-color-gray-70-rgb:
    180,
    183,
    190;
  --salt-color-gray-20-rgb:
    234,
    237,
    239;
  --salt-color-gray-600-rgb:
    47,
    49,
    54;
  --salt-color-white-40a: rgba(var(--salt-color-white-rgb), 0.4);
}

/* css/legacy/palette/neutral.css */
.salt-theme[data-mode=light] {
  --salt-palette-neutral-primary-background: rgb(var(--salt-color-white-rgb));
  --salt-palette-neutral-primary-foreground: rgb(var(--salt-color-gray-900-rgb));
  --salt-palette-neutral-secondary-background: rgb(var(--salt-color-gray-20-rgb));
  --salt-palette-neutral-secondary-foreground: rgb(var(--salt-color-gray-200-rgb));
}
.salt-theme[data-mode=dark] {
  --salt-palette-neutral-primary-background: rgb(var(--salt-color-gray-800-rgb));
  --salt-palette-neutral-primary-foreground: rgb(var(--salt-color-white-rgb));
  --salt-palette-neutral-secondary-background: rgb(var(--salt-color-gray-600-rgb));
  --salt-palette-neutral-secondary-foreground: rgb(var(--salt-color-gray-70-rgb));
}

/* css/characteristics/container.css */
.salt-theme {
  --salt-container-primary-background: var(--salt-palette-neutral-primary-background);
  --salt-container-secondary-background: var(--salt-palette-neutral-secondary-background);
  --salt-container-primary-background-disabled: var(--salt-color-white-40a);
  --salt-content-primary-foreground: var(--salt-palette-neutral-primary-foreground);
  --salt-content-secondary-foreground: var(--salt-palette-neutral-secondary-foreground);
  --salt-content-primary-foreground-disabled: var(--salt-color-white-40a);
}`;
const files = (text = THEME) => [{ path: 'css/theme.css', text }];

test('tokens are read per mode: base block first, mode blocks on top, var() chains and rgb(var()) triples resolved, multi-line values joined', () => {
  const light = readSaltTokens(THEME, 'light');
  const dark = readSaltTokens(THEME, 'dark');
  assert.equal(light['--salt-content-primary-foreground'].value, 'rgb(22, 22, 22)');
  assert.equal(dark['--salt-content-primary-foreground'].value, 'rgb(255, 255, 255)');
  assert.equal(light['--salt-container-secondary-background'].value, 'rgb(234, 237, 239)');
  assert.equal(dark['--salt-container-secondary-background'].value, 'rgb(47, 49, 54)');
  assert.equal(typeof light['--salt-content-primary-foreground'].line, 'number');
  assert.ok(light['--salt-content-primary-foreground'].line > 40, 'line of the declaration, not of the block');
});

test('salt rule: content primary and secondary foreground on container primary (page) and secondary (surface); disabled left out', () => {
  const pairs = declareSaltPairs(Object.keys(readSaltTokens(THEME, 'light')));
  assert.equal(pairs.length, 4);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.ok(!pairs.some((p) => /disabled/.test(p.text) || /disabled/.test(p.background)));
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === '--salt-container-primary-background').map((p) => p.background_role))], ['page']);
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === '--salt-container-secondary-background').map((p) => p.background_role))], ['surface']);
});

test('measured in light and dark from the one theme file', () => {
  const result = measureSaltTheme(files());
  assert.equal(result.measurable, true);
  assert.equal(result.light.pairs.length, 4);
  assert.equal(result.dark.pairs.length, 4);
  const light = result.light.pairs.find((p) => p.text === '--salt-content-primary-foreground' && p.background === '--salt-container-primary-background');
  assert.ok(light.ratio > 18 && light.ratio < 19, `ratio ${light.ratio}`);
  assert.equal(light.text_source.file, 'css/theme.css');
  assert.equal(typeof light.background_source.line, 'number');
  const dark = result.dark.pairs.find((p) => p.text === '--salt-content-secondary-foreground' && p.background === '--salt-container-secondary-background');
  assert.ok(dark.ratio > 6 && dark.ratio < 8, `ratio ${dark.ratio}`);
});

test('no theme file or no resolvable pairs: not measurable', () => {
  assert.deepEqual(measureSaltTheme([]), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureSaltTheme(files('.salt-theme { --salt-color-white: #fff; }')), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureSaltTheme([{ path: 'css/theme-next.css', text: THEME }]), { measurable: false, light: null, dark: null });
});
