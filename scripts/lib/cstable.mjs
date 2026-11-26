// C, "stable": lifecycle signals the pinned npm package gives for each covered
// component. Three signals, in order: a lifecycle word in the component's path,
// an export only under a lifecycle prefix (unstable_Name), and a @deprecated tag
// on the component's own declaration. Nothing found is null, not "stable": the
// documentation site can still label it (C_stable_site).

const WORDS = 'deprecated|legacy|unstable|experimental|labs?|alpha|beta|preview';
const PATH_WORD = new RegExp(`(?:^|[/_.-])(${WORDS})(?:[/_.-]|$)`, 'i');
const PREFIXES = ['unstable', 'experimental', 'preview', 'beta', 'alpha'];
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = (w) => (/^labs?$/i.test(w) ? 'labs' : w.toLowerCase());

function fromPath(found) {
  const hit = found.path.match(PATH_WORD);
  return hit ? { lifecycle: word(hit[1]), evidence: `path: ${found.path}` } : null;
}

const isEntry = (path) => /(^|\/)index\.(d\.ts|d\.mts|js|mjs|cjs)$/.test(path);

function fromExports(name, all) {
  const files = all.filter((f) => isEntry(f.path));
  const plain = new RegExp(`(?:export\\s*\\{[^}]*\\b|export\\s+(?:declare\\s+)?(?:const|function|class|let|var)\\s+)${escape(name)}\\b(?!_|\\s+as\\s)`);
  if (files.some((f) => plain.test(f.text))) return null;
  for (const prefix of PREFIXES) {
    const id = `${prefix}_${name}`;
    const re = new RegExp(`(?<![\\w./'"-])${escape(id)}\\b(?![./'"-])`);
    const file = files.find((f) => re.test(f.text));
    if (file) return { lifecycle: prefix, evidence: `export: ${id} in ${file.path}` };
  }
  return null;
}

function fromDeprecated(name, found, files) {
  const re = new RegExp(`@deprecated(?:(?!\\*/)[\\s\\S])*\\*/\\s*export\\s+(?:default\\s+)?(?:declare\\s+)?(?:const|function|class|let|var)\\s+${escape(name)}\\b`);
  const file = files.find((f) => f.path.startsWith(found.path) && re.test(f.text));
  return file ? { lifecycle: 'deprecated', evidence: `@deprecated in ${file.path}` } : null;
}

export function detectPackageLifecycle({ mapping, files }) {
  const out = {};
  for (const [pattern, found] of Object.entries(mapping)) {
    if (!found) continue;
    const name = found.component;
    const hit = fromPath(found) ?? fromExports(name, files) ?? fromDeprecated(name, found, files);
    out[pattern] = { component: name, lifecycle: hit?.lifecycle ?? null, evidence: hit?.evidence ?? null };
  }
  return out;
}
