// A1: contrast of colour pairs read from `css/theme.css` in @salt-ds/theme, the default Salt theme (`theme-next.css` is not read). Plain CSS custom
// properties parsed as text: primitives are `r, g, b` triples used as `rgb(var(--salt-color-*-rgb))`, palette tokens are set per mode under
// `.salt-theme[data-mode=light|dark]`, and the system tokens under `.salt-theme` point at them with `var()`. The pair rule is documented in
// METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const TEXT = ['--salt-content-primary-foreground', '--salt-content-secondary-foreground'];
const BACKGROUNDS = [['--salt-container-primary-background', 'page'], ['--salt-container-secondary-background', 'surface']];
const THEME_FILE = /(?:^|\/)css\/theme\.css$/;

/** Raw declarations per scope (`base` for `.salt-theme`, or the mode) with the 1-based line of each declaration; later ones win. */
function readDeclarations(text) {
  const raw = { base: {}, light: {}, dark: {} };
  for (const block of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = block[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
    const scope = selector === '.salt-theme' ? 'base' : selector === '.salt-theme[data-mode=light]' ? 'light' : selector === '.salt-theme[data-mode=dark]' ? 'dark' : null;
    if (!scope) continue;
    const bodyStart = block.index + block[0].indexOf('{') + 1;
    for (const d of block[2].matchAll(/(--salt-[\w-]+):\s*([^;]+);/g)) {
      const line = text.slice(0, bodyStart + d.index).split('\n').length;
      raw[scope][d[1]] = { value: d[2].trim().replace(/\s+/g, ' '), line };
    }
  }
  return raw;
}

/** `{ '--salt-content-primary-foreground': { value: 'rgb(22, 22, 22)', line: 1896 } }` for one mode: mode block over the base block, `var()` chains and `rgb(var(--x-rgb))` resolved. */
export function readSaltTokens(text, mode) {
  const raw = readDeclarations(text);
  const get = (name) => raw[mode][name] ?? raw.base[name];
  const resolve = (name, depth = 0) => {
    const value = get(name)?.value;
    if (value === undefined || depth > 12) return undefined;
    const ref = value.match(/^var\((--[\w-]+)\)$/);
    if (ref) return resolve(ref[1], depth + 1);
    const triple = value.match(/^rgb\(var\((--[\w-]+)\)\)$/);
    if (triple) {
      const rgb = resolve(triple[1], depth + 1);
      return rgb === undefined ? undefined : `rgb(${rgb})`;
    }
    return value;
  };
  const out = {};
  for (const name of new Set([...Object.keys(raw.base), ...Object.keys(raw[mode])])) {
    const value = resolve(name);
    if (value !== undefined) out[name] = { value, line: get(name).line };
  }
  return out;
}

/** Pairs the names state: content primary and secondary foreground on the container primary (page) and secondary (surface) backgrounds (disabled and status text are not paired). */
export function declareSaltPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureSaltTheme(files) {
  const file = files.find((f) => THEME_FILE.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const read = (mode) => {
    const tokens = readSaltTokens(file.text, mode);
    const values = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, t.value]));
    const sources = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, { file: file.path, line: t.line }]));
    return measureMode(values, declareSaltPairs(Object.keys(values)), sources);
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
