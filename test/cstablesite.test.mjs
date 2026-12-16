import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCStableSite, mergeCStableSite } from '../scripts/lib/cstablesite.mjs';

const draft = {
  id: 'demo',
  C_names: { mapping: { Button: { component: 'Button', path: 'x' }, Tabs: { component: 'Tabs', path: 'y' }, Avatar: null } },
};
const reading = {
  id: 'demo',
  base: 'https://demo.example',
  page: '/components/status',
  labels: { Tabs: 'beta' },
  note: 'tabla de estado',
};

test('a site reading starts unconfirmed with its capture date', () => {
  const e = buildCStableSite(reading, draft, { seen: '2026-11-25' });
  assert.equal(e.confirmed, false);
  assert.equal(e.seen, '2026-11-25');
  assert.equal(e.page, '/components/status');
});

test('covered components the page does not label count as unlabelled', () => {
  const e = buildCStableSite(reading, draft, { seen: 'x' });
  assert.deepEqual(e.components, { Button: null, Tabs: 'beta' });
  assert.equal(e.labelled, 1);
});

test('no page means unread, with no components listed', () => {
  const e = buildCStableSite({ ...reading, page: null, labels: {} }, draft, { seen: 'x' });
  assert.equal(e.page, null);
  assert.equal(e.components, null);
});

test('rejects a label for a pattern the system does not cover', () => {
  assert.throws(() => buildCStableSite({ ...reading, labels: { Avatar: 'beta' } }, draft, { seen: 'x' }), /Avatar/);
});

test('rejects an unknown lifecycle label', () => {
  assert.throws(() => buildCStableSite({ ...reading, labels: { Tabs: 'new' } }, draft, { seen: 'x' }), /label/);
});

test('merging adds C_stable_site and leaves C_stable_pkg untouched', () => {
  const d = { ...draft, C_stable_pkg: { marked: 0 } };
  const out = mergeCStableSite(d, reading, { seen: 'x' });
  assert.deepEqual(out.C_stable_pkg, { marked: 0 });
  assert.equal(out.C_stable_site.labelled, 1);
  assert.equal(d.C_stable_site, undefined);
});

test('merging refuses a reading for another system', () => {
  assert.throws(() => mergeCStableSite({ ...draft, id: 'other' }, reading, { seen: 'x' }), /demo/);
});

test('merging never overwrites a confirmed reading', () => {
  const d = { ...draft, C_stable_site: { confirmed: true } };
  assert.throws(() => mergeCStableSite(d, reading, { seen: 'x' }), /confirmed/);
});
