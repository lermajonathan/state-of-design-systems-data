import { test } from 'node:test';
import assert from 'node:assert/strict';
import { a1Observation, a3Observation, isShippedSource } from '../scripts/lib/firstpass.mjs';

test('shipped source leaves out tests, stories, demos, docs sites and build scripts', () => {
  assert.equal(isShippedSource('packages/react/src/components/Button.tsx'), true);
  assert.equal(isShippedSource('src/elements/theme/index.ts'), true);
  assert.equal(isShippedSource('projects/angular/src/button/_button.scss'), true);
  for (const path of [
    'packages/react/__tests__/button.tsx', 'packages/react/src/Button.test.tsx', 'src/Button.spec.js',
    'src/button/Button.stories.tsx', 'demo/button.tsx', 'packages/docs/src/theme.scss', 'apps/www/app/page.tsx',
    'projects/website/src/styles.scss', 'examples/react/index.js', 'scripts/build.js', 'src/stories/theme.ts',
    'node_modules/x/index.css', 'README.md',
  ]) assert.equal(isShippedSource(path), false, path);
});

const draft = {
  measurable: true,
  companion_packages: [{ name: '@x/styles', version: '1.2.0' }],
  light: { pairs: [{ text: 'fg', background: 'bg', kind: 'text', pair_rule: 'declared', ratio: 7, apca: 80, text_source: { file: '@x/styles@1.2.0/theme.css' } }] },
  dark: { pairs: [] },
};

test('contrast pairs become an observation with the package as evidence', () => {
  const o = a1Observation(draft, { sources: { tarball: 'https://registry.example/x.tgz' } });
  assert.deepEqual(o.light, [{ fg: 'fg', bg: 'bg', kind: 'text', ratio: 7, apca: 80 }]);
  assert.equal(o.dark, null);
  assert.equal(o.pair_rule, 'declared');
  assert.equal(o.status, 'measured');
  assert.deepEqual(o.evidence, [{ url: 'https://registry.example/x.tgz', note: '@x/styles@1.2.0/theme.css' }]);
});

test('a draft without a measurable semantic layer is not turned into pairs', () => {
  assert.throws(() => a1Observation({ measurable: false }, { sources: {} }), /not measurable/);
});

const site = {
  base: 'https://docs.example',
  components: {
    button: { shipped: true, guidance: true, page: 'https://docs.example/button' },
    modal: { shipped: false, guidance: null, page: 'https://docs.example/' },
    tabs: { shipped: true, guidance: null, page: 'https://docs.example/tabs' },
  },
};

test('component guidance keeps the page of each component as evidence', () => {
  const o = a3Observation(site, { tabs: false });
  assert.deepEqual(o.components.button, { shipped: true, guidance: true, url: 'https://docs.example/button' });
  assert.deepEqual(o.components.modal, { shipped: false });
  assert.equal(o.components.tabs.guidance, false);
  assert.equal(o.status, 'measured');
  assert.equal(o.evidence[0].url, 'https://docs.example');
});

test('an undecided component without a reviewer call is refused', () => {
  assert.throws(() => a3Observation(site, {}), /tabs/);
});

test('component pages stored as slugs are resolved against the site, and no flag means shipped', () => {
  const o = a3Observation({ base: 'https://docs.example/components/', components: { button: { page: 'button', guidance: true } } }, {});
  assert.deepEqual(o.components.button, { shipped: true, guidance: true, url: 'https://docs.example/components/button' });
});

test('a reviewer can rule that a stand-in component is not the sample component', () => {
  const o = a3Observation(site, { tabs: false, button: 'not_shipped' });
  assert.deepEqual(o.components.button, { shipped: false });
});
