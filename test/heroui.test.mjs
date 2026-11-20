import test from 'node:test';
import assert from 'node:assert/strict';
import { declareHerouiPairs, measureHerouiThemes } from '../scripts/lib/heroui.mjs';

// Same shape as `dist/themes/default/variables.css` in @heroui/styles: oklch values, light on :root/.light, dark on .dark, references through var().
const css = `@layer base {
  :root, :host { --white: oklch(100% 0 0); --snow: oklch(0.9911 0 0); --eclipse: oklch(0.2103 0.0059 285.89); --accent: oklch(0.6204 0.195 253.83); --accent-foreground: var(--snow); }
  :root, .light, [data-theme="light"] {
    color-scheme: light;
    --background: oklch(0.9702 0 0);
    --foreground: var(--eclipse);
    --surface: var(--white);
    --muted: oklch(0.5517 0.0138 285.94);
    --danger: oklch(0.6532 0.2328 25.74);
    --danger-foreground: var(--snow);
    --danger-soft-foreground: color-mix(in oklab, var(--danger) 70%, var(--foreground) 40%);
  }
  .dark, [data-theme="dark"] {
    color-scheme: dark;
    --background: oklch(12% 0.005 285.823);
    --foreground: var(--snow);
    --surface: oklch(0.2103 0.0059 285.89);
    --muted: oklch(70.5% 0.015 286.067);
  }
}`;
const file = (text = css) => ({ path: '@heroui/styles@3.2.7/dist/themes/default/variables.css', text });

test('heroui rule: foreground and muted on the background and the surface; fills and their foregrounds are left out', () => {
  const pairs = declareHerouiPairs(['--background', '--surface', '--foreground', '--muted', '--accent', '--accent-foreground', '--danger', '--link', '--danger-soft-foreground']);
  assert.deepEqual(pairs.map((p) => `${p.text}:${p.background}:${p.background_role}`),
    ['--foreground:--background:page', '--foreground:--surface:surface', '--muted:--background:page', '--muted:--surface:surface']);
  assert.ok(pairs.every((p) => p.kind === 'text' && p.pair_rule === 'declared' && p.declared_via === 'name'));
  assert.deepEqual(declareHerouiPairs(['--foreground']), []);
});

test('light and dark are resolved from their own selectors, through var() and oklch', () => {
  const r = measureHerouiThemes([file()]);
  assert.equal(r.measurable, true);
  assert.equal(r.light.pairs.length, 4);
  assert.equal(r.dark.pairs.length, 4);
  const mutedLight = r.light.pairs.find((p) => p.text === '--muted' && p.background === '--background');
  assert.ok(mutedLight.ratio > 4.4 && mutedLight.ratio < 4.5);
  const fgDark = r.dark.pairs.find((p) => p.text === '--foreground' && p.background === '--background');
  assert.ok(fgDark.ratio > 19 && fgDark.ratio < 20.5);
});

test('a missing file or a file without the backgrounds is unread, not zero', () => {
  assert.deepEqual(measureHerouiThemes([]), { measurable: false, light: null, dark: null });
  assert.equal(measureHerouiThemes([file(':root { --foreground: oklch(0.2 0 0); }')]).measurable, false);
});
