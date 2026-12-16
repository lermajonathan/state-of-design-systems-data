// A1: contrast of colour pairs read from @mui/material: `styles/createPalette.js` (default text, background and the six default intents)
// and `colors/*.js` (the scales those defaults point at). Both are compiled JavaScript read as text, never run. The pair rule is documented
// in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const INTENTS = ['primary', 'secondary', 'error', 'info', 'success', 'warning'];
const TEXT = ['text.primary', 'text.secondary', ...INTENTS.map((i) => `${i}.main`)];
const SURFACES = [['background.default', 'page'], ['background.paper', 'surface']];
const endsWith = (path, tail) => path === tail || path.endsWith(`/${tail}`);

/** `{ blue: { 50: '#e3f2fd', … }, common: { white: '#fff', … } }` from `colors/<name>.js`. Comment lines (preview links) are skipped. */
export function readMuiScales(files) {
  const scales = {};
  for (const f of files) {
    const name = f.path.match(/(?:^|\/)colors\/([A-Za-z]+)\.js$/)?.[1];
    if (!name) continue;
    scales[name] = {};
    for (const m of f.text.matchAll(/^\s+(\w+):\s*'(#[0-9a-fA-F]{3,8})'\s*,?\s*$/gm)) scales[name][m[1]] = m[2];
  }
  return scales;
}

/** Text of one top-level `function name(` up to the next top-level function or the end of the file. */
function functionBody(text, name) {
  const start = text.indexOf(`function ${name}(`);
  if (start < 0) return undefined;
  const next = text.indexOf('\nfunction ', start + 1);
  return text.slice(start, next < 0 ? text.length : next);
}

/** Resolves `'rgba(…)'`, `'#121212'` or `_common.default.white` / `_blue.default[700]` to a colour string. */
function resolveValue(raw, imports, scales) {
  const quoted = raw.match(/^'([^']+)'$/);
  if (quoted) return quoted[1];
  const ref = raw.match(/^(_\w+)\.default(?:\.(\w+)|\[(\w+)\])$/);
  if (!ref) return undefined;
  const scale = imports[ref[1]];
  return scales[scale]?.[ref[2] ?? ref[3]];
}

/** Colours of one mode keyed by `text.primary`, `background.default`, `primary.main`… Missing pieces are left out. */
export function resolveMuiColors(files, mode) {
  const palette = files.find((f) => endsWith(f.path, 'styles/createPalette.js'));
  if (!palette) return {};
  const scales = readMuiScales(files);
  const imports = {};
  for (const m of palette.text.matchAll(/var (_\w+) = _interopRequireDefault\(require\("\.\.\/colors\/(\w+)"\)\)/g)) imports[m[1]] = m[2];
  const out = {};
  const body = functionBody(palette.text, mode === 'dark' ? 'getDark' : 'getLight');
  if (body) {
    for (const [group, key] of [['text', 'primary'], ['text', 'secondary'], ['background', 'default'], ['background', 'paper']]) {
      const block = body.match(new RegExp(`${group}: \\{([^}]*)\\}`))?.[1];
      const raw = block?.match(new RegExp(`\\b${key}:\\s*(.+?),?\\s*$`, 'm'))?.[1]?.trim();
      const value = raw && resolveValue(raw, imports, scales);
      if (value) out[`${group}.${key}`] = value;
    }
  }
  for (const intent of INTENTS) {
    const fn = functionBody(palette.text, `getDefault${intent[0].toUpperCase()}${intent.slice(1)}`);
    if (!fn) continue;
    // The first `return` (inside `if (mode === 'dark')`) is dark; the last one is light.
    const returns = [...fn.matchAll(/return \{[^}]*?\bmain:\s*([^,\n}]+)/g)].map((m) => m[1].trim());
    const raw = mode === 'dark' ? returns[0] : returns[returns.length - 1];
    const value = raw && resolveValue(raw, imports, scales);
    if (value) out[`${intent}.main`] = value;
  }
  return out;
}

/** Pairs the names state: text and the six default mains on the page and the surface (not disabled text, icons or dividers). */
export function declareMuiPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => SURFACES.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureMuiThemes(files) {
  const palette = files.find((f) => endsWith(f.path, 'styles/createPalette.js'));
  if (!palette) return { measurable: false, light: null, dark: null };
  const read = (mode) => {
    const values = resolveMuiColors(files, mode);
    return measureMode(values, declareMuiPairs(Object.keys(values)), Object.fromEntries(Object.keys(values).map((n) => [n, { file: palette.path }])));
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
