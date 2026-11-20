// Facts that can be read from npm registry metadata and a package.json.

const STABLE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export const isStableSemver = (version) => STABLE.test(version);

/** Stable versions published from `start` to `end` (YYYY-MM-DD, both included, UTC). */
export function stableReleasesInWindow(time, start, end) {
  const from = Date.parse(`${start}T00:00:00.000Z`);
  const to = Date.parse(`${end}T23:59:59.999Z`);
  return Object.entries(time)
    .filter(([version]) => isStableSemver(version))
    .filter(([, date]) => Date.parse(date) >= from && Date.parse(date) <= to)
    .sort((a, b) => Date.parse(a[1]) - Date.parse(b[1]))
    .map(([version]) => version);
}

// OSI-approved licences seen in this audit, plus public-domain dedications.
const OPEN = new Set([
  'MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'MPL-2.0',
  'EUPL-1.2', 'LGPL-3.0', 'GPL-3.0', 'Unlicense', 'CC0-1.0',
]);

/** 'open', 'custom', 'none', or 'review' when the field only points at a file. */
export function classifyLicence(field) {
  if (!field || field === 'UNLICENSED') return 'none';
  if (/^SEE LICEN[CS]E IN/i.test(field)) return 'review';
  const ids = field.replace(/[()]/g, '').split(/\s+(?:OR|AND)\s+/);
  return ids.every((id) => OPEN.has(id)) ? 'open' : 'custom';
}

function exportsMention(node, test) {
  if (typeof node === 'string') return test(null, node);
  if (!node || typeof node !== 'object') return false;
  return Object.entries(node).some(([key, value]) => test(key, value) || exportsMention(value, test));
}

/** Whether a package ships ES modules and bundles its TypeScript types. */
export function packageFormat(pkg) {
  const esmExport = exportsMention(pkg.exports, (key, value) =>
    key === 'import' || (typeof value === 'string' && value.endsWith('.mjs')));
  const typesExport = exportsMention(pkg.exports, (key) => key === 'types');
  return {
    esm: pkg.type === 'module' || Boolean(pkg.module) || esmExport,
    types: Boolean(pkg.types || pkg.typings) || typesExport,
  };
}

const ANY_SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/;

const versionTimes = (time) => Object.entries(time).filter(([key]) => key !== 'created' && key !== 'modified');

function newestStable(time) {
  const stable = versionTimes(time).filter(([version]) => isStableSemver(version));
  return stable.sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))[0];
}

const hasJavaScriptEntry = (manifest) =>
  Boolean(manifest.main || manifest.module || manifest.exports || manifest.browser || manifest.type === 'module');

/** The registry facts the rubric needs, for the newest stable version. */
export function summariseRegistry(doc, { start, end }) {
  const [version, published] = newestStable(doc.time);
  const manifest = doc.versions[version];
  const format = packageFormat(manifest);
  return {
    version,
    version_published: published,
    licence_field: manifest.license ?? null,
    licence_class: classifyLicence(manifest.license),
    stable_releases_in_window: stableReleasesInWindow(doc.time, start, end).length,
    valid_semver: versionTimes(doc.time).every(([v]) => ANY_SEMVER.test(v)),
    esm: format.esm,
    types: format.types ? 'bundled' : 'none',
    has_javascript: hasJavaScriptEntry(manifest),
    unpacked_bytes: manifest.dist?.unpackedSize ?? null,
    file_count: manifest.dist?.fileCount ?? null,
    tarball: manifest.dist?.tarball ?? null,
  };
}

const SCRIPT_FILE = /\.(js|mjs|cjs)$/;
const DECLARATION_FILE = /\.d\.(ts|mts|cts)$/;
const ESM_SYNTAX = /^\s*(import\s|export\s)/m;
const ESM_BUILD = /^(esm?|es|module)\/.+\.m?js$|\.mjs$|\.esm?\.js$/;

/** Corrects the manifest-only reading with what the tarball actually contains. */
export function refineWithFiles(facts, { files, entrySource }) {
  const hasJavaScript = facts.has_javascript || files.some((f) => SCRIPT_FILE.test(f));
  const bundledTypes = files.some((f) => DECLARATION_FILE.test(f));
  const esm = facts.esm || ESM_SYNTAX.test(entrySource) || files.some((f) => ESM_BUILD.test(f));
  return {
    ...facts,
    has_javascript: hasJavaScript,
    types: bundledTypes ? 'bundled' : facts.types,
    esm: hasJavaScript && esm,
  };
}

/** The newest stable version published on or before the end of `day` (YYYY-MM-DD, UTC), or null. */
export function stableVersionOnOrBefore(time, day) {
  const to = Date.parse(`${day}T23:59:59.999Z`);
  const hit = versionTimes(time)
    .filter(([version]) => isStableSemver(version))
    .filter(([, date]) => Date.parse(date) <= to)
    .sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))[0];
  return hit ? { version: hit[0], published: hit[1] } : null;
}

/** Companion packages that carry design tokens: named tokens, design-tokens, primitives, theme or css. */
export const isTokenPackage = (name) => !name.includes('*') && /(?:^|[/-])(?:design-)?tokens$|primitives$|[/-]themes?$|[/-]css$/.test(name);
