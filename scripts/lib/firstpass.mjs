// Turns reviewed drafts into observation records, and says which files of a
// repository count as shipped source (data/observations/CRITERIA.md).

const NOT_SHIPPED_FOLDER = /(^|\/)(node_modules|test|tests|__tests__|__mocks__|__snapshots__|fixtures?|stories|\.storybook|demos?|examples?|docs?|website|apps|sandbox|scripts)\//i;
const NOT_SHIPPED_FILE = /\.(test|spec|stories|story)\.[a-z]+$/i;
const SOURCE_FILE = /\.(css|scss|sass|less|[cm]?[jt]sx?|vue|svelte|njk|html)$/i;

export function isShippedSource(path) {
  return SOURCE_FILE.test(path) && !NOT_SHIPPED_FOLDER.test(path) && !NOT_SHIPPED_FILE.test(path);
}

const pairOf = (p) => ({ fg: p.text, bg: p.background, kind: p.kind, ratio: p.ratio, apca: p.apca });

export function a1Observation(draft, capture) {
  if (!draft.measurable) throw new Error('A1: the draft is not measurable');
  const light = draft.light?.pairs ?? [];
  const dark = draft.dark?.pairs ?? [];
  const all = [...light, ...dark];
  const files = [...new Set(all.map((p) => p.text_source?.file).filter(Boolean))];
  return {
    status: 'measured',
    pair_rule: all.some((p) => p.pair_rule === 'declared') ? 'declared' : 'derived',
    light: light.map(pairOf),
    dark: dark.length > 0 ? dark.map(pairOf) : null,
    evidence: [{ url: capture.sources.tarball, note: files.join(', ') }],
  };
}

export function a3Observation(site, calls) {
  const components = {};
  for (const [name, read] of Object.entries(site.components)) {
    if (read.shipped === false || calls[name] === 'not_shipped') {
      components[name] = { shipped: false };
      continue;
    }
    const guidance = calls[name] ?? read.guidance;
    if (typeof guidance !== 'boolean') throw new Error(`A3: ${name} is undecided and has no reviewer call`);
    components[name] = { shipped: true, guidance, url: new URL(read.page, site.base).href };
  }
  return { status: 'measured', components, evidence: [{ url: site.base, note: 'component pages of the documentation site' }] };
}
