import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isStableSemver, stableReleasesInWindow, classifyLicence, packageFormat } from '../scripts/lib/registry.mjs';

test('recognises stable semantic versions only', () => {
  assert.equal(isStableSemver('1.2.3'), true);
  assert.equal(isStableSemver('1.2.3-beta.1'), false);
  assert.equal(isStableSemver('1.2'), false);
  assert.equal(isStableSemver('v1.2.3'), false);
});

test('counts stable releases inside the window, both ends included', () => {
  const time = {
    created: '2020-01-01T00:00:00.000Z', modified: '2026-11-01T00:00:00.000Z',
    '1.0.0': '2025-11-11T23:59:59.000Z',
    '1.1.0': '2025-11-12T00:00:00.000Z',
    '1.2.0-rc.1': '2026-01-01T00:00:00.000Z',
    '1.2.0': '2026-06-01T00:00:00.000Z',
    '1.3.0': '2026-11-12T10:00:00.000Z',
    '2.0.0': '2026-11-13T00:00:00.000Z',
  };
  assert.deepEqual(stableReleasesInWindow(time, '2025-11-12', '2026-11-12'), ['1.1.0', '1.2.0', '1.3.0']);
});

test('classifies licences', () => {
  assert.equal(classifyLicence('MIT'), 'open');
  assert.equal(classifyLicence('Apache-2.0'), 'open');
  assert.equal(classifyLicence('EUPL-1.2'), 'open');
  assert.equal(classifyLicence('CC0-1.0'), 'open');
  assert.equal(classifyLicence('(MIT OR Apache-2.0)'), 'open');
  assert.equal(classifyLicence('SEE LICENSE IN LICENSE.md'), 'review');
  assert.equal(classifyLicence('etalab-2.0'), 'custom');
  assert.equal(classifyLicence(undefined), 'none');
  assert.equal(classifyLicence('UNLICENSED'), 'none');
});

test('detects ES modules and bundled types from package.json', () => {
  assert.deepEqual(packageFormat({ type: 'module' }), { esm: true, types: false });
  assert.deepEqual(packageFormat({ module: 'dist/index.mjs', types: 'dist/index.d.ts' }), { esm: true, types: true });
  assert.deepEqual(packageFormat({ main: 'index.js' }), { esm: false, types: false });
  assert.deepEqual(
    packageFormat({ exports: { '.': { import: { types: './a.d.mts', default: './a.mjs' }, require: './a.cjs' } } }),
    { esm: true, types: true },
  );
  assert.deepEqual(packageFormat({ typings: 'index.d.ts', main: 'index.js' }), { esm: false, types: true });
});

import { stableVersionOnOrBefore, isTokenPackage } from '../scripts/lib/registry.mjs';

test('pins the newest stable version published on or before the capture day', () => {
  const time = {
    created: '2020-01-01T00:00:00.000Z', modified: '2026-11-20T00:00:00.000Z',
    '1.0.0': '2026-01-01T00:00:00.000Z',
    '1.1.0-beta.1': '2026-11-10T00:00:00.000Z',
    '1.1.0': '2026-11-12T23:00:00.000Z',
    '1.2.0': '2026-11-13T00:00:01.000Z',
  };
  assert.deepEqual(stableVersionOnOrBefore(time, '2026-11-12'), { version: '1.1.0', published: '2026-11-12T23:00:00.000Z' });
  assert.equal(stableVersionOnOrBefore(time, '2019-01-01'), null);
});

test('recognises companion token packages by name and skips wildcards', () => {
  assert.equal(isTokenPackage('@primer/primitives'), true);
  assert.equal(isTokenPackage('@cloudscape-design/design-tokens'), true);
  assert.equal(isTokenPackage('@salt-ds/theme'), true);
  assert.equal(isTokenPackage('@nordhealth/css'), true);
  assert.equal(isTokenPackage('@khanacademy/wonder-blocks-*'), false);
  assert.equal(isTokenPackage('@primer/react'), false);
});

test('recognises plural themes and the Fluent tokens package as companions', () => {
  assert.equal(isTokenPackage('@carbon/themes'), true);
  assert.equal(isTokenPackage('@fluentui/tokens'), true);
  assert.equal(isTokenPackage('@carbon/react'), false);
});
