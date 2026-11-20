import test from 'node:test';
import assert from 'node:assert/strict';
import { parseScssMaps, parseScssVariables } from '../scripts/lib/scss.mjs';
import { declareGovukPairs, measureGovukTheme, declareUswdsPairs, measureUswdsTheme } from '../scripts/lib/scssthemes.mjs';

// ---- parser ----------------------------------------------------------------
test('parses nested maps with quoted, numeric and bare keys, comments, booleans and trailing commas', () => {
  const text = `
// a comment with $fake: (1: #000)
$palette: (
  "blue": (
    5: #eff6fb, /* block comment */
    "vivid": (
      60: #005ea2,
      90: false,
    ),
  ),
  name: "x"
);
$other: (a: #fff);
`;
  const maps = parseScssMaps(text);
  assert.deepEqual(Object.keys(maps).sort(), ['$other', '$palette']);
  assert.equal(maps.$palette.blue[5], '#eff6fb');
  assert.equal(maps.$palette.blue.vivid[60], '#005ea2');
  assert.equal(maps.$palette.blue.vivid[90], false);
  assert.equal(maps.$palette.name, 'x');
  assert.equal(maps.$other.a, '#fff');
});

test('ignores variables that are not maps and function calls it cannot read', () => {
  const maps = parseScssMaps('$x: 4px;\n$y: map.merge($a, $b);\n$z: (k: #000000);');
  assert.deepEqual(Object.keys(maps), ['$z']);
});

test('reads plain variable assignments, with or without !default', () => {
  const vars = parseScssVariables(`$theme-text-color: "ink" !default;
$theme-color-primary-darkest: false !default;
$theme-body-background-color: "white";
$size: 4px;`);
  assert.equal(vars['$theme-text-color'], 'ink');
  assert.equal(vars['$theme-color-primary-darkest'], false);
  assert.equal(vars['$theme-body-background-color'], 'white');
  assert.equal('$size' in vars, false);
});

// ---- GOV.UK ----------------------------------------------------------------
const govukPalette = {
  path: 'govuk-frontend@6.6.0/dist/govuk/settings/_colours-palette--internal.scss',
  text: `$govuk-palette: (
  "blue": ("primary": #1d70b8, "tint-95": #f4f8fb, "shade-50": #0f385c, "shade-10": #1a65a6),
  "black": ("primary": #0b0c0c, "tint-25": #484949),
  "purple": ("primary": #54319f),
  "red": ("primary": #ca3535),
  "yellow": ("primary": #ffdd00),
  "white": #ffffff
);`,
};
const govukFunctional = {
  path: 'govuk-frontend@6.6.0/dist/govuk/settings/_colours-functional.scss',
  text: `$govuk-default-functional-colours: (
  (
    "brand": (name: "blue"),
    "text": (name: "black"),
    "inverse-text": (name: "white"),
    "body-background": (name: "white"),
    "print-text": #000000,
    "secondary-text": (name: "black", variant: "tint-25"),
    "focus": (name: "yellow"),
    "focus-text": (name: "black"),
    "error": (name: "red"),
    "link": (name: "blue", variant: "shade-10"),
    "link-visited": (name: "purple"),
    "link-hover": (name: "blue", variant: "shade-50"),
    "link-active": (name: "black"),
    "surface-background": (name: "blue", variant: "tint-95"),
    "surface-text": (name: "black")
  )
);`,
};

test('govuk rule: page text and links on body-background, surface-text on surface-background, inverse-text on brand, focus-text on focus', () => {
  const names = ['text', 'secondary-text', 'link', 'link-visited', 'link-hover', 'link-active', 'error', 'body-background', 'surface-background', 'surface-text', 'inverse-text', 'brand', 'focus', 'focus-text', 'print-text'];
  const pairs = declareGovukPairs(names);
  const key = (p) => `${p.text} on ${p.background}`;
  assert.deepEqual(
    pairs.filter((p) => p.background === 'body-background').map((p) => p.text).sort(),
    ['error', 'link', 'link-active', 'link-hover', 'link-visited', 'secondary-text', 'text'],
  );
  assert.ok(pairs.map(key).includes('surface-text on surface-background'));
  assert.ok(pairs.map(key).includes('inverse-text on brand'));
  assert.ok(pairs.map(key).includes('focus-text on focus'));
  assert.equal(pairs.length, 10);
  assert.ok(!pairs.some((p) => p.text === 'print-text'));
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
  assert.deepEqual(
    Object.fromEntries(pairs.filter((p) => !['body-background'].includes(p.background)).map((p) => [p.background, p.background_role])),
    { 'surface-background': 'layer', brand: 'emphasis', focus: 'emphasis' },
  );
});

test('govuk resolves functional colours through the palette as text, without running Sass', () => {
  const r = measureGovukTheme([govukPalette, govukFunctional]);
  assert.equal(r.measurable, true);
  assert.equal(r.dark, null);
  const row = (text, background) => r.light.pairs.find((p) => p.text === text && p.background === background);
  assert.equal(row('text', 'body-background').ratio, 19.58);
  assert.equal(row('secondary-text', 'body-background').ratio, 9.03);
  assert.equal(row('link', 'body-background').ratio, 6.07);
  assert.equal(row('error', 'body-background').ratio, 5.15);
  assert.equal(row('inverse-text', 'brand').ratio, 5.16);
  assert.equal(row('surface-text', 'surface-background').ratio, 18.34);
  assert.equal(row('focus-text', 'focus').ratio, 14.54);
  assert.equal(r.light.pairs.length, 10);
  assert.match(row('text', 'body-background').text_source.file, /_colours-functional\.scss$/);
});

