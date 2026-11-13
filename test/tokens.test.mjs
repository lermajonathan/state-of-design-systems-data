import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDeclarations, resolveMode, derivePairs, measureContrast } from '../scripts/lib/tokens.mjs';

const css = `
:root { --blue-500: #0b5fff; --gray-900: #111111; --white: #ffffff; --gray-50: #f5f5f5;
  --color-text-default: var(--gray-900); --color-text-link: var(--blue-500); --color-text-disabled: #bbbbbb;
  --color-bg-default: var(--white); --color-bg-subtle: var(--gray-50); }
[data-theme="dark"] { --color-text-default: #f5f5f5; --color-bg-default: #101010; --color-text-link: #7aa7ff; }
@media (prefers-color-scheme: dark) { :root { --color-bg-subtle: #1c1c1c; } }
`;

test('reads declarations with the selector and media they sit in', () => {
  const d = parseDeclarations(css);
  const dark = d.find((x) => x.name === '--color-bg-default' && x.mode === 'dark');
  assert.equal(dark.value, '#101010');
  assert.equal(d.find((x) => x.name === '--gray-900').mode, 'light');
  assert.equal(d.find((x) => x.name === '--color-bg-subtle' && x.mode === 'dark').value, '#1c1c1c');
});

test('resolves var() chains inside one mode and falls back to light for tokens the dark mode does not override', () => {
  const d = parseDeclarations(css);
  const light = resolveMode(d, 'light');
  const dark = resolveMode(d, 'dark');
  assert.equal(light['--color-text-default'], '#111111');
  assert.equal(dark['--color-text-default'], '#f5f5f5');
  assert.equal(dark['--color-text-disabled'], '#bbbbbb');
});

test('does not resolve a var() whose target is missing or a cycle', () => {
  const d = parseDeclarations(':root{--a:var(--b);--b:var(--a);--c:var(--nope)}');
  const r = resolveMode(d, 'light');
  assert.equal(r['--a'], undefined);
  assert.equal(r['--c'], undefined);
});

test('derives text-on-default-background pairs from semantic names and leaves disabled out', () => {
  const pairs = derivePairs(Object.keys(resolveMode(parseDeclarations(css), 'light')));
  assert.deepEqual(pairs.map((p) => p.text).sort(), ['--color-text-default', '--color-text-link']);
  assert.ok(pairs.every((p) => p.background === '--color-bg-default'));
  assert.ok(pairs.every((p) => p.pair_rule === 'derived'));
});

test('returns no pairs when there is no semantic layer, so the caller can say not measurable', () => {
  assert.deepEqual(derivePairs(['--blue-500', '--gray-900', '--white']), []);
});

test('measures each mode and averages light and dark separately', () => {
  const m = measureContrast(css);
  assert.equal(m.measurable, true);
  assert.equal(m.light.pairs.length, 2);
  assert.ok(m.light.mean_ratio > 4.5);
  assert.ok(m.dark.pairs.length === 2);
  assert.equal(m.light.pairs[0].pair_rule, 'derived');
  assert.ok(m.light.pairs[0].apca !== undefined);
});

test('reports a dark mode as absent when nothing overrides', () => {
  const m = measureContrast(':root{--color-text-default:#111;--color-bg-default:#fff}');
  assert.equal(m.dark, null);
  assert.equal(m.light.pairs.length, 1);
});

test('not measurable without a semantic layer', () => {
  const m = measureContrast(':root{--blue-500:#00f;--white:#fff}');
  assert.equal(m.measurable, false);
});
