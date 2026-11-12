import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dimensionScore, subScores } from '../scripts/lib/score.mjs';

const measured = (extra) => ({ status: 'measured', evidence: [{ url: 'https://example.org' }], ...extra });
const patterns = [
  { name: 'Button', aliases: [], added: [] },
  { name: 'Modal', aliases: ['Dialog'], added: [] },
];
const capture = { licence_class: 'open', stable_releases_in_window: 5, valid_semver: true, esm: true, types: 'bundled', has_javascript: true };

function fullObservation() {
  return {
    A1: measured({ pair_rule: 'declared',
      light: [{ fg: 'a', bg: 'b', kind: 'text', ratio: 4.5 }, { fg: 'c', bg: 'b', kind: 'text', ratio: 4.49 }],
      dark: [{ fg: 'a', bg: 'b', kind: 'non_text', ratio: 3 }, { fg: 'c', bg: 'b', kind: 'text', ratio: 7 }] }),
    A2: measured({ level: 'present' }),
    A3: measured({ components: { Button: { shipped: true, guidance: true }, Modal: { shipped: true, guidance: false }, Toast: { shipped: false } } }),
    A4: measured({ reduced_motion: true, color_scheme: false, forced_colors: true }),
    B1: measured({ level: 'structured' }),
    B2: measured({ primitive: true, semantic: true, component: false }),
    B3: measured({ light_dark: true, high_contrast: false, density: true, brands: false }),
    B4: measured({ categories: { colour: true, typography: true, spacing: true, sizing: false, radius: true, border_width: false, shadow: true, motion: false, z_index: false, breakpoints: false } }),
    B5: measured({ level: 'generated' }),
    C: measured({ components: ['Button', 'Dialog'], experimental: [], mapping: { Button: 'Button', Modal: null } }),
    D3: measured({ policy_stated: false }),
    D4: measured({ level: 'covers_latest' }),
    D5: measured({ present: true }),
    D6: measured({ level: 'roadmap' }),
    E3: measured({ level: 'code' }),
    E4: measured({ level: 'documented' }),
    E5: measured({ llms_txt: true, mcp: false, skill: false }),
  };
}

const points = (subs) => Object.fromEntries(Object.entries(subs).map(([id, s]) => [id, s.points]));

test('every sub-score follows the rubric', () => {
  const subs = subScores(capture, fullObservation(), patterns);
  assert.deepEqual(points(subs), {
    A1: 30, A2: 10, A3: 10, A4: 14,
    B1: 15, B2: 20, B3: 12, B4: 10, B5: 10,
    C: 50,
    D1: 15, D2: 15, D3: 10, D4: 15, D5: 15, D6: 10,
    E1: 20, E2: 20, E3: 8, E4: 15, E5: 10,
  });
});

test('a system with no dark mode is scored on light only', () => {
  const obs = fullObservation();
  obs.A1.dark = null;
  assert.equal(subScores(capture, obs, patterns).A1.points, 20);
});

test('release cadence bands', () => {
  const d2 = (n) => subScores({ ...capture, stable_releases_in_window: n }, fullObservation(), patterns).D2.points;
  assert.deepEqual([0, 1, 3, 4, 11, 12, 40].map(d2), [5, 10, 10, 15, 15, 20, 20]);
});

test('a licence that needs review must be classified by the reviewer', () => {
  const obs = fullObservation();
  assert.throws(() => subScores({ ...capture, licence_class: 'review' }, obs, patterns), /D1/);
  obs.D1 = measured({ licence_class: 'custom' });
  assert.equal(subScores({ ...capture, licence_class: 'review' }, obs, patterns).D1.points, 8);
});

test('a measured observation without evidence is rejected', () => {
  const obs = fullObservation();
  obs.D5 = { status: 'measured', present: true, evidence: [] };
  assert.throws(() => subScores(capture, obs, patterns), /D5.*evidence/);
});

test('not measurable and not applicable sub-scores carry no points', () => {
  const obs = fullObservation();
  obs.A2 = { status: 'not_measurable', reason: 'repository is not public' };
  const subs = subScores({ ...capture, has_javascript: false }, obs, patterns);
  assert.deepEqual(subs.A2, { points: null, max: 20, status: 'not_measurable' });
  assert.equal(subs.E1.status, 'not_applicable');
  assert.equal(subs.E2.status, 'not_applicable');
});

test('a not measurable observation needs a reason', () => {
  const obs = fullObservation();
  obs.A2 = { status: 'not_measurable' };
  assert.throws(() => subScores(capture, obs, patterns), /A2.*reason/);
});

test('a dimension score is points earned over points measurable', () => {
  const subs = { X1: { points: 30, max: 40, status: 'measured' }, X2: { points: null, max: 20, status: 'not_measurable' }, X3: { points: 10, max: 40, status: 'measured' } };
  assert.deepEqual(dimensionScore(subs), { score: 50, measurable: 80, max: 100 });
});

test('a dimension with under half its points measurable is not measurable', () => {
  const subs = { X1: { points: 30, max: 40, status: 'measured' }, X2: { points: null, max: 60, status: 'not_measurable' } };
  assert.deepEqual(dimensionScore(subs), { score: null, measurable: 40, max: 100 });
});
