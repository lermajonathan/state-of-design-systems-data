import test from 'node:test';
import assert from 'node:assert/strict';
import { declareEuiPairs, measureEuiThemes } from '../scripts/lib/eui.mjs';

// Same shape as `lib/eui_theme_borealis_light.json` and `_dark.json` in @elastic/eui-theme-borealis: one flat object of theme variables.
const light = {
  euiPageBackgroundColor: '#ECF1F9',
  euiColorBackgroundBasePlain: '#FFFFFF',
  euiColorTextParagraph: '#384861',
  euiColorTextHeading: '#111C2C',
  euiColorTextSubdued: '#516381',
  euiColorTextDanger: '#A71627',
  euiLinkColor: '#0B64DD',
  euiColorTextNeutral: '#516381',
  euiColorTextDisabled: '#C2CAD8',
  euiBorderRadius: '6px',
  euiZDataGrid: 3000,
};
const dark = { ...light, euiPageBackgroundColor: '#07101F', euiColorBackgroundBasePlain: '#111C2C', euiColorTextParagraph: '#B4C1D5', euiColorTextHeading: '#E3E8F2' };
const files = (l = light, d = dark) => [
  { path: '@elastic/eui-theme-borealis@8.2.0/lib/eui_theme_borealis_light.json', text: JSON.stringify(l) },
  { path: '@elastic/eui-theme-borealis@8.2.0/lib/eui_theme_borealis_dark.json', text: JSON.stringify(d) },
];

test('eui rule: text tones and link on the page and the plain base backgrounds; disabled and viz tones are left out', () => {
  const pairs = declareEuiPairs(Object.keys(light));
  assert.deepEqual([...new Set(pairs.map((p) => p.text))], ['euiColorTextParagraph', 'euiColorTextHeading', 'euiColorTextSubdued', 'euiColorTextDanger', 'euiLinkColor']);
  assert.equal(pairs.length, 10);
  assert.deepEqual([...new Set(pairs.map((p) => `${p.background}:${p.background_role}`))], ['euiPageBackgroundColor:page', 'euiColorBackgroundBasePlain:surface']);
  assert.ok(pairs.every((p) => p.kind === 'text' && p.pair_rule === 'declared' && p.declared_via === 'name'));
  assert.deepEqual(declareEuiPairs(['euiColorTextParagraph']), []);
});

test('light and dark come from their own JSON files; non-string values are left out', () => {
  const r = measureEuiThemes(files());
  assert.equal(r.measurable, true);
  assert.equal(r.light.pairs.length, 10);
  assert.equal(r.dark.pairs.length, 10);
  const lightP = r.light.pairs.find((p) => p.text === 'euiColorTextParagraph' && p.background === 'euiColorBackgroundBasePlain');
  assert.ok(lightP.ratio > 9.2 && lightP.ratio < 9.3);
  const darkP = r.dark.pairs.find((p) => p.text === 'euiColorTextParagraph' && p.background === 'euiColorBackgroundBasePlain');
  assert.ok(darkP.ratio > 9.3 && darkP.ratio < 9.5);
  assert.equal(lightP.text_source.file.endsWith('lib/eui_theme_borealis_light.json'), true);
});

test('a missing dark file leaves dark null; a missing or unreadable light file is unread, not zero', () => {
  const lightOnly = [files()[0]];
  const r = measureEuiThemes(lightOnly);
  assert.equal(r.measurable, true);
  assert.equal(r.dark, null);
  assert.deepEqual(measureEuiThemes([]), { measurable: false, light: null, dark: null });
  assert.equal(measureEuiThemes([{ path: 'lib/eui_theme_borealis_light.json', text: 'nope' }]).measurable, false);
});
