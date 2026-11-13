import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectMediaFeatures, detectA11yCi, detectContributing, detectDecisionRecords, detectChangelog, CHANGELOG_FILE } from '../scripts/lib/detect.mjs';

const file = (path, text) => ({ path, text });

test('A4 finds the three user-preference media features and names the files', () => {
  const files = [
    file('dist/button.css', '@media (prefers-reduced-motion: reduce) { .b { transition: none } }'),
    file('dist/theme.css', ':root { color-scheme: light dark }'),
    file('dist/hc.css', '@media (forced-colors: active) { .b { border: 1px solid } }'),
  ];
  const found = detectMediaFeatures(files);
  assert.equal(found.reduced_motion, true);
  assert.equal(found.color_scheme, true);
  assert.equal(found.forced_colors, true);
  assert.deepEqual(found.files.reduced_motion, ['dist/button.css']);
});

test('A4 accepts prefers-color-scheme and -ms-high-contrast style fallbacks only when named', () => {
  const found = detectMediaFeatures([file('a.css', '@media (prefers-color-scheme: dark) {}')]);
  assert.equal(found.color_scheme, true);
  assert.equal(found.reduced_motion, false);
  assert.equal(found.forced_colors, false);
});

test('A4 reports false for all three when nothing matches', () => {
  const found = detectMediaFeatures([file('a.css', '.a { color: red }')]);
  assert.deepEqual([found.reduced_motion, found.color_scheme, found.forced_colors], [false, false, false]);
});

test('A2 is ci when a workflow runs an accessibility tool', () => {
  const found = detectA11yCi({
    workflows: [file('.github/workflows/test.yml', 'steps:\n  - run: npx playwright test # uses @axe-core/playwright')],
    manifests: [file('package.json', '{"devDependencies":{"@axe-core/playwright":"^4"}}')],
  });
  assert.deepEqual([found.level, found.tool], ['ci', '@axe-core/playwright']);
});

test('A2 is present when the tool is a dependency but no workflow mentions it or runs tests', () => {
  const found = detectA11yCi({
    workflows: [file('.github/workflows/lint.yml', 'run: npm run lint')],
    manifests: [file('package.json', '{"devDependencies":{"jest-axe":"^8"}}')],
  });
  assert.deepEqual([found.level, found.tool], ['present', 'jest-axe']);
});

test('A2 is none when no tool appears anywhere', () => {
  const found = detectA11yCi({ workflows: [], manifests: [file('package.json', '{"dependencies":{"react":"18"}}')] });
  assert.deepEqual([found.level, found.tool], ['none', null]);
});

test('A2 is ci when the workflow runs a script whose package.json command invokes the tool', () => {
  const found = detectA11yCi({
    workflows: [file('.github/workflows/ci.yml', 'run: npm run test:a11y')],
    manifests: [file('package.json', '{"scripts":{"test:a11y":"pa11y-ci"},"devDependencies":{"pa11y-ci":"1"}}')],
  });
  assert.deepEqual([found.level, found.tool], ['ci', 'pa11y-ci']);
});

test('D5 finds a contribution guide in the repository root, .github or docs', () => {
  assert.equal(detectContributing(['README.md', 'CONTRIBUTING.md']).present, true);
  assert.equal(detectContributing(['.github/CONTRIBUTING.md']).present, true);
  assert.equal(detectContributing(['docs/contributing.md']).present, true);
  assert.equal(detectContributing(['README.md', 'LICENSE']).present, false);
});

test('D6 separates decision records from a roadmap', () => {
  assert.equal(detectDecisionRecords(['docs/adr/0001-use-tokens.md']).level, 'records');
  assert.equal(detectDecisionRecords(['rfcs/0001-new-button.md']).level, 'records');
  assert.equal(detectDecisionRecords(['ROADMAP.md']).level, 'roadmap');
  assert.equal(detectDecisionRecords(['README.md']).level, 'none');
});

test('A2 is ci when a workflow runs the test command and test files import the tool', () => {
  const found = detectA11yCi({
    workflows: [file('.github/workflows/ci.yml', 'run: yarn test --coverage')],
    manifests: [file('package.json', '{"devDependencies":{"jest-axe":"^8"}}')],
    testFiles: [file('src/Button/Button.test.tsx', "import { axe } from 'jest-axe'")],
  });
  assert.deepEqual([found.level, found.tool, found.via], ['ci', 'jest-axe', 'test-files']);
});

