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

import { detectTokenFacts, detectLogicalProperties } from '../scripts/lib/detect.mjs';

test('B4 names the token categories found in custom property names, never their values', () => {
  const css = file('dist/tokens.css', `:root {
    --ds-color-text: #111; --ds-font-size-1: 14px; --ds-space-4: 16px; --ds-size-10: 40px;
    --ds-radius-md: 4px; --ds-border-width-1: 1px; --ds-shadow-1: 0 1px 2px #000;
    --ds-duration-fast: 100ms; --ds-z-modal: 100; --ds-breakpoint-md: 768px; }`);
  const facts = detectTokenFacts([css]);
  assert.equal(facts.custom_properties, 10);
  for (const category of ['colour', 'typography', 'spacing', 'sizing', 'radius', 'border_width', 'shadow', 'motion', 'z_index', 'breakpoints']) {
    assert.equal(facts.categories[category].found, true, category);
  }
  assert.deepEqual(facts.categories.colour.examples, ['--ds-color-text']);
  assert.ok(!JSON.stringify(facts).includes('#111'));
});

test('B4 reports a category as missing when no custom property names it', () => {
  const facts = detectTokenFacts([file('a.css', ':root { --a-color-bg: red; }')]);
  assert.equal(facts.categories.colour.found, true);
  assert.equal(facts.categories.shadow.found, false);
  assert.deepEqual(facts.categories.shadow.examples, []);
});

test('B2 separates primitive, semantic and component layers by how the names are built', () => {
  const css = file('t.css', `:root { --blue-500: #00f; --gray-100: #eee;
    --color-text-primary: var(--gray-100); --color-surface-default: var(--blue-500);
    --button-bg: red; --button-radius: 2px; --input-border: 1px; }`);
  const facts = detectTokenFacts([css]);
  assert.equal(facts.layers.primitive, true);
  assert.equal(facts.layers.semantic, true);
  assert.equal(facts.layers.component, true);
});

test('B2 needs three component-prefixed properties before it reports a component layer', () => {
  const facts = detectTokenFacts([file('t.css', ':root { --button-bg: red; --color-text: blue; }')]);
  assert.equal(facts.layers.component, false);
});

test('B3 finds dark, high contrast and density modes in the selectors and media queries', () => {
  const css = file('m.css', `@media (prefers-color-scheme: dark) { :root { --a-x: 1 } }
    @media (forced-colors: active) { :root { --a-y: 1 } }
    [data-density="compact"] { --a-z: 1 }`);
  const facts = detectTokenFacts([css]);
  assert.deepEqual(facts.modes, { dark: true, high_contrast: true, density: true });
});

test('B3 recognises a .dark class and a data-theme attribute as dark mode', () => {
  assert.equal(detectTokenFacts([file('a.css', '.dark { --a: 1 }')]).modes.dark, true);
  assert.equal(detectTokenFacts([file('a.css', '[data-theme="dark"] { --a: 1 }')]).modes.dark, true);
  assert.equal(detectTokenFacts([file('a.css', ':root { --a: 1 }')]).modes.dark, false);
});

test('B2 to B4 read only style files, so a script that mentions a property does not count', () => {
  const facts = detectTokenFacts([file('a.js', 'const x = "--ds-color-text: red"')]);
  assert.equal(facts.custom_properties, 0);
});

test('E3 finds logical properties and direction selectors in shipped styles and names the files', () => {
  const found = detectLogicalProperties([
    file('a.css', '.x { margin-inline-start: 4px; padding-inline: 2px }'),
    file('b.css', '[dir="rtl"] .y { left: 0 }'),
    file('c.css', '.z { margin-left: 4px }'),
  ]);
  assert.equal(found.present, true);
  assert.deepEqual(found.files, ['a.css', 'b.css']);
  assert.deepEqual(found.kinds, ['direction_selector', 'logical_property']);
});

test('E3 reports nothing for physical properties only', () => {
  const found = detectLogicalProperties([file('c.css', '.z { margin-left: 4px; text-align: left }')]);
  assert.equal(found.present, false);
  assert.deepEqual(found.files, []);
});

