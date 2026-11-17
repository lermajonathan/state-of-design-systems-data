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

// A1 v2: system-level tokens only (METHODOLOGY: semantic level first; component tokens only when the system declares none).
const names = (list) => list.split(/\s+/).filter(Boolean);

test('ignores component-scoped tokens: only the package prefix followed by a role counts (Ant Design shape)', () => {
  const pairs = derivePairs(names(`--ant-color-text --ant-color-text-secondary --ant-color-bg-base --ant-color-bg-container
    --ant-calendar-full-bg --ant-descriptions-content-color --ant-menu-color-item-text --ant-layout-color-bg-body --ant-color-text-disabled
    --ant-button-text --ant-card-header-bg --rc-virtual-list-scrollbar-bg`));
  assert.deepEqual(pairs.filter((p) => p.background_role === 'page').map((p) => p.text).sort(), ['--ant-color-text', '--ant-color-text-secondary']);
  assert.ok(pairs.every((p) => ['--ant-color-bg-base', '--ant-color-bg-container'].includes(p.background)));
});

test('uses the page background and the default surface as two separate backgrounds when both exist', () => {
  const pairs = derivePairs(names('--bpk-text-primary --bpk-text-secondary --bpk-canvas-default --bpk-surface-default --bpk-surface-subtle --bpk-surface-danger-fill'));
  const byRole = (r) => pairs.filter((p) => p.background_role === r);
  assert.equal(byRole('page').length, 2);
  assert.equal(byRole('surface').length, 2);
  assert.ok(byRole('page').every((p) => p.background === '--bpk-canvas-default'));
  assert.ok(byRole('surface').every((p) => p.background === '--bpk-surface-default'));
});

test('reads the Mantine and Bootstrap spellings of text and page background', () => {
  const mantine = derivePairs(names('--mantine-color-text --mantine-color-body --mantine-color-gray-text --input-bg --input-disabled-bg --switch-text-color --alert-bg'));
  assert.deepEqual(mantine.map((p) => [p.text, p.background]), [['--mantine-color-text', '--mantine-color-body']]);
  const bootstrap = derivePairs(names('--bs-body-color --bs-body-bg --bs-body-font-size --bs-secondary-text-emphasis --bs-primary-bg-subtle --bs-link-color'));
  assert.deepEqual(bootstrap.map((p) => [p.text, p.background]), [['--bs-body-color', '--bs-body-bg']]);
});

test('a brand fill called primary is not a page background, and no text role means no pairs', () => {
  assert.deepEqual(derivePairs(names('--gcds-bg-primary --gcds-text-primary --gcds-bg-dark')), []);
  assert.deepEqual(derivePairs(names('--color-background --color-base --color-gray --text-input__color')), []);
});

test('component tokens that merely contain a role word produce no pair (Wix shape: no system background)', () => {
  assert.deepEqual(derivePairs(names('--wds-color-text-standard-primary --wds-color-text-success --wsr-section-header-color-bg --wds-background-blur-100')), []);
});

test('measureContrast keeps the background role on every measured row', () => {
  const m = measureContrast(':root{--k-text:#111;--k-canvas-default:#fff;--k-surface-default:#f4f4f4}');
  assert.deepEqual(m.light.pairs.map((p) => p.background_role).sort(), ['page', 'surface']);
});

// A1 provenance (METHODOLOGY: "what is stored"): where each pair's tokens were declared, never their values.
import { measureContrastFiles } from '../scripts/lib/tokens.mjs';

test('declarations carry the file and line they were read from, with comments not shifting lines', () => {
  const d = parseDeclarations('/* a\nb */\n:root{\n--a:#111;\n--b:#fff}', 'dist/a.css');
  assert.deepEqual(d.map((x) => [x.name, x.file, x.line]), [['--a', 'dist/a.css', 4], ['--b', 'dist/a.css', 5]]);
});

