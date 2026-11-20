// A1: contrast of colour pairs read from `src/tokens/build/css/tokens.css` (light) and `tokens.dark.css` (dark) in @gitlab/ui, the main package.
// Plain CSS custom properties with `var()` references, parsed as text; each file is resolved on its own. The pair rule is documented in
// METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const TEXT = ['default', 'subtle', 'strong', 'link', 'warning', 'danger', 'success'].map((t) => `--gl-text-color-${t}`);
const BACKGROUNDS = [['--gl-background-color-default', 'page'], ['--gl-background-color-subtle', 'surface']];

/** `{ '--gl-text-color-link': { value: '#1f5cb8', line: 31 } }` for every `--gl-*` property of one file, `var()` chains resolved inside that file. */
export function readPajamasTokens(text) {
  const raw = {};
  text.split('\n').forEach((lineText, i) => {
    const m = lineText.match(/^\s*(--gl-[\w-]+):\s*([^;]+);/);
    if (m) raw[m[1]] = { value: m[2].trim(), line: i + 1 };
  });
  const resolve = (name, depth = 0) => {
    const value = raw[name]?.value;
    if (value === undefined || depth > 8) return undefined;
    const ref = value.match(/^var\((--[\w-]+)\)$/);
    return ref ? resolve(ref[1], depth + 1) : value;
  };
  const out = {};
  for (const name of Object.keys(raw)) {
    const value = resolve(name);
    if (value !== undefined) out[name] = { value, line: raw[name].line };
  }
  return out;
}

/** Pairs the names state: seven text tokens on the default (page) and subtle (surface) backgrounds (disabled and heading text, and the overlay, are not paired). */
export function declarePajamasPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measurePajamasThemes(files) {
  const read = (pattern) => {
    const file = files.find((f) => pattern.test(f.path));
    if (!file) return null;
    const tokens = readPajamasTokens(file.text);
    const values = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, t.value]));
    const sources = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, { file: file.path, line: t.line }]));
    return measureMode(values, declarePajamasPairs(Object.keys(values)), sources);
  };
  const light = read(/(?:^|\/)src\/tokens\/build\/css\/tokens\.css$/);
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read(/(?:^|\/)src\/tokens\/build\/css\/tokens\.dark\.css$/) };
}