import { detectA11yDocs, A3_COMPONENTS } from '../scripts/lib/detect.mjs';

test('A3 sample is the ten fixed components', () => {
  assert.deepEqual(Object.keys(A3_COMPONENTS), ['button', 'checkbox', 'modal', 'tabs', 'select', 'tooltip', 'accordion', 'text-input', 'table', 'toast']);
});

test('A3 finds a doc page per component and checks it for accessibility guidance', () => {
  const docs = [
    file('docs/components/button.md', '# Button\n## Accessibility\nUse a real button element.'),
    file('docs/components/modal/index.mdx', '# Modal\nPress Esc to close. The keyboard focus is trapped and aria-modal is set.'),
    file('docs/components/tabs.md', '# Tabs\nUse tabs for related content.'),
  ];
  const out = detectA11yDocs(docs);
  assert.equal(out.components.button.guidance, true);
  assert.equal(out.components.modal.guidance, true);
  assert.equal(out.components.tabs.guidance, false);
  assert.deepEqual(out.components.button.docs, ['docs/components/button.md']);
});

test('A3 leaves a component unread, not zero, when no doc page is in the files', () => {
  const out = detectA11yDocs([file('docs/button.md', '# Button\n## Keyboard\nEnter activates it.')]);
  assert.equal(out.components.checkbox.guidance, null);
  assert.equal(out.read, 1);
  assert.equal(out.with_guidance, 1);
  assert.deepEqual(out.unread.includes('checkbox'), true);
});

test('A3 ignores changelogs, tests and files under node_modules', () => {
  const out = detectA11yDocs([
    file('CHANGELOG.md', '# Changelog\nButton: keyboard and aria fixes, screen reader'),
    file('node_modules/x/button.md', '# Button\n## Accessibility'),
    file('src/button/button.test.md', '# Accessibility'),
  ]);
  assert.equal(out.components.button.guidance, null);
});

test('A3 counts the best page when a component has several', () => {
  const out = detectA11yDocs([
    file('docs/button/overview.md', '# Button\nOverview only.'),
    file('docs/button/accessibility.md', '# Button accessibility\n## Keyboard\nTab focuses it. Screen reader announces the label with aria-label.'),
  ]);
  assert.equal(out.components.button.guidance, true);
  assert.equal(out.components.button.docs.length, 2);
});

test('A3 does not count demos, specs, RFCs, API reports or contributing notes as documentation pages', () => {
  const out = detectA11yDocs([
    file('components/button/demo/basic.md', '# Basic\nKeyboard users and aria-label screen reader.'),
    file('docs/react-v9/contributing/rfcs/button/rfc.md', '# Accessibility\nkeyboard aria'),
    file('packages/react-button/library/docs/Spec.md', '## Accessibility\nkeyboard aria'),
    file('packages/react-button/library/etc/react-button.api.md', '## Keyboard aria screen reader'),
  ]);
  assert.equal(out.components.button.guidance, null);
});

test('A3 still counts an index page next to its demos', () => {
  const out = detectA11yDocs([
    file('components/button/demo/basic.md', '# Basic'),
    file('components/button/index.en-US.md', '# Button\n## Accessibility\nKeyboard and ARIA notes.'),
  ]);
  assert.equal(out.components.button.guidance, true);
  assert.deepEqual(out.components.button.docs, ['components/button/index.en-US.md']);
});

import { detectLocalisation } from '../scripts/lib/detect.mjs';

test('E4 reads a localisation page for a way to translate the strings components ship with', () => {
  const out = detectLocalisation({
    pages: [file('docs/guides/localization.md', '# Localization\nWrap your app in LocaleProvider and pass a locale or message bundle to translate the default text of every component.')],
    packagePaths: ['dist/locale/es.js', 'dist/locale/fr.js'],
  });
  assert.equal(out.level, 'documented');
  assert.deepEqual(out.pages, ['docs/guides/localization.md']);
  assert.equal(out.bundles, 2);
});

