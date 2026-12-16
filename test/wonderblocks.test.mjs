import test from 'node:test';
import assert from 'node:assert/strict';
import { readWonderBlocksTokens, declareWonderBlocksPairs, measureWonderBlocksThemes } from '../scripts/lib/wonderblocks.mjs';

// Same shape as `dist/css/vars.css` in @khanacademy/wonder-blocks-tokens: one block per theme, one custom property per line, plain values.
const VARS = `:root, [data-wb-theme='default'] {--wb-border-radius-radius_0: 0px;
--wb-semanticColor-core-foreground-instructive-default: #1865f2;
--wb-semanticColor-core-foreground-neutral-default: #5f6167;
--wb-semanticColor-core-foreground-neutral-strong: #21242c;
--wb-semanticColor-core-foreground-knockout-default: #ffffff;
--wb-semanticColor-core-background-base-subtle: #f7f8fa;
--wb-semanticColor-core-background-base-default: #ffffff;
--wb-semanticColor-core-background-instructive-default: #1865f2;
--wb-boxShadow-low: 0 2px 2px 0 rgba(33,36,44,0.16);
}
[data-wb-theme='syl-dark'] {--wb-border-radius-radius_0: 0px;
--wb-semanticColor-core-foreground-instructive-default: #6C82FF;
--wb-semanticColor-core-foreground-neutral-default: #CBCBCD;
--wb-semanticColor-core-foreground-neutral-strong: #EDEDEE;
--wb-semanticColor-core-foreground-knockout-default: #151521;
--wb-semanticColor-core-background-base-subtle: #151521;
--wb-semanticColor-core-background-base-default: #252531;
--wb-semanticColor-core-background-instructive-default: #5753FA;
}
[data-wb-theme='thunderblocks'] {--wb-border-radius-radius_0: 0px;
--wb-semanticColor-core-foreground-neutral-strong: #ff00ff;
--wb-semanticColor-core-background-base-default: #ff00ff;
}
`;
const files = (parts = {}) => Object.entries({ 'dist/css/vars.css': VARS, ...parts }).filter(([, t]) => t !== undefined).map(([path, text]) => ({ path, text }));

test('each theme is read from its own block: default is light, syl-dark is dark, thunderblocks is not read', () => {
  const light = readWonderBlocksTokens(VARS, 'light');
  const dark = readWonderBlocksTokens(VARS, 'dark');
  assert.equal(light['--wb-semanticColor-core-foreground-neutral-strong'].value, '#21242c');
  assert.equal(dark['--wb-semanticColor-core-foreground-neutral-strong'].value, '#EDEDEE');
  assert.equal(light['--wb-semanticColor-core-background-base-default'].value, '#ffffff');
  assert.equal(dark['--wb-semanticColor-core-background-base-default'].value, '#252531');
  assert.equal(light['--wb-boxShadow-low'].value, '0 2px 2px 0 rgba(33,36,44,0.16)');
  assert.equal(light['--wb-semanticColor-core-foreground-neutral-strong'].line, 4);
  assert.equal(dark['--wb-semanticColor-core-foreground-neutral-strong'].line, 14);
});

test('wonder blocks rule: neutral strong, neutral default and instructive default text on the base default (page) and base subtle (surface) backgrounds; knockout and status text are left out', () => {
  const pairs = declareWonderBlocksPairs(Object.keys(readWonderBlocksTokens(VARS, 'light')));
  assert.equal(pairs.length, 6);
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.ok(!pairs.some((p) => /knockout/.test(p.text) || /instructive/.test(p.background)));
  assert.deepEqual([...new Set(pairs.filter((p) => p.background.endsWith('base-default')).map((p) => p.background_role))], ['page']);
  assert.deepEqual([...new Set(pairs.filter((p) => p.background.endsWith('base-subtle')).map((p) => p.background_role))], ['surface']);
});

test('measured in light and dark from the one css file', () => {
  const result = measureWonderBlocksThemes(files());
  assert.equal(result.measurable, true);
  assert.equal(result.light.pairs.length, 6);
  assert.equal(result.dark.pairs.length, 6);
  const light = result.light.pairs.find((p) => p.text.endsWith('neutral-strong') && p.background.endsWith('base-default'));
  assert.ok(light.ratio > 15 && light.ratio < 16, `ratio ${light.ratio}`);
  assert.equal(light.text_source.file, 'dist/css/vars.css');
  const dark = result.dark.pairs.find((p) => p.text.endsWith('instructive-default') && p.background.endsWith('base-default'));
  assert.ok(dark.ratio > 3 && dark.ratio < 6, `ratio ${dark.ratio}`);
});

test('no vars.css or no dark block: not measurable, or light only', () => {
  assert.deepEqual(measureWonderBlocksThemes([]), { measurable: false, light: null, dark: null });
  const lightOnly = measureWonderBlocksThemes(files({ 'dist/css/vars.css': VARS.slice(0, VARS.indexOf("[data-wb-theme='syl-dark']")) }));
  assert.equal(lightOnly.measurable, true);
  assert.equal(lightOnly.dark, null);
});
