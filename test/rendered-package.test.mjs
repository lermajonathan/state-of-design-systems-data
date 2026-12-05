import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TARGETS, stableUrl, resolveInside } from '../scripts/lib/rendered-package.mjs';

test('the five sampled components have an example page and a selector', () => {
  assert.deepEqual(Object.keys(TARGETS), ['button', 'text-input', 'link', 'checkbox', 'tabs']);
  for (const t of Object.values(TARGETS)) assert.ok(t.page.endsWith('index.html') && t.selector && t.label);
});

test('a reading cites the published package, not the local server', () => {
  assert.equal(stableUrl('@gouvfr/dsfr', '1.15.4', 'example/component/tab/index.html'),
    'npm:@gouvfr/dsfr@1.15.4/example/component/tab/index.html');
});

test('the local server never leaves the package folder', () => {
  assert.equal(resolveInside('/tmp/pkg', '/dist/core/core.main.css?v=1'), '/tmp/pkg/dist/core/core.main.css');
  assert.equal(resolveInside('/tmp/pkg', '/../etc/passwd'), null);
  assert.equal(resolveInside('/tmp/pkg', '/%2e%2e/%2e%2e/etc/passwd'), null);
  assert.equal(resolveInside('/tmp/pkg', '/..%2fpkg-other/x'), null);
});
