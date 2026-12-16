// Cross-verification (METHODOLOGY section 6): discrepancy is the share of
// sub-score values that differ between the two passes.

export const THRESHOLD = 0.05;

const valueOf = (sub) => (sub.status === 'measured' ? sub.points : sub.status);

export function compareSubScores(first, second) {
  const ids = Object.keys(first);
  if (ids.length !== Object.keys(second).length || !ids.every((id) => id in second)) {
    throw new Error('the two passes must hold the same sub-scores');
  }
  const differences = ids
    .map((id) => ({ id, first: valueOf(first[id]), second: valueOf(second[id]) }))
    .filter((d) => d.first !== d.second);
  return { total: ids.length, differences };
}

export function discrepancy(comparisons) {
  const total = comparisons.reduce((sum, c) => sum + c.total, 0);
  return comparisons.reduce((sum, c) => sum + c.differences.length, 0) / total;
}

export const needsRemeasure = (share) => share > THRESHOLD;