test('E4 does not call a right-to-left or date-format page a translation mechanism', () => {
  const out = detectLocalisation({ pages: [file('docs/rtl.md', '# Right to left\nSet dir="rtl" to mirror the layout.')], packagePaths: [] });
  assert.equal(out.level, null);
  assert.deepEqual(out.pages, []);
});

test('E4 stays unread when there is no page and no locale bundle', () => {
  const out = detectLocalisation({ pages: [], packagePaths: ['dist/index.js'] });
  assert.equal(out.level, null);
  assert.equal(out.bundles, 0);
});

test('E4 notes shipped locale bundles even when no page was found', () => {
  const out = detectLocalisation({ pages: [], packagePaths: ['lib/locales/de.json', 'lib/locales/en.json'] });
  assert.equal(out.level, null);
  assert.equal(out.bundles, 2);
});

// B1 and B5 from the repository: only evidence is recorded, absence stays unread (DECISIONES n.º 32).
import { TOKEN_FILE, TOKEN_BUILD_FILE, detectTokenSource } from '../scripts/lib/detect.mjs';

test('token file and build-config paths are recognised, ordinary JSON is not', () => {
  for (const p of ['tokens/color.json', 'packages/tokens/src/spacing.tokens.json', 'design-tokens/base.json5', 'src/tokens/theme.yaml']) assert.ok(TOKEN_FILE.test(p), p);
  for (const p of ['package.json', 'src/data/users.json', 'tsconfig.json', 'node_modules/x/tokens/a.json']) assert.ok(!TOKEN_FILE.test(p), p);
  for (const p of ['sd.config.js', 'packages/colors/style-dictionary/sd.config.mjs', 'style-dictionary.config.json', 'terrazzo.config.ts', 'tokens-studio.config.json']) assert.ok(TOKEN_BUILD_FILE.test(p), p);
  assert.ok(!TOKEN_BUILD_FILE.test('src/config.js'));
});

test('B1 is dtcg when a token file uses $value and structured when it uses value', () => {
  const dtcg = detectTokenSource({ paths: ['tokens/c.json'], samples: [file('tokens/c.json', '{"color":{"red":{"$value":"#f00","$type":"color"}}}')], manifests: [] });
  assert.equal(dtcg.B1.level, 'dtcg');
  assert.deepEqual(dtcg.B1.files, ['tokens/c.json']);
  const sd = detectTokenSource({ paths: ['tokens/c.json'], samples: [file('tokens/c.json', '{"color":{"red":{"value":"#f00","type":"color"}}}')], manifests: [] });
  assert.equal(sd.B1.level, 'structured');
});

test('B1 is not recorded when token-looking files could not be classified', () => {
  const r = detectTokenSource({ paths: ['tokens/readme.json'], samples: [file('tokens/readme.json', '{"name":"x"}')], manifests: [] });
  assert.equal(r.B1, null);
  assert.equal(detectTokenSource({ paths: ['src/a.ts'], samples: [], manifests: [] }).B1, null);
});

test('B5 is generated when a build tool is declared in a manifest or a config file exists, with the evidence', () => {
  const manifest = file('packages/tokens/package.json', '{"devDependencies":{"style-dictionary":"^4.0.0"},"scripts":{"build":"style-dictionary build"}}');
  const r = detectTokenSource({ paths: [], samples: [], manifests: [manifest] });
  assert.equal(r.B5.level, 'generated');
  assert.equal(r.B5.tool, 'style-dictionary');
  assert.deepEqual(r.B5.files, ['packages/tokens/package.json']);
  const cfg = detectTokenSource({ paths: ['sd.config.mjs'], samples: [], manifests: [] });
  assert.equal(cfg.B5.level, 'generated');
  assert.equal(detectTokenSource({ paths: [], samples: [], manifests: [file('package.json', '{"dependencies":{"react":"19"}}')] }).B5, null);
});

import { detectComponentDocs } from '../scripts/lib/detect.mjs';

const mapping = {
  Button: { component: 'Button', path: 'dist/Button.css' },
  Accordion: { component: 'Accordion', path: 'dist/Accordion' },
  Tooltip: null,
  'Date input': { component: 'DateInput', path: 'dist/labs/DateInput' },
};

