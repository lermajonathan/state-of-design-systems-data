import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildA3Site, mergeA3Site } from '../scripts/lib/a3site.mjs';

const reading = {
  id: 'demo',
  base: 'https://demo.example',
  note: 'nota del sitio',
  components: {
    button: { page: '/button', guidance: true },
    tabs: { page: '/tabs', guidance: false },
    accordion: { page: '/accordion', guidance: null, note: 'borderline' },
    toast: { page: null, guidance: null, shipped: false },
  },
};

test('a site reading starts unconfirmed and carries its capture date', () => {
  const a = buildA3Site(reading, { seen: '2026-11-20' });
  assert.equal(a.confirmed, false);
  assert.equal(a.seen, '2026-11-20');
  assert.equal(a.base, 'https://demo.example');
});

test('counts separate guidance, no guidance, undecided and not shipped', () => {
  const a = buildA3Site(reading, { seen: '2026-11-20' });
  assert.deepEqual(
    { w: a.with_guidance, wo: a.without_guidance, u: a.undecided, n: a.not_shipped, s: a.shipped },
    { w: 1, wo: 1, u: 1, n: 1, s: 3 },
  );
});

test('a component without a shipped flag counts as shipped', () => {
  const a = buildA3Site({ ...reading, components: { button: { page: '/b', guidance: true } } }, { seen: 'x' });
  assert.equal(a.shipped, 1);
});

test('a not shipped component never counts toward guidance', () => {
  const a = buildA3Site(
    { ...reading, components: { toast: { page: null, guidance: true, shipped: false } } },
    { seen: 'x' },
  );
  assert.equal(a.with_guidance, 0);
  assert.equal(a.not_shipped, 1);
});

test('evidence urls are listed once and skip empty pages', () => {
  const a = buildA3Site(reading, { seen: 'x' });
  assert.deepEqual(a.evidence, ['/button', '/tabs', '/accordion']);
});

test('merging adds A3_site and leaves every other field untouched', () => {
  const draft = { id: 'demo', A3: { read: 0 }, review: { x: 1 } };
  const out = mergeA3Site(draft, reading, { seen: '2026-11-20' });
  assert.deepEqual(out.A3, { read: 0 });
  assert.deepEqual(out.review, { x: 1 });
  assert.equal(out.A3_site.with_guidance, 1);
  assert.equal(draft.A3_site, undefined);
});

test('merging refuses a reading for another system', () => {
  assert.throws(() => mergeA3Site({ id: 'other' }, reading, { seen: 'x' }), /demo/);
});

test('merging never overwrites a confirmed reading', () => {
  const draft = { id: 'demo', A3_site: { confirmed: true } };
  assert.throws(() => mergeA3Site(draft, reading, { seen: 'x' }), /confirm/i);
});
