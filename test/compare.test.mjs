import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareSubScores, discrepancy, THRESHOLD, needsRemeasure } from '../scripts/lib/compare.mjs';

const sub = (points, status = 'measured') => ({ points, max: 20, status });

test('identical sub-scores do not differ', () => {
  const first = { A1: sub(40), A2: sub(10) };
  assert.deepEqual(compareSubScores(first, structuredClone(first)), { total: 2, differences: [] });
});

test('different points differ, and both values are reported', () => {
  const result = compareSubScores({ A2: sub(20) }, { A2: sub(10) });
  assert.deepEqual(result.differences, [{ id: 'A2', first: 20, second: 10 }]);
});

test('measured against not measurable differs, even with no points on one side', () => {
  const result = compareSubScores({ D6: sub(10) }, { D6: sub(null, 'not_measurable') });
  assert.deepEqual(result.differences, [{ id: 'D6', first: 10, second: 'not_measurable' }]);
});

test('not applicable against not measurable differs', () => {
  const result = compareSubScores({ E1: sub(null, 'not_applicable') }, { E1: sub(null, 'not_measurable') });
  assert.equal(result.differences.length, 1);
});

test('the two passes must hold the same sub-scores', () => {
  assert.throws(() => compareSubScores({ A1: sub(1) }, { A2: sub(1) }), /same sub-scores/);
});

test('discrepancy of a group is differing values over all values', () => {
  const group = [
    { total: 21, differences: [{ id: 'A1' }, { id: 'C' }] },
    { total: 21, differences: [] },
  ];
  assert.equal(discrepancy(group), 2 / 42);
});

test('a group is re-measured only above 5 percent', () => {
  assert.equal(THRESHOLD, 0.05);
  assert.equal(needsRemeasure(0.05), false);
  assert.equal(needsRemeasure(0.0501), true);
});