test('C docs: a covered component is documented when a doc page names it as a path segment or file', () => {
  const out = detectComponentDocs({
    mapping,
    paths: ['docs/components/button.md', 'docs/components/accordion/index.mdx', 'docs/components/button/demo/basic.md', 'CHANGELOG.md'],
  });
  assert.deepEqual(out.Button.docs, ['docs/components/button.md']);
  assert.deepEqual(out.Accordion.docs, ['docs/components/accordion/index.mdx']);
});

test('C docs: demos, changelogs, RFCs and migration guides are not documentation', () => {
  const out = detectComponentDocs({
    mapping,
    paths: ['docs/rfcs/button.md', 'docs/migration/button.md', 'packages/button/CHANGELOG.md', 'examples/accordion.md'],
  });
  assert.deepEqual(out.Button.docs, []);
  assert.deepEqual(out.Accordion.docs, []);
});

test('C docs: patterns the system does not cover are not listed', () => {
  const out = detectComponentDocs({ mapping, paths: ['docs/tooltip.md'] });
  assert.equal('Tooltip' in out, false);
});

test('C docs: a lifecycle word in the component path or doc page is flagged for the reviewer', () => {
  const out = detectComponentDocs({ mapping, paths: ['docs/labs/date-input.md', 'docs/deprecated/button.md'] });
  assert.equal(out['Date input'].lifecycle, 'labs');
  assert.equal(out.Button.lifecycle, 'deprecated');
});

test('C docs: only the page path is read, so a component with no page has an empty list, not a verdict', () => {
  const out = detectComponentDocs({ mapping, paths: [] });
  assert.deepEqual(out.Button, { component: 'Button', docs: [], lifecycle: null });
});

import { detectBrands } from '../scripts/lib/detect.mjs';

test('B3 brands: two or more named children under a themes or brands folder are candidates', () => {
  const out = detectBrands(['packages/tokens/themes/acme/colors.json', 'packages/tokens/themes/globex/colors.json', 'packages/tokens/themes/globex/type.json']);
  assert.deepEqual(out.names, ['acme', 'globex']);
  assert.equal(out.candidate, true);
});

test('B3 brands: a single theme, or only light and dark, is not multiple brands', () => {
  assert.equal(detectBrands(['src/themes/default/a.css']).candidate, false);
  assert.equal(detectBrands(['src/themes/light.css', 'src/themes/dark.css']).candidate, false);
});

test('B3 brands: tests, examples, docs and node_modules do not count', () => {
  const out = detectBrands(['docs/themes/a/x.md', 'examples/themes/b/x.css', 'node_modules/p/themes/c/x.css', 'test/themes/d/x.js']);
  assert.deepEqual(out.names, []);
});

test('B3 brands: file names are used when themes holds files, minus light, dark and contrast variants', () => {
  const out = detectBrands(['src/brands/acme.css', 'src/brands/globex.css', 'src/brands/dark.css']);
  assert.deepEqual(out.names, ['acme', 'globex']);
});

test('B3 brands: only style or token files count, not source code under a themes folder', () => {
  const out = detectBrands(['src/themes/context.tsx', 'src/themes/hooks/useTheme.ts', 'src/themes/provider/index.js', 'src/themes/classic/theme.css', 'src/themes/modern/theme.scss']);
  assert.deepEqual(out.names, ['classic', 'modern']);
});

test('B3 brands: declaration files and generic words are ignored', () => {
  const out = detectBrands(['themes/index.d.ts', 'themes/theme/a.css', 'themes/package/a.json', 'themes/styles/a.css', 'themes/brand/a.css']);
  assert.deepEqual(out.names, []);
});

test('B3 brands: partials, config, story and test files are not brands', () => {
  const out = detectBrands(['themes/_index.scss', 'themes/_theme.scss', 'themes/tsconfig.json', 'themes/theme-story.css', 'themes/text-styles.json', 'themes/acme-mixin.scss', 'themes/acme/a.css', 'themes/globex/a.css']);
  assert.deepEqual(out.names, ['acme', 'globex']);
});
