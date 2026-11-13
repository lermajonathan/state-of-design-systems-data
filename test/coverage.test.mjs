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
