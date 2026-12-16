#!/usr/bin/env node
// Recomputes every score and table from data/capture and data/observations.
// Offline and deterministic:  node scripts/build.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { coverage, unclaimedMatches } from './lib/coverage.mjs';
import { dimensionScore, subScores } from './lib/score.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (path) => JSON.parse(readFileSync(`${root}${path}`, 'utf8'));
const write = (path, text) => writeFileSync(`${root}${path}`, text);
const csv = (rows) => `${rows.map((row) => row.map((cell) => {
  const text = cell === null || cell === undefined ? '' : String(cell);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}).join(',')).join('\n')}\n`;

const list = readJson('data/systems.json');
const { patterns } = readJson('data/reference/component-patterns.json');
const DIMENSIONS = ['A', 'B', 'C', 'D', 'E'];
const SUB_IDS = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4', 'B5', 'C', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'E1', 'E2', 'E3', 'E4', 'E5'];

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

function contrastSummary(a1) {
  if (a1.status !== 'measured') return { pair_rule: null, modes: {} };
  const summarise = (pairs) => pairs && pairs.length > 0 && {
    pairs: pairs.length,
    passing: pairs.filter((p) => p.ratio >= (p.kind === 'text' ? 4.5 : 3)).length,
    lowest_ratio: Math.min(...pairs.map((p) => p.ratio)),
    median_abs_apca: median(pairs.filter((p) => typeof p.apca === 'number').map((p) => Math.abs(p.apca))),
  };
  const modes = {};
  for (const mode of ['light', 'dark']) if (summarise(a1[mode])) modes[mode] = summarise(a1[mode]);
  return { pair_rule: a1.pair_rule, modes };
}

function evaluate(system, isReference) {
  const capture = readJson(`data/capture/${system.id}.json`);
  const obs = readJson(`data/observations/${system.id}.json`);
  const subs = subScores(capture, obs, patterns);
  const dimensions = Object.fromEntries(DIMENSIONS.map((d) => {
    const own = Object.fromEntries(Object.entries(subs).filter(([id]) => id.startsWith(d)));
    return [d, { ...dimensionScore(own), subs: own }];
  }));
  const c = obs.C.status === 'measured' ? obs.C : null;
  return {
    id: system.id, name: system.name, group: system.group ?? 'reference', reference: isReference,
    archived: system.archived ?? null,
    snapshot: { commit: capture.commit, package: capture.main_package, version: capture.version, captured: capture.captured },
    dimensions,
    contrast: contrastSummary(obs.A1),
    coverage: c && {
      covered: coverage(c.mapping, patterns).covered,
      total_components: c.components.length,
      experimental: c.experimental.length,
      unclaimed: unclaimedMatches(c.mapping, c.components, patterns),
    },
    ai: obs.E5.status === 'measured' ? { llms_txt: obs.E5.llms_txt, mcp: obs.E5.mcp, skill: obs.E5.skill } : null,
    package_size: { tarball_bytes: capture.tarball_bytes, unpacked_bytes: capture.unpacked_bytes, file_count: capture.file_count },
    releases_in_window: capture.stable_releases_in_window,
  };
}

// node scripts/build.mjs --check <id>  validates one system and writes nothing.
if (process.argv.includes('--check')) {
  const id = process.argv[process.argv.indexOf('--check') + 1];
  const system = [...list.systems, list.reference].find((s) => s.id === id);
  if (!system) throw new Error(`Unknown system: ${id}`);
  const r = evaluate(system, system === list.reference);
  console.log(JSON.stringify({
    id, scores: Object.fromEntries(DIMENSIONS.map((d) => [d, r.dimensions[d].score])), unclaimed: r.coverage?.unclaimed ?? [],
  }));
  process.exit(0);
}

const results = [];
const problems = [];
for (const [system, isReference] of [...list.systems.map((s) => [s, false]), [list.reference, true]]) {
  if (!existsSync(`${root}data/observations/${system.id}.json`)) {
    problems.push(`${system.id}: no observations yet`);
    continue;
  }
  try {
    results.push(evaluate(system, isReference));
  } catch (error) {
    problems.push(`${system.id}: ${error.message}`);
  }
}

const audited = results.filter((r) => !r.reference);
const tally = (test) => audited.filter(test).length;
const summary = {
  systems_scored: audited.length,
  systems_expected: list.systems.length,
  ai_readiness: {
    llms_txt: tally((r) => r.ai?.llms_txt), mcp: tally((r) => r.ai?.mcp), skill: tally((r) => r.ai?.skill),
    any: tally((r) => r.ai && (r.ai.llms_txt || r.ai.mcp || r.ai.skill)),
  },
  dimension_medians: Object.fromEntries(DIMENSIONS.map((d) => {
    const scores = audited.map((r) => r.dimensions[d].score).filter((s) => s !== null);
    return [d, scores.length ? median(scores) : null];
  })),
};

mkdirSync(`${root}data/results`, { recursive: true });
write('data/results/scores.json', `${JSON.stringify({ summary, systems: results }, null, 2)}\n`);
write('data/results/scores.csv', csv([
  ['id', 'name', 'group', 'reference', 'version', 'commit', 'captured', 'archived', ...DIMENSIONS, ...SUB_IDS, 'a1_pair_rule'],
  ...results.map((r) => [
    r.id, r.name, r.group, r.reference, r.snapshot.version, r.snapshot.commit, r.snapshot.captured, r.archived,
    ...DIMENSIONS.map((d) => r.dimensions[d].score ?? 'not_measurable'),
    ...SUB_IDS.map((id) => { const s = r.dimensions[id[0]].subs[id]; return s.status === 'measured' ? s.points : s.status; }),
    r.contrast.pair_rule,
  ]),
]));
write('data/results/coverage.csv', csv([
  ['pattern', ...results.map((r) => r.id)],
  ...patterns.map((p) => [p.name, ...results.map((r) => (r.coverage ? Number(r.coverage.covered.includes(p.name)) : ''))]),
]));
write('data/results/ai-readiness.csv', csv([
  ['id', 'group', 'reference', 'llms_txt', 'mcp', 'skill'],
  ...results.map((r) => [r.id, r.group, r.reference, r.ai?.llms_txt, r.ai?.mcp, r.ai?.skill]),
]));
write('data/results/contrast.csv', csv([
  ['id', 'group', 'reference', 'pair_rule', 'mode', 'pairs', 'passing', 'lowest_ratio', 'median_abs_apca'],
  ...results.flatMap((r) => Object.entries(r.contrast.modes).map(([mode, m]) =>
    [r.id, r.group, r.reference, r.contrast.pair_rule, mode, m.pairs, m.passing, m.lowest_ratio, m.median_abs_apca])),
]));
write('data/results/package-size.csv', csv([
  ['id', 'package', 'version', 'tarball_bytes', 'unpacked_bytes', 'file_count', 'total_components'],
  ...results.map((r) => [r.id, r.snapshot.package, r.snapshot.version, r.package_size.tarball_bytes, r.package_size.unpacked_bytes, r.package_size.file_count, r.coverage?.total_components]),
]));

console.log(`scored ${audited.length} of ${list.systems.length} systems${results.some((r) => r.reference) ? ' + reference' : ''}`);
for (const r of results) for (const u of r.coverage?.unclaimed ?? []) console.log(`review ${r.id}: ships "${u.component}", which matches uncovered pattern "${u.pattern}"`);
for (const p of problems) console.log(`pending ${p}`);
if (process.argv.includes('--strict') && problems.length > 0) process.exitCode = 1;
