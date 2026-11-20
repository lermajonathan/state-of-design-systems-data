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

const STYLE_FILE = /\.(css|scss|sass|less)$/;
const CATEGORY_NAMES = {
  colour: /colou?r|palette/,
  typography: /font|line-height|letter-spacing|typeface|typography/,
  spacing: /(^|-)(space|spacing|gap)(-|$)/,
  sizing: /(^|-)(size|sizes|sizing|width|height)(-|$)/,
  radius: /radius|rounded|corner/,
  border_width: /border-width|stroke-width|outline-width|border-(size|thickness)/,
  shadow: /shadow|elevation/,
  motion: /duration|easing|transition|motion|animation|timing/,
  z_index: /(^|-)z(-index)?(-|$)|zindex/,
  breakpoints: /breakpoint|(^|-)screen(-|$)|(^|-)bp(-|$)/,
};
const NOT_SIZING = /font-size|border-width|line-height|stroke-width|outline-width/;
const COLOUR_WORDS = 'gray|grey|blue|red|green|yellow|orange|purple|pink|teal|cyan|slate|neutral|indigo|violet|amber|lime|emerald|rose|sky|zinc|stone|brown|black|white';
const PRIMITIVE = new RegExp(`(^|-)(${COLOUR_WORDS})-?\\d{1,3}$`);
const SEMANTIC = /(colou?r|text|surface|background|foreground)-(text|surface|background|bg|border|foreground|fg|primary|secondary|default|muted|subtle|strong|inverse|disabled|danger|success|warning|error|info|accent|brand|on)(-|$)/;
const COMPONENT_WORDS = 'button|input|card|modal|dialog|tabs?|select|checkbox|radio|badge|alert|table|menu|tooltip|accordion|toast|tag|chip|avatar|switch|popover|drawer|toggle|link|textarea|breadcrumb|pagination|slider|progress';
const COMPONENT = new RegExp(`^--(?:([a-z0-9]{1,8})-)?(${COMPONENT_WORDS})-`);
const NOT_A_PREFIX = /^(color|colour|font|space|spacing|size|radius|shadow|text|border|z|duration|surface|background)$/;
const MODES = {
  dark: /prefers-color-scheme\s*:\s*dark|\.dark(?![\w-])|\[data-[\w-]*(?:mode|theme|scheme)\s*=\s*["']?dark|\.theme-dark/,
  high_contrast: /forced-colors|prefers-contrast|high-contrast|highcontrast/i,
  density: /density|\.compact(?![\w-])|comfortable|cozy/i,
};

/** B2 to B4: what the custom properties in the shipped style files are called. Names only, never values. */
export function detectTokenFacts(files) {
  const styles = files.filter((f) => STYLE_FILE.test(f.path));
  const names = [...new Set(styles.flatMap((f) => [...f.text.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)].map((m) => m[1])))];
  const categories = {};
  for (const [category, pattern] of Object.entries(CATEGORY_NAMES)) {
    const hits = names.filter((n) => {
      const lower = n.slice(2).toLowerCase();
      return pattern.test(lower) && !(category === 'sizing' && NOT_SIZING.test(lower));
    });
    categories[category] = { found: hits.length > 0, examples: hits.slice(0, 2) };
  }
  const components = names.filter((n) => {
    const m = COMPONENT.exec(n.toLowerCase());
    return m && !NOT_A_PREFIX.test(m[1] ?? '');
  });
  const layers = {
    primitive: names.some((n) => PRIMITIVE.test(n.slice(2).toLowerCase())),
    semantic: names.some((n) => SEMANTIC.test(n.slice(2).toLowerCase())),
    component: components.length >= 3,
  };
  const all = styles.map((f) => f.text).join('\n');
  const modes = Object.fromEntries(Object.entries(MODES).map(([mode, pattern]) => [mode, pattern.test(all)]));
  return { custom_properties: names.length, categories, layers, modes };
}

const LOGICAL = {
  logical_property: /(?:margin|padding|border|inset)-(?:inline|block)(?:-(?:start|end))?(?![\w-])|text-align\s*:\s*(?:start|end)\b|float\s*:\s*inline-(?:start|end)|border-(?:start|end)-(?:start|end)-radius|(?:margin|padding|inset)(?:Inline|Block)(?:Start|End)?\b/,
  direction_selector: /\[dir\s*=\s*["']?(?:rtl|ltr)|:dir\(|\.rtl(?![\w-])/,
};

/** E3: logical properties and direction selectors in the shipped styles. */
export function detectLogicalProperties(files) {
  const kinds = new Set();
  const hits = [];
  for (const f of files) {
    const own = Object.entries(LOGICAL).filter(([, pattern]) => pattern.test(f.text)).map(([kind]) => kind);
    if (own.length > 0) { hits.push(f.path); own.forEach((k) => kinds.add(k)); }
  }
  return { present: hits.length > 0, files: hits, kinds: [...kinds].sort() };
}

// A3: accessibility guidance on the documentation page of ten fixed components.
// Only documentation files that are in the files given are read; a component with
// no page there is unread (null), never zero.
export const A3_COMPONENTS = {
  button: /(^|[\/._-])buttons?([\/._-]|$)/i,
  checkbox: /check-?box/i,
  modal: /(^|[\/._-])(modals?|dialogs?)([\/._-]|$)/i,
  tabs: /(^|[\/._-])tabs?([\/._-]|$)/i,
  select: /(^|[\/._-])(select|combo-?box|dropdown)([\/._-]|$)/i,
  tooltip: /tooltip/i,
  accordion: /accordion|disclosure|collapsible/i,
  'text-input': /(text-?(input|field)|(^|[\/._-])input([\/._-]|$))/i,
  table: /(^|[\/._-])(data-?)?tables?([\/._-]|$)/i,
  toast: /toast|snackbar/i,
};

const DOC_FILE = /\.(md|mdx|markdown)$/i;
const NOT_DOC = /(^|\/)(node_modules|test|tests|__tests__|__snapshots__|fixtures?|demos?|examples?|rfcs?|contributing|\.storybook)\/|changelog|release-notes?|migration|\.test\.|\.spec\.|\.api\.md$|(^|\/)spec\.md$/i;
const A11Y_HEADING = /^#{1,6}\s.*(accessib|a11y|keyboard|aria\b|screen[ -]?reader)/im;

function hasA11yGuidance(text) {
  if (A11Y_HEADING.test(text)) return true;
  const lower = text.toLowerCase();
  const keyboard = /keyboard|\besc(ape)?\b|\barrow keys?\b|tab key/.test(lower);
  const aria = /aria-|\baria\b|screen[ -]?reader|assistive/.test(lower);
  return keyboard && aria;
}

export function detectA11yDocs(files) {
  const docs = files.filter((f) => DOC_FILE.test(f.path) && !NOT_DOC.test(f.path));
  const components = {};
  for (const [name, pattern] of Object.entries(A3_COMPONENTS)) {
    const pages = docs.filter((f) => pattern.test(f.path));
    components[name] = pages.length === 0
      ? { docs: [], guidance: null }
      : { docs: pages.map((p) => p.path).slice(0, 6), guidance: pages.some((p) => hasA11yGuidance(p.text)) };
  }
  const names = Object.keys(components);
  return {
    components,
    read: names.filter((n) => components[n].guidance !== null).length,
    with_guidance: names.filter((n) => components[n].guidance === true).length,
    unread: names.filter((n) => components[n].guidance === null),
  };
}

// E4: a documented way to translate the strings components ship with.
// A page counts when it is about translation and names a mechanism (provider, bundle,
// messages, locale setting) that applies to the components' own text. A level is only
// suggested here; the reviewer reads the page before it scores.
const L10N_PAGE = /(i18n|l10n|locali[sz]|internationali[sz]|translat|(^|[\/._-])locales?([\/._-]|$))/i;
const NOT_L10N_PAGE = /(^|\/)(node_modules|test|tests|__tests__|demos?|examples?|rfcs?)\/|changelog|release-notes?|migration|\.api\.md$|rtl|right-to-left|direction/i;
const L10N_MECHANISM = /(provider|bundle|messages?|locale\s*(prop|setting|object)?|translations?|dictionary|strings)/i;
const BUILT_IN_TEXT = /(default (text|labels?|strings?)|built-?in|every component|all components|components?)/i;
const LOCALE_BUNDLE = /(^|\/)(locales?|i18n|l10n|translations?|intl|lang)\/[^\/]+\.(js|mjs|cjs|json|ts)$/i;

export function detectLocalisation({ pages, packagePaths }) {
  const hits = pages.filter((p) => L10N_PAGE.test(p.path) && !NOT_L10N_PAGE.test(p.path) && L10N_MECHANISM.test(p.text) && BUILT_IN_TEXT.test(p.text));
  const bundles = packagePaths.filter((p) => LOCALE_BUNDLE.test(p)).length;
  return { level: hits.length > 0 ? 'documented' : null, pages: hits.map((p) => p.path).slice(0, 6), bundles };
}

// B1 and B5: token source files and the build that turns them into platform outputs.
export const TOKEN_FILE = /^(?!(?:.*\/)?node_modules\/)(?:(?:.*\/)?(?:design-)?tokens?\/.+\.(?:json5?|ya?ml)|.+\.tokens\.json)$/;
export const TOKEN_BUILD_FILE = /(^|\/)(sd|style-dictionary|terrazzo|tokens-studio)\.config\.(?:[cm]?[jt]s|json)$/;
const TOKEN_TOOL = /^(style-dictionary|@tokens-studio\/[\w-]+|@terrazzo\/[\w-]+|@cobalt-ui\/[\w-]+|theo|token-transformer|@amzn\/style-dictionary)$/;

function toolInManifest(text) {
  let json;
  try { json = JSON.parse(text); } catch { return null; }
  const names = [...Object.keys(json.dependencies ?? {}), ...Object.keys(json.devDependencies ?? {})];
  return names.find((n) => TOKEN_TOOL.test(n)) ?? null;
}

/** B1 and B5 for one repository. Only evidence is returned; a repository without any is unread (null), never "none".
 *  `samples` are token-looking files read from the commit; B1 needs one of them to carry `$value` (dtcg) or `value` (structured). */
export function detectTokenSource({ paths, samples, manifests }) {
  const dtcg = samples.filter((f) => /"\$value"\s*:|^\s*\$value\s*:/m.test(f.text)).map((f) => f.path);
  const structured = samples.filter((f) => !dtcg.includes(f.path) && /"value"\s*:|^\s*value\s*:/m.test(f.text)).map((f) => f.path);
  const B1 = dtcg.length > 0 ? { level: 'dtcg', files: dtcg } : structured.length > 0 ? { level: 'structured', files: structured } : null;
  const cfg = paths.filter((p) => TOKEN_BUILD_FILE.test(p));
  const inManifest = manifests.map((m) => ({ path: m.path, tool: toolInManifest(m.text) })).filter((m) => m.tool);
  let B5 = null;
  if (cfg.length > 0 || inManifest.length > 0) {
    const tool = inManifest[0]?.tool ?? cfg[0].match(/(sd|style-dictionary|terrazzo|tokens-studio)\.config/)[1].replace(/^sd$/, 'style-dictionary');
    B5 = { level: 'generated', tool, files: [...inManifest.map((m) => m.path), ...cfg] };
  }
  return { B1, B5 };
}

// C: is each covered component documented in the repository, and does its path
// carry a lifecycle word? Only paths are read. A component with no page here is
// not "undocumented": its page may live on a site or in another repository.
const LIFECYCLE = /(deprecated|legacy|unstable|experimental|labs|alpha|beta)/i;
const squash = (s) => s.toLowerCase().replace(/[\s_-]+/g, '');
const stem = (segment) => segment.replace(/(\.[a-z0-9]+)+$/i, '');

export function detectComponentDocs({ mapping, paths }) {
  const docs = paths.filter((p) => DOC_FILE.test(p) && !NOT_DOC.test(p));
  const out = {};
  for (const [pattern, found] of Object.entries(mapping)) {
    if (!found) continue;
    const want = squash(found.component);
    const pages = docs.filter((p) => p.split('/').some((segment) => squash(stem(segment)) === want));
    const word = (found.path.match(LIFECYCLE) || pages.map((p) => p.match(LIFECYCLE)).find(Boolean) || [])[1];
    out[pattern] = { component: found.component, docs: pages.slice(0, 6), lifecycle: word ? word.toLowerCase() : null };
  }
  return out;
}

// B3, multiple brands or themes: named children of a themes/ or brands/ folder.
// Only path names are read. Light, dark, contrast and density variants are modes,
// not brands. The result is a candidate list for the reviewer, never a score.
const BRAND_FOLDER = /(^|\/)(themes?|brands?)\/([^\/]+)(\/|$)/i;
const NOT_BRAND_PATH = /(^|\/)(node_modules|docs?|examples?|demos?|tests?|__tests__|fixtures?|stories|\.storybook)\//i;
const BRAND_FILE = /\.(css|scss|sass|less|json5?|ya?ml)$/i;
const MODE_NAME = /^(theme|themes|brand|brands|styles?|package|src|lib|dist|assets|colors?|builtins|plugins?|internal|interface|context|hooks?|provider|readme|changelog|config|default|base|index|common|shared|light|dark|auto|system|contrast|high-?contrast|hc|compact|comfortable|dense|density|mixins?|utils?|types?|tokens?|variables?)$/i;

export function detectBrands(paths) {
  const names = new Set();
  for (const path of paths) {
    if (NOT_BRAND_PATH.test(path) || !BRAND_FILE.test(path) || /\.d\.[a-z]+$/.test(path)) continue;
    const hit = path.match(BRAND_FOLDER);
    if (!hit) continue;
    const name = stem(hit[3]).toLowerCase();
    if (name.startsWith('_') || /(config|styles?|story|stories|test|mixin|project|telemetry|scss|doc|tokens?)$/.test(name) || name.length < 2 || MODE_NAME.test(name) || /^(light|dark)[-_]|[-_](light|dark)$/.test(name)) continue;
    names.add(name);
  }
  const list = [...names].sort();
  return { names: list.slice(0, 12), count: list.length, candidate: list.length >= 2 };
}