test('A2 stays present when test files import the tool but no workflow runs tests', () => {
  const found = detectA11yCi({
    workflows: [file('.github/workflows/release.yml', 'run: npm publish')],
    manifests: [file('package.json', '{"devDependencies":{"jest-axe":"^8"}}')],
    testFiles: [file('src/a.test.tsx', "import { axe } from 'jest-axe'")],
  });
  assert.equal(found.level, 'present');
});

test('A2 stays present when the tool is declared but no test file imports it', () => {
  const found = detectA11yCi({
    workflows: [file('.github/workflows/ci.yml', 'run: npm test')],
    manifests: [file('package.json', '{"devDependencies":{"jest-axe":"^8"}}')],
    testFiles: [file('src/a.test.tsx', "import { render } from '@testing-library/react'")],
  });
  assert.equal(found.level, 'present');
});

test('A2 counts a helper file that imports the tool, and a custom test runner, as inferred ci', () => {
  const found = detectA11yCi({
    workflows: [file('.github/workflows/test.yml', 'run: ut test -- --shard=1')],
    manifests: [file('package.json', '{"devDependencies":{"jest-axe":"^8"}}')],
    testFiles: [file('tests/shared/accessibilityTest.tsx', "import { axe } from 'jest-axe'")],
  });
  assert.deepEqual([found.level, found.via], ['ci', 'test-files']);
});

test('A2 sees test commands inside multi-line run blocks and in other CI services', () => {
  const found = detectA11yCi({
    workflows: [file('.circleci/config.yml', 'steps:\n  - run:\n      command: |\n        pnpm install\n        pnpm test --coverage')],
    manifests: [file('package.json', '{"devDependencies":{"jest-axe":"^8"}}')],
    testFiles: [file('src/a.test.tsx', "import { axe } from 'jest-axe'")],
  });
  assert.equal(found.level, 'ci');
});

test('A2 does not treat a build or lint command as a test run', () => {
  const found = detectA11yCi({
    workflows: [file('.github/workflows/ci.yml', 'run: |\n  pnpm install\n  pnpm build:lib')],
    manifests: [file('package.json', '{"devDependencies":{"jest-axe":"^8"}}')],
    testFiles: [file('src/a.test.tsx', "import { axe } from 'jest-axe'")],
  });
  assert.equal(found.level, 'present');
});

test('D4 covers_latest when a changelog names the latest stable version', () => {
  const found = detectChangelog([file('packages/react/CHANGELOG.md', '## 38.45.0\n- fix\n## 38.44.0')], '38.45.0');
  assert.deepEqual([found.level, found.file], ['covers_latest', 'packages/react/CHANGELOG.md']);
});

test('D4 matches a version with a v prefix and does not match a longer version', () => {
  assert.equal(detectChangelog([file('CHANGELOG.md', '## v2.5.0')], '2.5.0').level, 'covers_latest');
  assert.equal(detectChangelog([file('CHANGELOG.md', '## 12.5.0')], '2.5.0').level, 'exists');
  assert.equal(detectChangelog([file('CHANGELOG.md', '## 2.5.01')], '2.5.0').level, 'exists');
});

test('D4 is exists when a changelog is present but does not name the latest version', () => {
  assert.equal(detectChangelog([file('CHANGELOG.md', '## 1.0.0')], '1.1.0').level, 'exists');
});

test('D4 is none when there is no changelog file', () => {
  assert.deepEqual(detectChangelog([], '1.0.0'), { level: 'none', file: null });
});

test('changelog file names: documents only, not source files that share the name', () => {
  for (const ok of ['CHANGELOG.md', 'packages/react/CHANGELOG.md', 'CHANGELOG.en-US.md', 'HISTORY.md', 'release-notes.md', 'CHANGELOG']) {
    assert.equal(CHANGELOG_FILE.test(ok), true, ok);
  }
  for (const no of ['.dumi/theme/ChangeLog.tsx', 'docs/release.md', 'scripts/releases.js', 'src/changes.ts']) {
    assert.equal(CHANGELOG_FILE.test(no), false, no);
  }
});
