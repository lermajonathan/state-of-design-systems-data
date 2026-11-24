import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildE4Site, mergeE4Site } from '../scripts/lib/e4site.mjs';

const reading = {
  id: 'demo',
  base: 'https://demo.example',
  level: 'documented',
  evidence: [{ url: '/i18n', note: 'pagina de localizacion' }],
  note: 'nota',
};

test('a site reading starts unconfirmed and carries its capture date', () => {
  const e = buildE4Site(reading, { seen: '2026-11-24' });
  assert.equal(e.confirmed, false);
  assert.equal(e.seen, '2026-11-24');
  assert.equal(e.base, 'https://demo.example');
  assert.equal(e.level, 'documented');
});

test('keeps evidence and note', () => {
  const e = buildE4Site(reading, { seen: 'x' });
  assert.deepEqual(e.evidence, reading.evidence);
  assert.equal(e.note, 'nota');
});

test('an unread site keeps a null level, never zero', () => {
  const e = buildE4Site({ ...reading, level: null, evidence: [] }, { seen: 'x' });
  assert.equal(e.level, null);
  assert.deepEqual(e.evidence, []);
});

test('rejects a level outside documented, props or null', () => {
  assert.throws(() => buildE4Site({ ...reading, level: 'none' }, { seen: 'x' }), /level/);
});

test('merging adds E4_site and leaves E4 and E4_read untouched', () => {
  const draft = { id: 'demo', E4: null, E4_read: { level: null } };
  const out = mergeE4Site(draft, reading, { seen: 'x' });
  assert.equal(out.E4, null);
  assert.deepEqual(out.E4_read, { level: null });
  assert.equal(out.E4_site.level, 'documented');
  assert.equal(draft.E4_site, undefined);
});

test('merging refuses a reading for another system', () => {
  assert.throws(() => mergeE4Site({ id: 'other' }, reading, { seen: 'x' }), /demo/);
});

test('merging never overwrites a confirmed reading', () => {
  const draft = { id: 'demo', E4_site: { confirmed: true } };
  assert.throws(() => mergeE4Site(draft, reading, { seen: 'x' }), /confirm/i);
});
