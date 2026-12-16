import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(`${root}${path}`, 'utf8');
const { systems } = JSON.parse(read('data/systems.json'));
const results = JSON.parse(read('data/results/scores.json')).systems;

test('an archived system carries the date its repository was archived', () => {
  const archived = systems.filter((s) => 'archived' in s);
  assert.ok(archived.some((s) => s.id === 'backpack'), 'backpack is archived (decision 120)');
  for (const s of archived) assert.match(s.archived, /^\d{4}-\d{2}-\d{2}$/, s.id);
});

test('the results say which systems are archived', () => {
  for (const s of systems) {
    const r = results.find((x) => x.id === s.id);
    if (!r) continue;
    assert.equal(r.archived, s.archived ?? null, s.id);
  }
  const [header, ...rows] = read('data/results/scores.csv').trim().split('\n');
  const column = header.split(',').indexOf('archived');
  assert.ok(column > 0, 'scores.csv has an archived column');
  const backpack = rows.find((row) => row.startsWith('backpack,'));
  assert.equal(backpack.split(',')[column], '2026-08-05');
});
