import test from 'node:test';
import assert from 'node:assert/strict';
import { readPrimeuixPreset, resolvePrimeuixColors, declarePrimeuixPairs, measurePrimeuixThemes } from '../scripts/lib/primeuix.mjs';

// Same shape as `dist/aura/base/index.mjs` in @primeuix/themes: minified, unquoted keys, `{path}` aliases and light-dark() values.
const MJS = `var r={borderRadius:{none:"0",md:"6px"},slate:{50:"#f8fafc",300:"#cbd5e1",400:"#94a3b8",500:"#64748b",600:"#475569",700:"#334155",800:"#1e293b",900:"#0f172a",950:"#020617"},zinc:{50:"#fafafa",300:"#d4d4d8",400:"#a1a1aa",500:"#71717a",600:"#52525b",700:"#3f3f46",800:"#27272a",900:"#18181b",950:"#09090b"},emerald:{500:"#10b981"}},e={typography:{lineHeight:"1.5",fontFamily:"inherit"},primary:{500:"{emerald.500}",color:"light-dark({primary.500}, {primary.400})"},formField:{shadow:"0 0 #0000, 0 0 #0000, 0 1px 2px 0 rgba(18, 18, 23, 0.05)",background:"light-dark({surface.0}, {surface.950})",color:"light-dark({surface.700}, {surface.0})"},content:{borderRadius:"{border.radius.md}",background:"light-dark({surface.0}, {surface.900})",color:"{text.color}"},surface:{0:"#ffffff",50:"light-dark({slate.50}, {zinc.50})",300:"light-dark({slate.300}, {zinc.300})",400:"light-dark({slate.400}, {zinc.400})",500:"light-dark({slate.500}, {zinc.500})",600:"light-dark({slate.600}, {zinc.600})",700:"light-dark({slate.700}, {zinc.700})",800:"light-dark({slate.800}, {zinc.800})",900:"light-dark({slate.900}, {zinc.900})",950:"light-dark({slate.950}, {zinc.950})"},text:{color:"light-dark({surface.700}, {surface.0})",hoverColor:"light-dark({surface.800}, {surface.0})",mutedColor:"light-dark({surface.500}, {surface.400})",hoverMutedColor:"light-dark({surface.600}, {surface.300})"}},a={primitive:r,semantic:e};export{a as default,r as primitive,e as semantic};`;
const file = (text = MJS) => ({ path: '@primeuix/themes@3.1.1/dist/aura/base/index.mjs', text });

test('the minified module is read as data: primitive and semantic trees, numeric keys, strings with commas kept whole', () => {
  const preset = readPrimeuixPreset(MJS);
  assert.equal(preset.primitive.slate[700], '#334155');
  assert.equal(preset.semantic.text.color, 'light-dark({surface.700}, {surface.0})');
  assert.match(preset.semantic.formField.shadow, /rgba\(18, 18, 23, 0\.05\)$/);
});

test('aliases and light-dark() resolve per mode through nested references', () => {
  const light = resolvePrimeuixColors(MJS, 'light');
  const dark = resolvePrimeuixColors(MJS, 'dark');
  assert.equal(light['text.color'], '#334155');
  assert.equal(dark['text.color'], '#ffffff');
  assert.equal(light['text.mutedColor'], '#64748b');
  assert.equal(dark['text.mutedColor'], '#a1a1aa');
  assert.equal(light['formField.background'], '#ffffff');
  assert.equal(dark['formField.background'], '#09090b');
  assert.equal(light['content.background'], '#ffffff');
  assert.equal(dark['content.background'], '#18181b');
  assert.equal(light['primary.color'], '#10b981');
});

test('a value that cannot be resolved is left out, not guessed', () => {
  const light = resolvePrimeuixColors(MJS, 'light');
  assert.equal(light['content.borderRadius'], undefined);
  assert.equal(light['primary.color'] === undefined || /^#/.test(light['primary.color']), true);
});

test('primeuix rule: four text tokens on formField.background (page) and content.background (surface)', () => {
  const pairs = declarePrimeuixPairs(['text.color', 'text.hoverColor', 'text.mutedColor', 'text.hoverMutedColor', 'text.other', 'formField.background', 'content.background']);
  assert.equal(pairs.length, 8);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === 'formField.background').map((p) => p.background_role))], ['page']);
  assert.deepEqual([...new Set(pairs.filter((p) => p.background === 'content.background').map((p) => p.background_role))], ['surface']);
});

test('measured in light and dark', () => {
  const result = measurePrimeuixThemes([file()]);
  assert.equal(result.measurable, true);
  assert.equal(result.light.pairs.length, 8);
  assert.equal(result.dark.pairs.length, 8);
  const row = result.light.pairs.find((p) => p.text === 'text.color' && p.background === 'content.background');
  assert.ok(row.ratio > 9 && row.ratio < 11, `ratio ${row.ratio}`);
  assert.equal(row.text_source.file, '@primeuix/themes@3.1.1/dist/aura/base/index.mjs');
});

test('file missing or not plain data: not measurable instead of guessing', () => {
  assert.deepEqual(measurePrimeuixThemes([]), { measurable: false, light: null, dark: null });
  assert.deepEqual(measurePrimeuixThemes([file('export default makeTheme();')]), { measurable: false, light: null, dark: null });
});
