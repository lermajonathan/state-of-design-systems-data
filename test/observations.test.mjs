import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { coverage } from '../scripts/lib/coverage.mjs';
import { subScores } from '../scripts/lib/score.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(`${root}${path}`, 'utf8');
const files = readdirSync(`${root}data/observations`).filter((f) => f.endsWith('.json'));
const { patterns } = JSON.parse(read('data/reference/component-patterns.json'));
const VENDOR = new RegExp(['cla' + 'ude', 'anthro' + 'pic'].join('|'), 'i');

test('no observation names a model vendor', () => {
  for (const file of files) assert.doesNotMatch(read(`data/observations/${file}`), VENDOR, file);
});

test('every observation scores against its capture', () => {
  for (const file of files) {
    const observation = JSON.parse(read(`data/observations/${file}`));
    assert.equal(`${observation.id}.json`, file);
    assert.ok(existsSync(`${root}data/capture/${file}`), file);
    assert.doesNotThrow(() => subScores(JSON.parse(read(`data/capture/${file}`)), observation, patterns), file);
  }
});

test('mapped components are listed as stable and claimed only once', () => {
  for (const file of files) {
    const { C } = JSON.parse(read(`data/observations/${file}`));
    if (C?.status !== 'measured') continue;
    const claimed = Object.values(C.mapping).filter(Boolean);
    assert.equal(new Set(claimed).size, claimed.length, `${file}: a component covers two patterns`);
    for (const name of claimed) assert.ok(C.components.includes(name), `${file}: ${name} is not in components`);
    assert.equal(Object.keys(C.mapping).length, patterns.length, `${file}: every pattern needs an entry`);
    assert.doesNotThrow(() => coverage(C.mapping, patterns), file);
  }
});
