import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePalettes, resolveAliasTokens, declareFluentPairs, measureFluentThemes } from '../scripts/lib/jstokens.mjs';

const colors = `/* !!! DO NOT EDIT !!! */ export const grey = {
    '14': '#242424',
    '16': '#292929',
    '26': '#424242'
};
export const white = '#ffffff';
export const black = '#000000';
export const whiteAlpha = {
    '40': 'rgba(255, 255, 255, 0.4)'
};
`;
const brands = `export const brandWeb = {
    70: \`#115ea3\`,
    80: \`#0f6cbd\`
};
export const brandTeams = {
    80: \`#5b5fc7\`
};
`;
const light = `import { grey, white } from "../global/colors.js";
export const generateColorTokens = (brand)=>({
        colorNeutralForeground1: grey[14],
        colorNeutralForeground2: grey[26],
        colorNeutralForeground1Hover: grey[14],
        colorNeutralForegroundOnBrand: white,
        colorNeutralForegroundDisabled: whiteAlpha[40],
        colorNeutralBackground1: white,
        colorNeutralBackground2: grey[16],
        colorBrandBackground: brand[80],
        colorBrandForegroundLink: brand[70],
        colorNeutralBackgroundInverted: grey[16],
        colorNeutralForegroundInverted: white,
        colorSubtleBackground: 'transparent',
        colorNeutralShadowKey: 'rgba(0,0,0,0.14)'
    });
`;
const dark = light.replace('colorNeutralBackground1: white', 'colorNeutralBackground1: grey[16]').replace('colorNeutralBackgroundInverted: grey[16]', 'colorNeutralBackgroundInverted: white').replace('colorNeutralForegroundInverted: white', 'colorNeutralForegroundInverted: grey[14]').replace('colorBrandBackground: brand[80]', 'colorBrandBackground: brand[70]');

test('reads numeric-keyed palettes and plain colour constants, in quotes or backticks', () => {
  const p = parsePalettes(colors + brands);
  assert.equal(p.grey['14'], '#242424');
  assert.equal(p.white, '#ffffff');
  assert.equal(p.brandWeb['80'], '#0f6cbd');
  assert.equal(p.whiteAlpha['40'], 'rgba(255, 255, 255, 0.4)');
});

test('resolves alias tokens against the palettes and the chosen brand; literals that are not colours are skipped', () => {
  const p = parsePalettes(colors + brands);
  const t = resolveAliasTokens(light, p, 'brandWeb');
  assert.equal(t.colorNeutralForeground1, '#242424');
  assert.equal(t.colorNeutralForegroundOnBrand, '#ffffff');
  assert.equal(t.colorBrandBackground, '#0f6cbd');
  assert.equal(t.colorNeutralForegroundDisabled, 'rgba(255, 255, 255, 0.4)');
  assert.equal(t.colorSubtleBackground, undefined);
  assert.equal(t.colorNeutralShadowKey, undefined);
});

test('fluent rule: neutral text and brand link on the page and card backgrounds, OnBrand on the brand fill, inverted on the inverted background', () => {
  const names = Object.keys(resolveAliasTokens(light, parsePalettes(colors + brands), 'brandWeb'));
  const pairs = declareFluentPairs(names);
  const has = (t, b) => pairs.some((p) => p.text === t && p.background === b);
  assert.ok(has('colorNeutralForeground1', 'colorNeutralBackground1'));
  assert.ok(has('colorNeutralForeground2', 'colorNeutralBackground2'));
  assert.ok(has('colorBrandForegroundLink', 'colorNeutralBackground1'));
  assert.ok(has('colorNeutralForegroundOnBrand', 'colorBrandBackground'));
  assert.ok(has('colorNeutralForegroundInverted', 'colorNeutralBackgroundInverted'));
  assert.ok(!pairs.some((p) => /Hover|Pressed|Selected|Disabled/.test(p.text)));
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
});

test('measures web light and web dark from the pinned token files and keeps each source path', () => {
  const r = measureFluentThemes([
    { path: '@fluentui/tokens@1.0.0-alpha.24/lib/global/colors.js', text: colors },
    { path: '@fluentui/tokens@1.0.0-alpha.24/lib/global/brandColors.js', text: brands },
    { path: '@fluentui/tokens@1.0.0-alpha.24/lib/alias/lightColor.js', text: light },
    { path: '@fluentui/tokens@1.0.0-alpha.24/lib/alias/darkColor.js', text: dark },
    { path: '@fluentui/tokens@1.0.0-alpha.24/lib/alias/teamsDarkColor.js', text: dark.replace('#', '') },
  ], { brand: 'brandWeb' });
  assert.equal(r.measurable, true);
  const p = r.light.pairs.find((x) => x.text === 'colorNeutralForeground1' && x.background === 'colorNeutralBackground1');
  assert.equal(p.ratio, 15.52);
  assert.ok(p.text_source.file.endsWith('alias/lightColor.js'));
  assert.ok(r.dark.pairs.every((x) => x.background_source.file.endsWith('alias/darkColor.js')));
});

test('is not measurable without the light alias file, the palettes or any pair', () => {
  assert.equal(measureFluentThemes([{ path: 'lib/alias/lightColor.js', text: light }], { brand: 'brandWeb' }).measurable, false);
  assert.equal(measureFluentThemes([{ path: 'lib/global/colors.js', text: colors }, { path: 'lib/global/brandColors.js', text: brands }], { brand: 'brandWeb' }).measurable, false);
});
