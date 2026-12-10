#!/usr/bin/env node
// Compares data/observations with data/verification and writes nothing.
//   node scripts/compare.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { compareSubScores, discrepancy, needsRemeasure } from './lib/compare.mjs';
import { subScores } from './lib/score.mjs';

const root = new URL('..', import.meta.url);
const readJson = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const { patterns } = readJson('data/reference/component-patterns.json');
const percent = (share) => `${(100 * share).toFixed(1)}%`;

const comparisons = readdirSync(new URL('data/verification', root)).filter((f) => f.endsWith('.json')).sort().map((file) => {
  const capture = readJson(`data/capture/${file}`);
  const scores = (folder) => subScores(capture, readJson(`data/${folder}/${file}`), patterns);
  return { id: file.replace('.json', ''), ...compareSubScores(scores('observations'), scores('verification')) };
});

for (const c of comparisons) {
  console.log(`${c.id}: ${c.differences.length}/${c.total} (${percent(discrepancy([c]))})`);
  for (const d of c.differences) console.log(`  ${d.id}: first ${d.first}, second ${d.second}`);
}
const share = discrepancy(comparisons);
const differing = comparisons.reduce((sum, c) => sum + c.differences.length, 0);
const total = comparisons.reduce((sum, c) => sum + c.total, 0);
console.log(`group: ${differing}/${total} (${percent(share)}), ${needsRemeasure(share) ? 'above 5%: re-measure the group' : 'within 5%'}`);
