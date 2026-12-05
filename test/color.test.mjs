import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseColor, wcagRatio, apcaLc } from '../scripts/lib/color.mjs';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('parses hex in 3, 4, 6 and 8 digits', () => {
  assert.deepEqual(parseColor('#fff'), { r: 1, g: 1, b: 1, a: 1 });
  assert.deepEqual(parseColor('#000000'), { r: 0, g: 0, b: 0, a: 1 });
  near(parseColor('#ffffff80').a, 0.502, 0.001);
  near(parseColor('#f008').a, 0.533, 0.001);
});

test('parses rgb() and rgba() in comma and space syntax', () => {
  assert.deepEqual(parseColor('rgb(255, 0, 0)'), { r: 1, g: 0, b: 0, a: 1 });
  assert.deepEqual(parseColor('rgb(0 0 255 / 50%)'), { r: 0, g: 0, b: 1, a: 0.5 });
  assert.deepEqual(parseColor('rgba(0,0,0,0.25)'), { r: 0, g: 0, b: 0, a: 0.25 });
});

test('parses hsl()', () => {
  const c = parseColor('hsl(120 100% 50%)');
  near(c.r, 0, 1e-9); near(c.g, 1, 1e-9); near(c.b, 0, 1e-9);
});

test('parses oklch()', () => {
  const white = parseColor('oklch(1 0 0)');
  near(white.r, 1, 0.002); near(white.g, 1, 0.002); near(white.b, 1, 0.002);
  const red = parseColor('oklch(62.8% 0.2577 29.23)');
  near(red.r, 1, 0.01); near(red.g, 0, 0.01); near(red.b, 0, 0.01);
});

test('rejects what it cannot parse', () => {
  assert.throws(() => parseColor('var(--x)'), /cannot parse/i);
});

test('WCAG ratio for black on white is 21', () => {
  near(wcagRatio('#000', '#fff'), 21, 1e-9);
});

test('WCAG ratio for #767676 on white is just above 4.5', () => {
  near(wcagRatio('#767676', '#ffffff'), 4.54, 0.01);
});

test('WCAG ratio composites a translucent foreground over the background', () => {
  near(wcagRatio('rgba(0,0,0,0.5)', '#fff'), wcagRatio('#808080', '#fff'), 0.05);
});

test('WCAG ratio refuses a translucent background', () => {
  assert.throws(() => wcagRatio('#000', '#ffffff80'), /opaque/i);
});

test('APCA matches the published reference values', () => {
  near(apcaLc('#000', '#fff'), 106.04, 0.01);
  near(apcaLc('#fff', '#000'), -107.88, 0.01);
  near(apcaLc('#888', '#fff'), 63.06, 0.01);
  near(apcaLc('#fff', '#888'), -68.54, 0.01);
});

const to255 = ({ r, g, b }) => [r, g, b].map((x) => Math.round(x * 255));

test('parses CIE lab(), as browsers report computed colours', () => {
  assert.deepEqual(to255(parseColor('lab(100 0 0)')), [255, 255, 255]);
  assert.deepEqual(to255(parseColor('lab(54.2905 80.8049 69.891)')), [255, 0, 0]);
});

test('parses oklab() with an alpha', () => {
  const c = parseColor('oklab(0.627955 0.224863 0.125846 / 0.22)');
  assert.deepEqual(to255(c), [255, 0, 0]);
  assert.equal(c.a, 0.22);
});

test('parses color(display-p3) into sRGB, and color(srgb) as it is', () => {
  assert.deepEqual(to255(parseColor('color(display-p3 1 1 1)')), [255, 255, 255]);
  assert.deepEqual(to255(parseColor('color(display-p3 0.917488 0.200287 0.138561)')), [255, 0, 0]);
  const c = parseColor('color(srgb 1 0 0 / 0.5)');
  assert.deepEqual([...to255(c), c.a], [255, 0, 0, 0.5]);
});
