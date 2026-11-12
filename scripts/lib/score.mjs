// Turns one system's capture and observations into rubric points.
import { coverage } from './coverage.mjs';

const TEXT_MIN = 4.5;
const NON_TEXT_MIN = 3;
const round1 = (x) => Math.round(x * 10) / 10;
const count = (flags) => flags.filter(Boolean).length;
const byLevel = (table) => (o) => {
  if (!(o.level in table)) throw new Error(`unknown level "${o.level}"`);
  return table[o.level];
};

const passes = (pair) => pair.ratio >= (pair.kind === 'text' ? TEXT_MIN : NON_TEXT_MIN);
const passShare = (pairs) => count(pairs.map(passes)) / pairs.length;

function contrastPoints(o) {
  const modes = [o.light, o.dark].filter((pairs) => pairs && pairs.length > 0);
  if (modes.length === 0) throw new Error('no pairs recorded');
  const share = modes.reduce((sum, pairs) => sum + passShare(pairs), 0) / modes.length;
  return round1(40 * share);
}

function guidancePoints(o) {
  const shipped = Object.values(o.components).filter((c) => c.shipped);
  if (shipped.length === 0) throw new Error('no sample component is shipped');
  return round1((20 * count(shipped.map((c) => c.guidance))) / shipped.length);
}

function cadencePoints(releases) {
  if (releases >= 12) return 20;
  if (releases >= 4) return 15;
  return releases >= 1 ? 10 : 5;
}

// Sub-scores read from the reviewer's observations.
const OBSERVED = {
  A1: [40, contrastPoints],
  A2: [20, byLevel({ ci: 20, present: 10, none: 0 })],
  A3: [20, guidancePoints],
  A4: [20, (o) => (o.reduced_motion ? 8 : 0) + (o.color_scheme ? 6 : 0) + (o.forced_colors ? 6 : 0)],
  B1: [20, byLevel({ dtcg: 20, structured: 15, css: 10, none: 0 })],
  B2: [30, (o) => 10 * count([o.primitive, o.semantic, o.component])],
  B3: [20, (o) => (o.light_dark ? 8 : 0) + 4 * count([o.high_contrast, o.density, o.brands])],
  B4: [20, (o) => 2 * count(Object.values(o.categories))],
  B5: [10, byLevel({ generated: 10, code: 5 })],
  D4: [15, byLevel({ covers_latest: 15, exists: 8, none: 0 })],
  D5: [15, (o) => (o.present ? 15 : 0)],
  D6: [20, byLevel({ records: 20, roadmap: 10, none: 0 })],
  E3: [15, byLevel({ documented: 15, code: 8, none: 0 })],
  E4: [15, byLevel({ documented: 15, props: 8, none: 0 })],
  E5: [30, (o) => 10 * count([o.llms_txt, o.mcp, o.skill])],
};

const LICENCE_POINTS = { open: 15, custom: 8, none: 0 };
const TYPES_POINTS = { bundled: 20, separate: 10, none: 0 };

function fromObservation(id, max, rule, o) {
  if (!o) throw new Error(`${id}: missing observation`);
  if (o.status === 'not_measurable' || o.status === 'not_applicable') {
    if (!o.reason) throw new Error(`${id}: a ${o.status} observation needs a reason`);
    return { points: null, max, status: o.status };
  }
  if (!Array.isArray(o.evidence) || o.evidence.length === 0 || !o.evidence.every((e) => e.url)) {
    throw new Error(`${id}: a measured observation needs evidence with a url`);
  }
  try {
    return { points: rule(o), max, status: 'measured' };
  } catch (error) {
    throw new Error(`${id}: ${error.message}`);
  }
}

const measured = (points, max) => ({ points, max, status: 'measured' });
const notApplicable = (max) => ({ points: null, max, status: 'not_applicable' });

function licenceScore(capture, o) {
  const cls = o?.licence_class ?? capture.licence_class;
  if (!(cls in LICENCE_POINTS)) throw new Error('D1: the licence needs a reviewer classification');
  return o ? fromObservation('D1', 15, () => LICENCE_POINTS[cls], o) : measured(LICENCE_POINTS[cls], 15);
}

function versioningScore(capture, o) {
  const rule = (obs) => (capture.valid_semver ? (obs.policy_stated ? 15 : 10) : 0);
  return fromObservation('D3', 15, rule, o);
}

// E1 and E2 come from the package unless the reviewer overrides them with evidence.
function packageScore(id, max, auto, capture, o) {
  if (o) return fromObservation(id, max, auto, o);
  return capture.has_javascript ? measured(auto({}), max) : notApplicable(max);
}

/** All sub-scores for one system, keyed by rubric id. */
export function subScores(capture, obs, patterns) {
  const subs = {};
  for (const [id, [max, rule]] of Object.entries(OBSERVED)) subs[id] = fromObservation(id, max, rule, obs[id]);
  subs.C = fromObservation('C', 100, (o) => coverage(o.mapping, patterns).points, obs.C);
  subs.D1 = licenceScore(capture, obs.D1);
  subs.D2 = measured(cadencePoints(capture.stable_releases_in_window), 20);
  subs.D3 = versioningScore(capture, obs.D3);
  subs.E1 = packageScore('E1', 20, (o) => ((o.esm ?? capture.esm) ? 20 : 0), capture, obs.E1);
  subs.E2 = packageScore('E2', 20, (o) => TYPES_POINTS[o.types ?? capture.types], capture, obs.E2);
  return Object.fromEntries(Object.keys(subs).sort().map((id) => [id, subs[id]]));
}

/** points earned / points measurable x 100, or null under half measurable. */
export function dimensionScore(subs) {
  const all = Object.values(subs);
  const max = all.reduce((sum, s) => sum + s.max, 0);
  const counted = all.filter((s) => s.status === 'measured');
  const measurable = counted.reduce((sum, s) => sum + s.max, 0);
  const earned = counted.reduce((sum, s) => sum + s.points, 0);
  const score = measurable * 2 < max ? null : Math.round((100 * earned) / measurable);
  return { score, measurable, max };
}
