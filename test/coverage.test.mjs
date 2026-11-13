import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalise, matchesPattern, coverage, unclaimedMatches } from '../scripts/lib/coverage.mjs';

const patterns = [
  { name: 'Text input', aliases: [], added: ['TextField'] },
  { name: 'Modal', aliases: ['Dialog', 'Popup'], added: [] },
  { name: 'Toggle', aliases: ['Switch'], added: [] },
];

test('normalising ignores case, spaces, hyphens and underscores', () => {
  assert.equal(normalise('Text-Input'), 'textinput');
  assert.equal(normalise('text_input '), 'textinput');
  assert.equal(normalise('TextInput'), 'textinput');
});

test('a component matches a pattern by name, alias or added alias', () => {
  assert.equal(matchesPattern('text-input', patterns[0]), true);
  assert.equal(matchesPattern('TextField', patterns[0]), true);
  assert.equal(matchesPattern('dialog', patterns[1]), true);
  assert.equal(matchesPattern('Drawer', patterns[1]), false);
});

test('coverage counts mapped patterns whose component name is eligible', () => {
  const r = coverage({ 'Text input': 'TextField', Modal: 'Dialog', Toggle: null }, patterns);
  assert.deepEqual(r.covered, ['Text input', 'Modal']);
  assert.equal(r.points, 67);
});

test('coverage rejects a mapping whose name is not a known alias', () => {
  assert.throws(() => coverage({ Modal: 'Drawer' }, patterns), /Drawer.*Modal/);
});

test('coverage rejects one component mapped to two patterns', () => {
  const p = [{ name: 'A', aliases: ['X'], added: [] }, { name: 'B', aliases: ['X'], added: [] }];
  assert.throws(() => coverage({ A: 'X', B: 'X' }, p), /more than one/);
});

test('lists shipped components that match a pattern left uncovered', () => {
  const r = unclaimedMatches({ Modal: null, Toggle: 'Switch' }, ['Dialog', 'Switch', 'Button'], patterns);
  assert.deepEqual(r, [{ pattern: 'Modal', component: 'Dialog' }]);
});

import { candidateMapping } from '../scripts/lib/coverage.mjs';

test('candidate mapping prefers the pattern name over an alias and uses each component once', () => {
  const found = [{ name: 'Dialog', path: 'a/Dialog' }, { name: 'Modal', path: 'a/Modal' }, { name: 'Switch', path: 'a/Switch' }];
  const mapping = candidateMapping(found, patterns);
  assert.equal(mapping.Modal.component, 'Modal');
  assert.equal(mapping.Toggle.component, 'Switch');
  assert.equal(mapping['Text input'], null);
});

test('candidate mapping keeps the path where each component was found', () => {
  const mapping = candidateMapping([{ name: 'TextField', path: 'src/TextField/index.js' }], patterns);
  assert.deepEqual(mapping['Text input'], { component: 'TextField', path: 'src/TextField/index.js' });
});

test('candidate mapping never maps one component to two patterns', () => {
  const twice = [{ name: 'Popup', path: 'p' }];
  const both = [{ name: 'Modal', aliases: ['Popup'], added: [] }, { name: 'Overlay', aliases: ['Popup'], added: [] }];
  const mapping = candidateMapping(twice, both);
  assert.equal(mapping.Modal.component, 'Popup');
  assert.equal(mapping.Overlay, null);
});

test('candidate mapping works from the output of coverage', () => {
  const mapping = candidateMapping([{ name: 'Dialog', path: 'd' }], patterns);
  const asComponents = Object.fromEntries(Object.entries(mapping).map(([k, v]) => [k, v ? v.component : null]));
  assert.deepEqual(coverage(asComponents, patterns).covered, ['Modal']);
});
