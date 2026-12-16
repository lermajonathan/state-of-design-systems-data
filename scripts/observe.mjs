#!/usr/bin/env node
// Drafts the presence checks that can be read automatically. Output goes to
// data/drafts/<id>.json for a reviewer to confirm; nothing here is scored.
//
//   node scripts/observe.mjs --part tarball [--only id]   A4, from the pinned npm tarball
//   node scripts/observe.mjs --part styles [--only id]   B2 to B4 and E3, from the pinned npm tarball
//   node scripts/observe.mjs --part components [--only id]   C, names in the pinned npm tarball
//   node scripts/observe.mjs --part repo    [--only id]   A2, D5, D6, from the pinned commit
//   node scripts/observe.mjs --part docs   [--only id]   A3, documentation pages of ten components in the pinned commit
//   node scripts/observe.mjs --part strings [--only id]  E4, localisation pages in the pinned commit and locale bundles in the package
//   node scripts/observe.mjs --part tokensrc [--only id]  B1 and B5, token files and token build tools in the pinned commit (only evidence is stored)
//   node scripts/observe.mjs --part cdocs  [--only id]   C, doc pages of the components C_names found, from the file tree of the pinned commit
//   node scripts/observe.mjs --part cstable [--only id]  C, lifecycle signals (path word, prefixed export, @deprecated) for the components C_names found, from the pinned npm tarball
//   node scripts/observe.mjs --part brands [--only id]   B3, candidate brand or theme folders in the pinned commit and the package (names only)
//   node scripts/observe.mjs --part flags                 marks drafts a reviewer must not take at face value
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { measureContrastFiles, isDefaultThemeFile } from './lib/tokens.mjs';
import { measureThemeFiles, THEME_OBJECTS } from './lib/jstokens.mjs';
import { isTokenPackage, stableVersionOnOrBefore } from './lib/registry.mjs';
import { A3_COMPONENTS, detectComponentDocs, detectBrands, CHANGELOG_FILE, detectA11yCi, detectA11yDocs, detectLocalisation, detectChangelog, detectContributing, detectDecisionRecords, detectLogicalProperties, detectMediaFeatures, detectTokenFacts, detectTokenSource, TOKEN_FILE, TOKEN_BUILD_FILE } from './lib/detect.mjs';
import { detectPackageLifecycle } from './lib/cstable.mjs';
import { candidateMapping, coverage, normalise } from './lib/coverage.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const arg = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const part = arg('--part');
const only = arg('--only');
if (!['tarball', 'styles', 'components', 'repo', 'docs', 'strings', 'contrast', 'tokensrc', 'cdocs', 'cstable', 'brands', 'flags'].includes(part)) throw new Error('Use --part tarball, styles, components, repo, docs, strings, contrast, tokensrc, cdocs, cstable, brands or flags');

