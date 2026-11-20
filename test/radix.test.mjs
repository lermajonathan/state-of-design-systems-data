import test from 'node:test';
import assert from 'node:assert/strict';
import { readRadixScale, declareRadixPairs, measureRadixThemes } from '../scripts/lib/radix.mjs';

// Same shape as `tokens/colors/gray.css` and `indigo.css` in @radix-ui/themes: a light block, a P3 `@supports` copy of it, then a dark block and its P3 copy.
const scale = (name, light, dark, p3 = '0.1') => `:root, .light, .light-theme {
    --${name}-1: ${light[0]};
    --${name}-2: ${light[1]};
    --${name}-11: ${light[2]};
    --${name}-12: ${light[3]};
    --${name}-a11: #00000099;
}
@supports (color: color(display-p3 1 1 1)) {
    @media (color-gamut: p3) {
        :root, .light, .light-theme {
            --${name}-11: color(display-p3 ${p3} ${p3} ${p3});
            --${name}-12: color(display-p3 ${p3} ${p3} ${p3});
        }
    }
}
.dark, .dark-theme {
    --${name}-1: ${dark[0]};
    --${name}-2: ${dark[1]};
    --${name}-11: ${dark[2]};
    --${name}-12: ${dark[3]};
}
@supports (color: color(display-p3 1 1 1)) {
    @media (color-gamut: p3) {
        .dark, .dark-theme {
            --${name}-11: color(display-p3 0.9 0.9 0.9);
            --${name}-12: color(display-p3 0.9 0.9 0.9);
        }
    }
}`;
const GRAY = scale('gray', ['#fcfcfc', '#f9f9f9', '#646464', '#202020'], ['#111111', '#191919', '#b4b4b4', '#eeeeee']);
const INDIGO = scale('indigo', ['#fdfdfe', '#f7f9ff', '#3a5bc7', '#1f2d5c'], ['#11131f', '#141726', '#9eb1ff', '#d6e1ff']);
const BASE = `:where(.radix-themes) {
  --color-background: white;
  --color-panel-solid: white;
  --color-surface: rgba(255, 255, 255, 0.85);
}
:is(.dark, .dark-theme),
:is(.dark, .dark-theme) :where(.radix-themes:not(.light, .light-theme)) {
  --color-background: var(--gray-1);
  --color-panel-solid: var(--gray-2);
  --color-surface: rgba(0, 0, 0, 0.25);
}`;
const files = (parts = { gray: GRAY, indigo: INDIGO, base: BASE }) =>
  [['tokens/colors/gray.css', parts.gray], ['tokens/colors/indigo.css', parts.indigo], ['tokens/base.css', parts.base]]
    .filter(([, text]) => text !== undefined)
    .map(([path, text]) => ({ path, text }));

test('a scale is read per mode: sRGB hex only, the P3 copies and the alpha steps are ignored', () => {
  const s = readRadixScale(GRAY, 'gray');
  assert.equal(s.light['--gray-11'].value, '#646464');
  assert.equal(s.light['--gray-12'].value, '#202020');
  assert.equal(s.dark['--gray-11'].value, '#b4b4b4');
  assert.equal(s.dark['--gray-1'].value, '#111111');
  assert.equal(s.light['--gray-a11'], undefined);
  assert.equal(typeof s.light['--gray-11'].line, 'number');
});

test('radix rule: steps 11 and 12 of gray and of indigo on the page and panel backgrounds, 8 pairs per mode', () => {
  const pairs = declareRadixPairs(['--gray-11', '--gray-12', '--indigo-11', '--indigo-12', '--color-background', '--color-panel-solid', '--gray-1']);
  assert.equal(pairs.length, 8);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === '--color-background').map((p) => p.background_role))], ['page']);
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === '--color-panel-solid').map((p) => p.background_role))], ['surface']);
  assert.ok(!pairs.some((p) => /-1$|-2$|surface/.test(p.text)));
});

test('measured in light and dark: the backgrounds resolve (white literal, var() to gray-1 and gray-2 of the same mode)', () => {
  const result = measureRadixThemes(files());
  assert.equal(result.measurable, true);
  assert.equal(result.light.pairs.length, 8);
  assert.equal(result.dark.pairs.length, 8);
  const light = result.light.pairs.find((p) => p.text === '--gray-12' && p.background === '--color-background');
  assert.ok(light.ratio > 16 && light.ratio < 17, `ratio ${light.ratio}`);
  assert.equal(light.text_source.file, 'tokens/colors/gray.css');
  assert.equal(light.background_source.file, 'tokens/base.css');
  const dark = result.dark.pairs.find((p) => p.text === '--gray-11' && p.background === '--color-panel-solid');
  assert.ok(dark.ratio > 8 && dark.ratio < 10, `ratio ${dark.ratio}`);
  const indigoDark = result.dark.pairs.find((p) => p.text === '--indigo-12' && p.background === '--color-background');
  assert.ok(indigoDark.ratio > 12, `ratio ${indigoDark.ratio}`);
});

test('no gray scale or no base file: not measurable; no indigo: only the gray pairs', () => {
  assert.deepEqual(measureRadixThemes(files({ indigo: INDIGO, base: BASE })), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureRadixThemes(files({ gray: GRAY, indigo: INDIGO })), { measurable: false, light: null, dark: null });
  assert.deepEqual(measureRadixThemes([]), { measurable: false, light: null, dark: null });
  const grayOnly = measureRadixThemes(files({ gray: GRAY, base: BASE }));
  assert.equal(grayOnly.light.pairs.length, 4);
  assert.equal(grayOnly.dark.pairs.length, 4);
});
