import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summariseRegistry } from '../scripts/lib/registry.mjs';
import { stratifiedSample } from '../scripts/lib/sample.mjs';

const doc = {
  name: 'pkg',
  'dist-tags': { latest: '2.1.0-alpha.0' },
  time: { created: 'x', modified: 'y', '1.0.0': '2025-01-01T00:00:00Z', '2.0.0': '2026-03-01T00:00:00Z', '2.1.0-alpha.0': '2026-05-01T00:00:00Z' },
  versions: {
    '1.0.0': {},
    '2.0.0': { license: 'MIT', main: 'index.js', module: 'index.mjs', dist: { unpackedSize: 1000, fileCount: 12, tarball: 'https://r/pkg-2.0.0.tgz' } },
    '2.1.0-alpha.0': {},
  },
};

test('pins the newest stable version, not a pre-release tagged latest', () => {
  const s = summariseRegistry(doc, { start: '2025-11-12', end: '2026-11-12' });
  assert.equal(s.version, '2.0.0');
  assert.equal(s.version_published, '2026-03-01T00:00:00Z');
  assert.equal(s.licence_field, 'MIT');
  assert.equal(s.licence_class, 'open');
  assert.equal(s.stable_releases_in_window, 1);
  assert.equal(s.valid_semver, true);
  assert.deepEqual([s.esm, s.types, s.has_javascript], [true, 'none', true]);
  assert.deepEqual([s.unpacked_bytes, s.file_count, s.tarball], [1000, 12, 'https://r/pkg-2.0.0.tgz']);
});

test('flags version strings that are not semantic versions', () => {
  const odd = structuredClone(doc);
  odd.time['2026.03'] = '2026-03-02T00:00:00Z';
  assert.equal(summariseRegistry(odd, { start: '2025-11-12', end: '2026-11-12' }).valid_semver, false);
});

test('a package with no JavaScript entry point is marked as such', () => {
  const css = structuredClone(doc);
  css.versions['2.0.0'] = { license: 'MIT', style: 'dist/a.css', dist: {} };
  assert.equal(summariseRegistry(css, { start: '2025-11-12', end: '2026-11-12' }).has_javascript, false);
});

const systems = [
  ...['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, group: 'company' })),
  ...['g', 'h', 'i'].map((id) => ({ id, group: 'government' })),
  ...['j', 'k', 'l', 'm'].map((id) => ({ id, group: 'library' })),
];

test('the stratified sample is the same for the same seed', () => {
  const quota = { company: 4, government: 2, library: 3 };
  const one = stratifiedSample(systems, quota, 'seed');
  assert.deepEqual(one, stratifiedSample(systems, quota, 'seed'));
  assert.equal(one.length, 9);
  assert.equal(one.filter((s) => s.group === 'government').length, 2);
  assert.notDeepEqual(one, stratifiedSample(systems, quota, 'other seed'));
});

import { refineWithFiles } from '../scripts/lib/registry.mjs';

const base = { esm: false, types: 'none', has_javascript: false };

test('declaration files in the tarball count as bundled types', () => {
  assert.equal(refineWithFiles(base, { files: ['button/button.d.ts', 'button/button.js'], entrySource: '' }).types, 'bundled');
});

test('any script file in the tarball means the package has JavaScript', () => {
  assert.equal(refineWithFiles(base, { files: ['dist/a.min.js', 'a.css'], entrySource: '' }).has_javascript, true);
  assert.equal(refineWithFiles(base, { files: ['a.css', 'a.scss'], entrySource: '' }).has_javascript, false);
});

test('an entry file written with import or export syntax is an ES module', () => {
  assert.equal(refineWithFiles(base, { files: ['index.js'], entrySource: "export { default as Button } from './button';\n" }).esm, true);
  assert.equal(refineWithFiles(base, { files: ['index.js'], entrySource: "'use strict';\nmodule.exports = require('./a');\n" }).esm, false);
});

test('an esm folder beside the entry point is an ES module build', () => {
  assert.equal(refineWithFiles(base, { files: ['index.js', 'esm/index.js'], entrySource: 'module.exports = {}' }).esm, true);
});