const run = (cmd, argv, cwd) =>
  execFileSync(cmd, argv, { cwd, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
const list = JSON.parse(readFileSync(`${root}data/systems.json`, 'utf8'));
const TEXT = /\.(css|scss|sass|less|js|mjs|cjs|ts|tsx|jsx|json|ya?ml)$/;
const MAX_FILE = 2_000_000;

const walk = (dir) => readdirSync(dir, { recursive: true }).map(String).filter((p) => !p.split('/').includes('node_modules') && !p.startsWith('.git/'));
const readText = (dir, paths) => paths
  .filter((p) => TEXT.test(p) && statSync(`${dir}/${p}`).isFile() && statSync(`${dir}/${p}`).size < MAX_FILE)
  .map((p) => ({ path: p, text: readFileSync(`${dir}/${p}`, 'utf8') }));

function unpackTarball(capture) {
  const dir = `${root}.cache/${capture.id}`;
  mkdirSync(`${dir}/package`, { recursive: true });
  run('curl', ['-sS', '--fail', '-o', `${dir}/package.tgz`, capture.sources.tarball]);
  run('tar', ['-xzf', `${dir}/package.tgz`, '-C', `${dir}/package`, '--strip-components=1']);
  return `${dir}/package`;
}

function draftTarball(capture) {
  const dir = unpackTarball(capture);
  const found = detectMediaFeatures(readText(dir, walk(dir)));
  const first = (key) => found.files[key].slice(0, 3);
  return { A4: { reduced_motion: found.reduced_motion, color_scheme: found.color_scheme, forced_colors: found.forced_colors,
    files: { reduced_motion: first('reduced_motion'), color_scheme: first('color_scheme'), forced_colors: first('forced_colors') },
    source: capture.sources.tarball } };
}

// Names and counts only: token values are never stored (DECISIONES.md n.º 21).
function draftStyles(capture) {
  const dir = unpackTarball(capture);
  const files = readText(dir, walk(dir));
  const logical = detectLogicalProperties(files);
  return {
    tokens: { ...detectTokenFacts(files), source: capture.sources.tarball },
    E3_styles: { present: logical.present, kinds: logical.kinds, files: logical.files.slice(0, 3), source: capture.sources.tarball },
  };
}

// C: file and folder names in the main package that match a reference pattern.
// A lower bound by name only: stability and documentation are not checked here.
function draftComponents(capture) {
  const dir = unpackTarball(capture);
  const patterns = JSON.parse(readFileSync(`${root}data/reference/component-patterns.json`, 'utf8')).patterns;
  const seen = new Map();
  for (const path of walk(dir).sort((a, b) => a.split('/').length - b.split('/').length)) {
    const segments = path.split('/');
    if (segments.some((x) => /^(mixins|placeholders|variables|utils|helpers|icons|svg|test|tests|__tests__|docs|examples|fixtures|stories|dist-types)$/i.test(x))) continue;
    segments.forEach((segment, i) => {
      const name = segment.replace(/^_+/, '').replace(/(\.(d|stories|module|test|spec|min))*\.[a-z]+$/i, '');
      if (name.length < 3 || /^(index|types|utils|styles|theme|test|tests)$/i.test(name)) return;
      if (i < segments.length - 1 || /\.(js|mjs|cjs|ts|tsx|jsx|css|scss|vue|svelte)$/.test(segment)) {
        if (!seen.has(normalise(name))) seen.set(normalise(name), { name, path: segments.slice(0, i + 1).join('/') });
      }
    });
  }
  const mapping = candidateMapping([...seen.values()], patterns);
  const asComponents = Object.fromEntries(Object.entries(mapping).map(([k, v]) => [k, v ? v.component : null]));
  const result = coverage(asComponents, patterns);
  return { C_names: { covered: result.covered.length, points: result.points, mapping, names_seen: seen.size, source: capture.sources.tarball } };
}

function draftRepo(capture) {
  const dir = `${root}.cache/${capture.id}-repo`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  run('git', ['init', '-q'], dir);
  run('git', ['remote', 'add', 'origin', capture.repository], dir);
  run('git', ['fetch', '-q', '--depth=1', 'origin', capture.commit], dir);
  run('git', ['checkout', '-q', 'FETCH_HEAD'], dir);
  const paths = walk(dir);
  const workflows = readText(dir, paths.filter((p) => /^(\.github\/workflows\/.+\.ya?ml|\.circleci\/config\.ya?ml|\.gitlab-ci\.ya?ml|\.buildkite\/.+|azure-pipelines\.ya?ml|\.travis\.ya?ml)$/.test(p)));
  const manifests = readText(dir, paths.filter((p) => /(^|\/)package\.json$/.test(p)));
  const TEST_FILE = /(\.(test|spec)\.[cm]?[jt]sx?$|__tests__\/|(^|\/)(e2e|playwright|cypress|tests?|testing|test-utils|a11y)\/.+\.[cm]?[jt]sx?$|(setup|vitest|jest)[^\/]*\.[cm]?[jt]s$|(accessib|a11y|axe)[^\/]*\.[cm]?[jt]sx?$)/;
  const testFiles = readText(dir, paths.filter((p) => TEST_FILE.test(p)).slice(0, 4000));
  // Newest entries come first in a changelog, so the top of each file is enough.
  const changelogs = paths.filter((p) => CHANGELOG_FILE.test(p) && statSync(`${dir}/${p}`).isFile())
    .slice(0, 40).map((p) => ({ path: p, text: readFileSync(`${dir}/${p}`, 'utf8').slice(0, 400_000) }));
  const out = {
    A2: { ...detectA11yCi({ workflows, manifests, testFiles }), source: `${capture.repository}/tree/${capture.commit}` },
    D4: { ...detectChangelog(changelogs, capture.version), version: capture.version, source: `${capture.repository}/tree/${capture.commit}` },
    D5: { ...detectContributing(paths), source: `${capture.repository}/tree/${capture.commit}` },
    D6: { ...detectDecisionRecords(paths), source: `${capture.repository}/tree/${capture.commit}` },
  };
  rmSync(dir, { recursive: true, force: true });
  return out;
}

// A3: reads only the markdown pages that match the ten sample components, so the
// repository is fetched without file contents and those pages are checked out alone.
function draftDocs(capture) {
  const dir = `${root}.cache/${capture.id}-docs`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  run('git', ['init', '-q'], dir);
  run('git', ['config', 'gc.auto', '0'], dir);
  run('git', ['config', 'maintenance.auto', 'false'], dir);
  run('git', ['remote', 'add', 'origin', capture.repository], dir);
  run('git', ['fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', capture.commit], dir);
  const tree = run('git', ['ls-tree', '-r', '--name-only', 'FETCH_HEAD'], dir).split('\n').filter(Boolean);
  const wanted = tree.filter((p) => /\.(md|mdx|markdown)$/i.test(p) && !p.split('/').includes('node_modules')
    && Object.values(A3_COMPONENTS).some((re) => re.test(p))).slice(0, 1500);
  for (let i = 0; i < wanted.length; i += 200) run('git', ['checkout', '-q', 'FETCH_HEAD', '--', ...wanted.slice(i, i + 200)], dir);
  const files = wanted.filter((p) => existsSync(`${dir}/${p}`)).map((p) => ({ path: p, text: readFileSync(`${dir}/${p}`, 'utf8').slice(0, 400_000) }));
  const out = { A3: { ...detectA11yDocs(files), pages_in_repo: wanted.length, source: `${capture.repository}/tree/${capture.commit}` } };
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  return out;
}

// C: documentation of the components C_names found. Reads only the file tree of the pinned commit (no blobs).
function draftCDocs(capture, draft) {
  if (!draft.C_names) throw new Error('run --part components first');
  if (!capture.repository) return {};
  const dir = `${root}.cache/${capture.id}-cdocs`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  run('git', ['init', '-q'], dir);
  run('git', ['config', 'gc.auto', '0'], dir);
  run('git', ['config', 'maintenance.auto', 'false'], dir);
  run('git', ['remote', 'add', 'origin', capture.repository], dir);
  run('git', ['fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', capture.commit], dir);
  const paths = run('git', ['ls-tree', '-r', '--name-only', 'FETCH_HEAD'], dir).split('\n').filter(Boolean);
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  const pages = detectComponentDocs({ mapping: draft.C_names.mapping, paths });
  const entries = Object.values(pages);
  return { C_docs: { pages, covered: entries.length, with_page: entries.filter((e) => e.docs.length).length, lifecycle: entries.filter((e) => e.lifecycle).length, tree_paths: paths.length, source: `${capture.repository}/tree/${capture.commit}` } };
}

// C, stable: lifecycle signals in the pinned npm package. Null is "not marked by the package", not "stable".
function draftCStable(capture, draft) {
  if (!draft.C_names) throw new Error('run --part components first');
  const dir = unpackTarball(capture);
  const files = readText(dir, walk(dir).filter((p) => /\.(d\.ts|d\.mts|js|mjs|cjs)$/.test(p)));
  const components = detectPackageLifecycle({ mapping: draft.C_names.mapping, files });
  const entries = Object.values(components);
  return { C_stable_pkg: { components, covered: entries.length, marked: entries.filter((e) => e.lifecycle).length, confirmed: false, source: capture.sources.tarball } };
}

// B3, brands: folder and file names only, from the pinned commit's tree and the published package.
function draftBrands(capture) {
  const out = { package: detectBrands(walk(unpackTarball(capture))), source: capture.sources.tarball };
  if (capture.repository) {
    const dir = `${root}.cache/${capture.id}-brands`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    run('git', ['init', '-q'], dir);
    run('git', ['config', 'gc.auto', '0'], dir);
    run('git', ['config', 'maintenance.auto', 'false'], dir);
    run('git', ['remote', 'add', 'origin', capture.repository], dir);
    run('git', ['fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', capture.commit], dir);
    out.repo = detectBrands(run('git', ['ls-tree', '-r', '--name-only', 'FETCH_HEAD'], dir).split('\n').filter(Boolean));
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
  return { B3_brands: out };
}

// E4: reads only markdown pages whose path is about localisation, plus the file names in the package.
function draftStrings(capture) {
  const pkgPaths = walk(unpackTarball(capture));
  let pages = [];
  if (capture.repository) {
    const dir = `${root}.cache/${capture.id}-strings`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    run('git', ['init', '-q'], dir);
    run('git', ['config', 'gc.auto', '0'], dir);
    run('git', ['config', 'maintenance.auto', 'false'], dir);
    run('git', ['remote', 'add', 'origin', capture.repository], dir);
    run('git', ['fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', capture.commit], dir);
    const tree = run('git', ['ls-tree', '-r', '--name-only', 'FETCH_HEAD'], dir).split('\n').filter(Boolean);
    const wanted = tree.filter((p) => /\.(md|mdx|markdown)$/i.test(p) && !p.split('/').includes('node_modules')
      && /(i18n|l10n|locali[sz]|internationali[sz]|translat|(^|[\/._-])locales?([\/._-]|$))/i.test(p)).slice(0, 400);
    for (let i = 0; i < wanted.length; i += 200) run('git', ['checkout', '-q', 'FETCH_HEAD', '--', ...wanted.slice(i, i + 200)], dir);
    pages = wanted.filter((p) => existsSync(`${dir}/${p}`)).map((p) => ({ path: p, text: readFileSync(`${dir}/${p}`, 'utf8').slice(0, 400_000) }));
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
  const found = detectLocalisation({ pages, packagePaths: pkgPaths });
  return { E4_read: { ...found, source: capture.repository ? `${capture.repository}/tree/${capture.commit}` : capture.sources.tarball } };
}

// B1 and B5: a blobless fetch lists the tree, then only token-looking files and package manifests are checked out.
// Evidence only: a repository with none stays unread. Entries a reviewer already wrote by hand are kept.
function draftTokenSource(capture, draft) {
  if (!capture.repository) return {};
  const dir = `${root}.cache/${capture.id}-tokensrc`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  run('git', ['init', '-q'], dir);
  run('git', ['config', 'gc.auto', '0'], dir);
  run('git', ['config', 'maintenance.auto', 'false'], dir);
  run('git', ['remote', 'add', 'origin', capture.repository], dir);
  run('git', ['fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', capture.commit], dir);
  const tree = run('git', ['ls-tree', '-r', '--name-only', 'FETCH_HEAD'], dir).split('\n').filter(Boolean);
  const tokenFiles = tree.filter((p) => TOKEN_FILE.test(p)).slice(0, 80);
  const manifestPaths = tree.filter((p) => /(^|\/)package\.json$/.test(p) && !p.split('/').includes('node_modules')).slice(0, 150);
  const wanted = [...tokenFiles, ...manifestPaths];
  for (let i = 0; i < wanted.length; i += 200) run('git', ['checkout', '-q', 'FETCH_HEAD', '--', ...wanted.slice(i, i + 200)], dir);
  const read = (p) => ({ path: p, text: readFileSync(`${dir}/${p}`, 'utf8').slice(0, 400_000) });
  const found = detectTokenSource({ paths: tree, samples: tokenFiles.filter((p) => existsSync(`${dir}/${p}`)).map(read), manifests: manifestPaths.filter((p) => existsSync(`${dir}/${p}`)).map(read) });
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  const url = (p) => `${capture.repository}/blob/${capture.commit}/${p}`;
  const out = {};
  if (found.B1 && !draft.B1) out.B1 = { level: found.B1.level, evidence: found.B1.files.slice(0, 3).map((p) => ({ url: url(p), note: found.B1.level === 'dtcg' ? 'Token file with `$value`.' : 'Token file with `value` (structured source).' })), files_found: found.B1.files.length, checked: '2026-11-13', confirmed: false };
  if (found.B5 && !draft.B5) out.B5 = { level: found.B5.level, tool: found.B5.tool, evidence: found.B5.files.slice(0, 3).map((p) => ({ url: url(p), note: `Declares or configures ${found.B5.tool}.` })), checked: '2026-11-13', confirmed: false };
  return out;
}

// A1: pairs derived from token names in the shipped CSS (.css only: preprocessor sources are not resolved).
// Companion token packages are pinned to the newest stable version published on or before the capture day (DECISIONES.md n.º 52).
function companionTokenFiles(capture, system) {
  const found = [];
  for (const name of system.packages.filter((n) => n !== system.main_package && (isTokenPackage(n) || THEME_OBJECTS[system.id]?.package === n))) {
    try {
      const doc = JSON.parse(run('curl', ['-sS', '--fail', `https://registry.npmjs.org/${name.replace('/', '%2f')}`]));
      const exception = THEME_OBJECTS[system.id]?.package === name ? THEME_OBJECTS[system.id].pin : null;
      const pin = exception ? { version: exception, published: doc.time[exception] } : stableVersionOnOrBefore(doc.time, capture.captured);
      if (!pin) continue;
      const dir = `${root}.cache/${capture.id}/companion-${name.replace(/\W+/g, '_')}`;
      mkdirSync(`${dir}/package`, { recursive: true });
      run('curl', ['-sS', '--fail', '-o', `${dir}/package.tgz`, doc.versions[pin.version].dist.tarball]);
      run('tar', ['-xzf', `${dir}/package.tgz`, '-C', `${dir}/package`, '--strip-components=1']);
      const themeObjects = THEME_OBJECTS[system.id]?.package === name ? THEME_OBJECTS[system.id].files : null;
      const files = readText(`${dir}/package`, walk(`${dir}/package`)).filter((f) => themeObjects ? themeObjects.test(f.path) : /\.css$/.test(f.path) && !/\.min\./.test(f.path) && isDefaultThemeFile(f.path))
        .map((f) => ({ ...f, path: `${name}@${pin.version}/${f.path}` }));
      found.push({ name, version: pin.version, published: pin.published, files });
    } catch (error) {
      console.error(`  companion ${name} skipped: ${error.message.split('\n')[0]}`);
    }
  }
  return found;
}

// Files of the pinned commit whose path matches `pattern`, fetched without the rest of the tree's blobs.
function repoFiles(capture, pattern) {
  const dir = `${root}.cache/${capture.id}-repofiles`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  run('git', ['init', '-q'], dir);
  run('git', ['config', 'gc.auto', '0'], dir);
  run('git', ['config', 'maintenance.auto', 'false'], dir);
  run('git', ['remote', 'add', 'origin', capture.repository], dir);
  run('git', ['fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', capture.commit], dir);
  const wanted = run('git', ['ls-tree', '-r', '--name-only', 'FETCH_HEAD'], dir).split('\n').filter((p) => p && pattern.test(p));
  if (wanted.length > 0) run('git', ['checkout', '-q', 'FETCH_HEAD', '--', ...wanted], dir);
  const files = wanted.filter((p) => existsSync(`${dir}/${p}`)).map((p) => ({ path: p, text: readFileSync(`${dir}/${p}`, 'utf8') }));
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  return files;
}

function draftContrast(capture) {
  const system = list.systems ? list.systems.find((x) => x.id === capture.id) : list.find((x) => x.id === capture.id);
  const dir = unpackTarball(capture);
  const own = readText(dir, walk(dir)).filter((f) => /\.css$/.test(f.path) && !/\.min\./.test(f.path) && isDefaultThemeFile(f.path));
  const mainResult = measureContrastFiles(own);
  const trim = (m) => (m ? { mean_ratio: m.mean_ratio, pairs: m.pairs } : null);
  const base = { measurable: mainResult.measurable, css_files: own.length, light: trim(mainResult.light), dark: trim(mainResult.dark), source: capture.sources.tarball };
  if (mainResult.measurable) return { A1: base };
  const themes = THEME_OBJECTS[system.id];
  if (themes?.source === 'repo') {
    // The package carries no colours (shadcn is only a CLI): the values are in a file of the repository at the pinned commit, read as text (DECISIONES.md n.º 81).
    const files = repoFiles(capture, themes.files);
    const result = measureThemeFiles(files, themes);
    return { A1: { ...base, measurable: result.measurable, css_files: files.length, light: trim(result.light), dark: trim(result.dark), read_from: `${capture.repository}/tree/${capture.commit}` } };
  }
  if (themes && themes.package === system.main_package) {
    // The values are SCSS settings inside the main package itself (GOV.UK, USWDS): read as text, never compiled.
    const scss = readText(dir, walk(dir)).filter((f) => themes.files.test(f.path));
    const result = measureThemeFiles(scss, themes);
    return { A1: { ...base, measurable: result.measurable, css_files: scss.length, light: trim(result.light), dark: trim(result.dark), read_from: system.main_package } };
  }
  const companions = companionTokenFiles(capture, system);
  const files = companions.flatMap((c) => c.files);
  if (files.length === 0) return { A1: base };
  const result = themes ? measureThemeFiles(files, themes) : measureContrastFiles(files);
  return { A1: { ...base, measurable: result.measurable, css_files: files.length, light: trim(result.light), dark: trim(result.dark),
    companion_packages: companions.map((c) => ({ name: c.name, version: c.version, published: c.published })) } };
}

// Reasons a draft is only a lower bound. Written into each draft as `review`.
function reviewFlags(draft) {
  const flags = [];
  if (draft.A2?.via === 'test-files') flags.push(`A2: inferred ci (${draft.A2.tool} imported in ${draft.A2.example}, tests run by ${draft.A2.workflow}); confirm that file runs in that workflow`);
  if (draft.A2?.level === 'present') flags.push('A2: tool declared, but CI may run it through a generic test command; read the workflow before scoring');
  if (draft.A2 && draft.A2.level === 'none') flags.push('A2: nothing found in the root workflows and manifests; check monorepo packages and other CI services');
  if (draft.A4 && !draft.A4.reduced_motion && !draft.A4.color_scheme && !draft.A4.forced_colors) {
    flags.push('A4: nothing found in the main package; it may re-export other packages that carry the styles');
  }
  if (draft.D4 && draft.D4.level !== 'covers_latest') flags.push(`D4: ${draft.D4.level} in the repository files; release notes may live in GitHub releases or the documentation site, check there for ${draft.D4.version}`);
  if (draft.D6?.level === 'none') flags.push('D6: only directory and file names were checked; look for a decision log in the documentation site');
  if (draft.tokens && draft.tokens.custom_properties < 50) flags.push(`tokens: only ${draft.tokens.custom_properties} CSS custom properties in the main package; tokens may be theme objects in JavaScript or live in another package, so B2 to B4 here are a lower bound`);
  if (draft.tokens && draft.tokens.custom_properties >= 50 && !draft.tokens.layers.primitive && !draft.tokens.layers.semantic) flags.push('tokens: the property names do not follow the patterns the layer check knows; read them before scoring B2');
  if (draft.E3_styles && !draft.E3_styles.present) flags.push('E3: no logical property or direction selector found in the main package; the styles may come from another package');
  if (draft.C_names && draft.C_names.names_seen < 150) flags.push(`C: only ${draft.C_names.names_seen} file and folder names in the main package; the components may ship in other packages, so this count is a lower bound`);
  if (draft.C_names && draft.C_names.covered < 10) flags.push(`C: only ${draft.C_names.covered} names matched; component names may carry a prefix (for example usa- or bpk-component-) that the name match does not strip`);
  if (draft.B3_brands) flags.push(draft.B3_brands.package.candidate || draft.B3_brands.repo?.candidate ? `B3 brands: theme or brand folders with several names (${[...(draft.B3_brands.package.names), ...(draft.B3_brands.repo?.names || [])].filter((v, i, a) => a.indexOf(v) === i).join(', ')}); open them to confirm they are separate brands and not modes or demos` : 'B3 brands: no folder of several named brands or themes in the package or repository file names; this is unread, not zero, because brands may be set by configuration in code');
  if (draft.C_docs) flags.push(`C: ${draft.C_docs.with_page} of ${draft.C_docs.covered} covered components have a page in the repository files (${draft.C_docs.lifecycle} with a lifecycle word such as labs or deprecated in the path); the others are unread, not undocumented, because their documentation may live in a separate repository or the documentation site`);
  if (draft.C_names) flags.push('C: matched by name only; check that each component is stable and documented before scoring');
  if (draft.A3) flags.push(`A3: ${draft.A3.read} of 10 sample components have a page in the repository files (${draft.A3.with_guidance} with accessibility guidance); the other ${10 - draft.A3.read} are unread, not zero, because their documentation may live in a separate repository or the documentation site`);
  if (draft.E4_read) flags.push(draft.E4_read.level ? `E4: ${draft.E4_read.pages.length} localisation page(s) match a translation mechanism by wording; read them to confirm they translate the components' own text (documented) and not only dates or numbers` : `E4: no localisation page in the repository files${draft.E4_read.bundles ? ` but ${draft.E4_read.bundles} locale bundle file(s) in the package` : ''}; the documentation site may have one, so this is unread, not zero`);
  if (draft.A1) flags.push(!draft.A1.measurable ? `A1: no system-level text/page-background token pair in the ${draft.A1.css_files} .css file(s) of the package (component tokens are not used; tokens may live in another package or in preprocessor sources): unread by this method, not zero` : !draft.A1.light ? 'A1: pair names found but their values did not resolve to plain colours: unread by this method, not zero' : `A1: ${draft.A1.light.pairs.length} derived pair(s) in light${draft.A1.dark ? `, ${draft.A1.dark.pairs.length} in dark` : ', dark not detected'}; system-level tokens only (page background and default surface). Declared pairs come first in the rubric and are not read here; a reviewer must check the pairs are the ones the system intends and that light and dark are not the same rule read twice`);
  if (draft.A2 === undefined) flags.push('repo checks missing: no public repository at the capture date');
  return flags;
}

mkdirSync(`${root}data/drafts`, { recursive: true });
for (const system of [...list.systems, list.reference]) {
  if (only && system.id !== only) continue;
  const capture = JSON.parse(readFileSync(`${root}data/capture/${system.id}.json`, 'utf8'));
  const file = `${root}data/drafts/${system.id}.json`;
  const draft = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { id: system.id };
  try {
    if (part === 'flags') draft.review = reviewFlags(draft);
    else Object.assign(draft, { tarball: draftTarball, styles: draftStyles, components: draftComponents, repo: draftRepo, docs: draftDocs, strings: draftStrings, contrast: draftContrast, tokensrc: draftTokenSource, cdocs: draftCDocs, cstable: draftCStable, brands: draftBrands }[part](capture, draft));
    writeFileSync(file, `${JSON.stringify(draft, null, 2)}\n`);
    console.log(`drafted ${part} ${system.id}`);
  } catch (error) {
    console.error(`FAILED ${system.id}: ${error.message.split('\n')[0]}`);
    process.exitCode = 1;
  }
}