test('measured rows name the file and line of both tokens and never store a value', () => {
  const m = measureContrastFiles([
    { path: 'dist/tokens.css', text: ':root{\n--k-text:#111;\n--k-canvas-default:#fff}' },
    { path: 'dist/dark.css', text: '[data-theme=dark]{\n\n--k-text:#eee;--k-canvas-default:#000}' },
  ]);
  const light = m.light.pairs[0];
  assert.deepEqual(light.text_source, { file: 'dist/tokens.css', line: 2 });
  assert.deepEqual(light.background_source, { file: 'dist/tokens.css', line: 3 });
  const dark = m.dark.pairs[0];
  assert.deepEqual(dark.text_source, { file: 'dist/dark.css', line: 3 });
  for (const row of [light, dark]) assert.ok(!JSON.stringify(row).match(/#[0-9a-f]{3,6}/i));
});

test('a dark mode that overrides only one of the two tokens keeps the other one\'s light source', () => {
  const m = measureContrastFiles([{ path: 'x.css', text: ':root{--k-text:#111;--k-canvas-default:#fff}\n[data-theme=dark]{--k-canvas-default:#000}' }]);
  assert.equal(m.dark.pairs[0].text_source.line, 1);
  assert.equal(m.dark.pairs[0].background_source.line, 2);
});

import { declarePairs } from '../scripts/lib/tokens.mjs';

test('declared pairs: on-X text on X (Material shape), keeping the background role as the pair name', () => {
  const pairs = declarePairs(names('--md-sys-color-primary --md-sys-color-on-primary --md-sys-color-primary-container --md-sys-color-on-primary-container --md-sys-color-surface --md-sys-color-on-surface --md-sys-color-outline'));
  assert.deepEqual(pairs.map((p) => `${p.text} on ${p.background}`).sort(), [
    '--md-sys-color-on-primary on --md-sys-color-primary',
    '--md-sys-color-on-primary-container on --md-sys-color-primary-container',
    '--md-sys-color-on-surface on --md-sys-color-surface',
  ]);
  assert.ok(pairs.every((p) => p.kind === 'text' && p.pair_rule === 'declared'));
});

test('declared pairs: X-foreground on X (shadcn shape)', () => {
  const pairs = declarePairs(names('--background --foreground --primary --primary-foreground --card --card-foreground --border'));
  assert.deepEqual(pairs.map((p) => `${p.text} on ${p.background}`).sort(), [
    '--card-foreground on --card',
    '--foreground on --background',
    '--primary-foreground on --primary',
  ]);
});

test('declared pairs leave disabled tokens out and need both halves to exist', () => {
  const pairs = declarePairs(names('--x-on-disabled --x-disabled --x-on-ghost --x-accent'));
  assert.deepEqual(pairs, []);
});

test('measureContrast prefers declared pairs over derived ones and says which rule it used', () => {
  const m = measureContrast(':root{--primary:#0b3d91;--primary-foreground:#ffffff;--background:#fff;--foreground:#111}');
  assert.equal(m.measurable, true);
  assert.ok(m.light.pairs.every((p) => p.pair_rule === 'declared'));
  assert.equal(m.light.pairs.length, 2);
});

test('declared pairs on icon or border tokens are non-text, everything else is text', () => {
  const pairs = declarePairs(names('--pf-icon-brand --pf-icon-on-brand --pf-text-brand --pf-text-on-brand --pf-border-brand --pf-border-on-brand'));
  const kind = Object.fromEntries(pairs.map((p) => [p.text, p.kind]));
  assert.equal(kind['--pf-icon-on-brand'], 'non-text');
  assert.equal(kind['--pf-border-on-brand'], 'non-text');
  assert.equal(kind['--pf-text-on-brand'], 'text');
});

test('a pair whose tokens do not resolve to colours leaves the system unread, not measurable with no rows', () => {
  const m = measureContrast(':root{--primary:light-dark(#fff,#000);--primary-foreground:#fff}');
  assert.equal(m.measurable, false);
  assert.equal(m.light, null);
});

test('every declared pair says how it was declared: by name here, by docs when a published table is added', () => {
  const pairs = declarePairs(names('--a --on-a --b --b-foreground'));
  assert.ok(pairs.length >= 2);
  assert.ok(pairs.every((p) => p.declared_via === 'name'));
});

test('every measured pair counts, including hover and clicked variants (no state is dropped)', () => {
  const m = measureContrast(':root{--t-brand:#0b3d91;--t-on-brand:#fff;--t-brand-hover:#0a3377;--t-on-brand-hover:#fff;--t-brand-clicked:#e0e0ff;--t-on-brand-clicked:#fff}');
  assert.equal(m.light.pairs.length, 3);
  assert.equal(m.light.pairs.filter((p) => p.ratio < 4.5).length, 1);
});
