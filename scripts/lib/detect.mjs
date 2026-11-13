// Presence checks that can be read from file names and file contents.
// Each returns what was found and where, so a reviewer can verify it.

const MEDIA = {
  reduced_motion: /prefers-reduced-motion/,
  color_scheme: /prefers-color-scheme|color-scheme\s*:/,
  forced_colors: /forced-colors|-ms-high-contrast/,
};

/** A4: which user-preference media features appear in the given files. */
export function detectMediaFeatures(files) {
  const found = { files: {} };
  for (const [feature, pattern] of Object.entries(MEDIA)) {
    found.files[feature] = files.filter((f) => pattern.test(f.text)).map((f) => f.path);
    found[feature] = found.files[feature].length > 0;
  }
  return { reduced_motion: found.reduced_motion, color_scheme: found.color_scheme, forced_colors: found.forced_colors, files: found.files };
}

const A11Y_TOOLS = [
  'jest-axe', 'vitest-axe', '@axe-core/playwright', '@axe-core/react', 'axe-core', 'axe-playwright',
  'cypress-axe', 'pa11y-ci', 'pa11y', 'accessibility-checker', '@storybook/addon-a11y', 'test-storybook',
];

const mentions = (text, tool) => text.includes(tool);
const toolsIn = (text) => A11Y_TOOLS.filter((tool) => mentions(text, tool));

function scriptsRunningTools(manifests) {
  const out = [];
  for (const m of manifests) {
    let scripts = {};
    try { scripts = JSON.parse(m.text).scripts ?? {}; } catch { /* not JSON */ }
    for (const [name, command] of Object.entries(scripts)) {
      const tools = toolsIn(command);
      if (tools.length > 0) out.push({ name, tool: tools[0] });
    }
  }
  return out;
}

// A workflow step that runs a test suite, directly or through a task runner.
const RUNS_TESTS = /(?:^|[\s:|-])(?:(?:npm|yarn|pnpm|bun|ut|nx|turbo|lerna)\s+(?:run\s+)?(?:[\w@:./=-]+\s+)*?(?:test|tests)(?::[\w-]+)?\b|(?:jest|vitest|playwright\s+test|cypress\s+run|karma\s+start)\b)/m;

/** A2: 'ci' when a workflow runs a tool, 'present' when only declared, else 'none'. */
export function detectA11yCi({ workflows, manifests, testFiles = [] }) {
  const declared = manifests.flatMap((m) => toolsIn(m.text));
  const workflowText = workflows.map((w) => w.text).join('\n');
  const direct = toolsIn(workflowText)[0];
  if (direct) return { level: 'ci', tool: direct };
  const viaScript = scriptsRunningTools(manifests).find((s) => new RegExp(`\\b${s.name}\\b`).test(workflowText));
  if (viaScript) return { level: 'ci', tool: viaScript.tool };
  const imported = testFiles.flatMap((f) => toolsIn(f.text).map((tool) => ({ tool, path: f.path })));
  if (imported.length > 0 && RUNS_TESTS.test(workflowText)) {
    return { level: 'ci', tool: imported[0].tool, via: 'test-files', example: imported[0].path, workflow: workflows.find((w) => RUNS_TESTS.test(w.text)).path };
  }
  if (declared.length > 0) return { level: 'present', tool: declared[0] };
  return { level: 'none', tool: null };
}

const CONTRIBUTING = /(^|\/)(contributing|contribute)(\.[a-z]+)?$/i;

/** D5: a contribution guide at the root, in .github or in docs. */
export function detectContributing(paths) {
  const hits = paths.filter((p) => CONTRIBUTING.test(p));
  return { present: hits.length > 0, files: hits };
}

const RECORDS = /(^|\/)(adrs?|rfcs?|decisions?|proposals?|decision-records?)(\/|$)/i;
const ROADMAP = /(^|\/)roadmap(\.[a-z]+)?$/i;

/** D6: 'records' for ADR/RFC style directories, 'roadmap' for a roadmap file, else 'none'. */
export function detectDecisionRecords(paths) {
  const records = paths.filter((p) => RECORDS.test(p));
  if (records.length > 0) return { level: 'records', files: records };
  const roadmap = paths.filter((p) => ROADMAP.test(p));
  return { level: roadmap.length > 0 ? 'roadmap' : 'none', files: roadmap };
}

export const CHANGELOG_FILE = /(^|\/)(changelog|changes|history|release-notes)((\.[A-Za-z-]+)*\.(md|mdx|txt|rst))?$/i;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** D4: 'covers_latest' when a changelog file names the latest stable version, 'exists' when one is
 *  present without it, else 'none'. Only changelog files in the repository are read here. */
export function detectChangelog(files, version) {
  const exact = new RegExp(`(?<![\\d.])v?${escape(version)}(?![\\d]|\\.\\d)`);
  const hit = files.find((f) => exact.test(f.text));
  if (hit) return { level: 'covers_latest', file: hit.path };
  if (files.length > 0) return { level: 'exists', file: files[0].path };
  return { level: 'none', file: null };
}
