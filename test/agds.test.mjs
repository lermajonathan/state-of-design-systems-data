import test from 'node:test';
import assert from 'node:assert/strict';
import { readAgdsTheme, declareAgdsPairs, measureAgdsTheme } from '../scripts/lib/agds.mjs';

// Same shape as `src/core/goldTheme.ts` in @ag.ds-next/react: a TypeScript object with camelCase keys, light* and dark*.
const source = `import { Theme } from './theme';

// Default theme from GOLD.
export const goldTheme: Theme = {
	lightForegroundText: '#313131',
	lightForegroundAction: '#00698f',
	lightForegroundFocus: '#9263de',
	lightForegroundMuted: '#626262',
	lightBackgroundBody: '#ffffff',
	lightBackgroundShade: '#f5f5f5',
	lightBackgroundBodyAlt: '#ebebeb',
	lightOverlay: 'rgba(0, 0, 0, 0.8)', // not a pair token
	darkForegroundText: '#ffffff',
	darkForegroundAction: '#61daff',
	darkForegroundFocus: '#c390f9',
	darkForegroundMuted: '#bdd2d7',
	darkBackgroundBody: '#135e70',
	darkBackgroundShade: '#104f5f',
	darkBackgroundBodyAlt: '#0d414d',
} as const;
`;
const file = (text = source) => ({ path: 'src/core/goldTheme.ts', text });

test('the theme object is read as text: key, colour and line', () => {
	const t = readAgdsTheme(source);
	assert.equal(t.values.lightForegroundText, '#313131');
	assert.equal(t.values.darkBackgroundShade, '#104f5f');
	assert.equal(t.lines.lightForegroundText, 5);
	assert.equal(t.values.lightOverlay, 'rgba(0, 0, 0, 0.8)');
});

test('agds rule: text, muted and action on body and shade; focus and alt backgrounds are left out', () => {
	const names = Object.keys(readAgdsTheme(source).values);
	const light = declareAgdsPairs(names, 'light');
	assert.deepEqual(light.map((p) => `${p.text}>${p.background}`), [
		'lightForegroundText>lightBackgroundBody', 'lightForegroundText>lightBackgroundShade',
		'lightForegroundMuted>lightBackgroundBody', 'lightForegroundMuted>lightBackgroundShade',
		'lightForegroundAction>lightBackgroundBody', 'lightForegroundAction>lightBackgroundShade',
	]);
	assert.ok(light.every((p) => p.kind === 'text' && p.pair_rule === 'declared' && p.declared_via === 'name'));
	assert.deepEqual(light.map((p) => p.background_role), ['page', 'surface', 'page', 'surface', 'page', 'surface']);
	assert.equal(declareAgdsPairs(names, 'dark').length, 6);
	assert.deepEqual(declareAgdsPairs(['lightForegroundText'], 'light'), []);
});

test('light and dark are measured separately from the same object', () => {
	const r = measureAgdsTheme([file()]);
	assert.equal(r.measurable, true);
	assert.equal(r.light.pairs.length, 6);
	assert.equal(r.dark.pairs.length, 6);
	const text = r.light.pairs.find((p) => p.text === 'lightForegroundText' && p.background === 'lightBackgroundBody');
	assert.ok(text.ratio > 12.9 && text.ratio < 13.1);
	assert.equal(text.text_source.file, 'src/core/goldTheme.ts');
	assert.equal(text.text_source.line, 5);
	const dark = r.dark.pairs.find((p) => p.text === 'darkForegroundText' && p.background === 'darkBackgroundBody');
	assert.ok(dark.ratio > 6 && dark.ratio < 8);
});

test('missing or unreadable file is unread, not zero', () => {
	assert.deepEqual(measureAgdsTheme([]), { measurable: false, light: null, dark: null });
	assert.equal(measureAgdsTheme([file('export const x = {}')]).measurable, false);
});
