import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectPackageLifecycle } from '../scripts/lib/cstable.mjs';

const mapping = {
  Button: { component: 'Button', path: 'es/components/Button' },
  Tabs: { component: 'Tabs', path: 'dist/experimental/Tabs' },
  Popover: { component: 'Popover', path: 'es/components/Popover' },
  Slider: { component: 'Slider', path: 'es/components/Slider' },
  Avatar: null,
};

test('a lifecycle word in the package path marks the component', () => {
  const out = detectPackageLifecycle({ mapping, files: [] });
  assert.equal(out.Tabs.lifecycle, 'experimental');
  assert.equal(out.Tabs.evidence, 'path: dist/experimental/Tabs');
});

test('uncovered patterns are left out', () => {
  const out = detectPackageLifecycle({ mapping, files: [] });
  assert.equal('Avatar' in out, false);
});

test('a component exported only with an unstable prefix is unstable', () => {
  const files = [{ path: 'es/index.d.ts', text: "export { unstable_Popover } from './components/Popover';" }];
  const out = detectPackageLifecycle({ mapping, files });
  assert.equal(out.Popover.lifecycle, 'unstable');
  assert.equal(out.Popover.evidence, 'export: unstable_Popover in es/index.d.ts');
});

test('a plain export wins over a prefixed one', () => {
  const files = [{ path: 'es/index.d.ts', text: 'export { Popover, unstable_Popover };' }];
  assert.equal(detectPackageLifecycle({ mapping, files }).Popover.lifecycle, null);
});

test('only entry files decide whether the export is plain', () => {
  const files = [
    { path: 'es/components/Popover/Popover.d.ts', text: 'export declare const Popover: FC;' },
    { path: 'es/index.d.ts', text: "export { Popover as unstable_Popover } from './components/Popover';" },
  ];
  assert.equal(detectPackageLifecycle({ mapping, files }).Popover.lifecycle, 'unstable');
});

test('a prefixed module path is not a prefixed export', () => {
  const m = { Badge: { component: 'badge', path: 'es/components/badge' } };
  const files = [{ path: 'es/components/badge/index.js', text: "export { EuiBetaBadge } from './beta_badge';" }];
  assert.equal(detectPackageLifecycle({ mapping: m, files }).Badge.lifecycle, null);
});

test('a @deprecated tag on the component declaration marks it deprecated', () => {
  const files = [{ path: 'es/components/Slider/Slider.d.ts', text: '/**\n * Old slider.\n * @deprecated use Range\n */\nexport declare const Slider: FC;' }];
  const out = detectPackageLifecycle({ mapping, files });
  assert.equal(out.Slider.lifecycle, 'deprecated');
  assert.match(out.Slider.evidence, /@deprecated in es\/components\/Slider\/Slider\.d\.ts/);
});

test('a @deprecated tag on a prop does not mark the component', () => {
  const files = [{ path: 'es/components/Slider/Slider.d.ts', text: 'interface P {\n /** @deprecated */\n size?: string;\n}\nexport declare const Slider: FC<P>;' }];
  assert.equal(detectPackageLifecycle({ mapping, files }).Slider.lifecycle, null);
});

test('nothing found means null, never stable', () => {
  const out = detectPackageLifecycle({ mapping, files: [] });
  assert.equal(out.Button.lifecycle, null);
  assert.equal(out.Button.evidence, null);
});