test('govuk is not measurable without the palette or the functional map', () => {
  assert.equal(measureGovukTheme([govukFunctional]).measurable, false);
  assert.equal(measureGovukTheme([govukPalette]).measurable, false);
});

// ---- USWDS -----------------------------------------------------------------
const uswdsSettings = {
  path: '@uswds/uswds@3.14.0/packages/uswds-core/src/styles/settings/_settings-color.scss',
  text: `$theme-color-base-lightest: "gray-5" !default;
$theme-color-base-lighter: "gray-cool-10" !default;
$theme-color-base-darker: "gray-cool-70" !default;
$theme-color-base-ink: "gray-90" !default;
$theme-color-primary: "blue-60v" !default;
$theme-color-primary-dark: "blue-warm-70v" !default;
$theme-color-primary-darker: "blue-warm-80v" !default;
$theme-body-background-color: "white" !default;
$theme-text-color: "ink" !default;
$theme-text-reverse-color: "white" !default;
$theme-link-color: "primary" !default;
$theme-link-visited-color: "violet-70v" !default;
$theme-link-hover-color: "primary-dark" !default;
$theme-link-active-color: "primary-darker" !default;
$theme-link-reverse-color: "base-lighter" !default;
$theme-link-reverse-hover-color: "base-lightest" !default;
$theme-link-reverse-active-color: "white" !default;`,
};
const uswdsPalette = (name, body) => ({ path: `@uswds/uswds@3.14.0/packages/uswds-core/src/styles/tokens/color/_${name}.scss`, text: body });
const uswdsPalettes = [
  uswdsPalette('blue', '$system-color-blue: ("blue": (60: #2c608a, "vivid": (60: #005ea2)));'),
  uswdsPalette('blue-warm', '$system-color-blue-warm: ("blue-warm": (70: #2f4668, "vivid": (70: #1a4480, 80: #162e51)));'),
  uswdsPalette('violet', '$system-color-violet: ("violet": (70: #3d2866, "vivid": (70: #54278f)));'),
  uswdsPalette('gray', '$system-color-gray: ("gray": (5: #f0f0f0, 90: #1b1b1b));'),
  uswdsPalette('gray-cool', '$system-color-gray-cool: ("gray-cool": (10: #dfe1e2, 70: #3d4551));'),
];

test('uswds rule: text and links on the body background; reverse text and reverse links on base-darker', () => {
  const names = ['theme-body-background-color', 'theme-text-color', 'theme-link-color', 'theme-link-visited-color', 'theme-link-hover-color', 'theme-link-active-color',
    'theme-text-reverse-color', 'theme-link-reverse-color', 'theme-link-reverse-hover-color', 'theme-link-reverse-active-color', 'theme-color-base-darker'];
  const pairs = declareUswdsPairs(names);
  assert.equal(pairs.length, 9);
  assert.deepEqual(pairs.filter((p) => p.background_role === 'page').map((p) => p.background), Array(5).fill('theme-body-background-color'));
  assert.deepEqual(pairs.filter((p) => p.background_role === 'inverse').map((p) => p.background), Array(4).fill('theme-color-base-darker'));
  assert.ok(pairs.every((p) => p.pair_rule === 'declared' && p.declared_via === 'name' && p.kind === 'text'));
});

test('uswds resolves a setting through theme aliases and system palettes (vivid grades, hyphenated families) as text', () => {
  const r = measureUswdsTheme([uswdsSettings, ...uswdsPalettes]);
  assert.equal(r.measurable, true);
  assert.equal(r.dark, null);
  const row = (text, background) => r.light.pairs.find((p) => p.text === text && p.background === background);
  assert.equal(row('theme-text-color', 'theme-body-background-color').ratio, 17.22);
  assert.equal(row('theme-link-color', 'theme-body-background-color').ratio, 6.72);
  assert.equal(row('theme-link-visited-color', 'theme-body-background-color').ratio, 10.17);
  assert.equal(row('theme-link-hover-color', 'theme-body-background-color').ratio, 9.62);
  assert.equal(row('theme-link-active-color', 'theme-body-background-color').ratio, 13.6);
  assert.equal(row('theme-text-reverse-color', 'theme-color-base-darker').ratio, 9.68);
  assert.equal(row('theme-link-reverse-color', 'theme-color-base-darker').ratio, 7.38);
  assert.equal(row('theme-link-reverse-hover-color', 'theme-color-base-darker').ratio, 8.49);
  assert.equal(r.light.pairs.length, 9);
});

test('uswds leaves a pair out when a setting does not resolve to a plain colour', () => {
  const broken = { ...uswdsSettings, text: uswdsSettings.text.replace('"violet-70v"', '"violet-99v"') };
  const r = measureUswdsTheme([broken, ...uswdsPalettes]);
  assert.equal(r.measurable, true);
  assert.equal(r.light.pairs.length, 8);
  assert.ok(!r.light.pairs.some((p) => p.text === 'theme-link-visited-color'));
});

test('uswds is not measurable without the settings file or without palettes', () => {
  assert.equal(measureUswdsTheme(uswdsPalettes).measurable, false);
  assert.equal(measureUswdsTheme([uswdsSettings]).measurable, false);
});
