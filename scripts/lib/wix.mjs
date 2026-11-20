// A1: contrast of colour pairs read from `dist/statics/tokens-default.global.css` in @wix/design-system, the main package: the default (public) theme,
// one minified `:root, .wds-tokens{...}` rule of custom properties with `var()` references, parsed as text. The default theme has no dark version
// (the dark themes belong to Wix products: `bm-dark`, `odeditor-dark`), so only light is measured and dark stays null. The pair rule is documented in
// METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const THEME_FILE = /(?:^|\/)dist\/statics\/tokens-default\.global\.css$/;
const TEXT = ['--wds-color-text-standard-primary', '--wds-color-text-standard-secondary'];
const BACKGROUNDS = [['--wds-color-fill-surface-default', 'page'], ['--wds-color-fill-surface-standard', 'surface']];

/** `{ '--wds-color-text-standard-primary': { value: '#000624', line: 2 } }` from the first `:root, .wds-tokens` rule, `var()` chains resolved. */
export function readWixTokens(text) {
  const rule = text.match(/:root,\s*\.wds-tokens\s*\{([^{}]*)\}/);
  if (!rule) return {};
  const bodyStart = rule.index + rule[0].indexOf('{') + 1;
  const raw = {};
  for (const d of rule[1].matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    raw[d[1]] = { value: d[2].trim(), line: text.slice(0, bodyStart + d.index).split('\n').length };
  }
  const resolve = (name, depth = 0) => {
    const value = raw[name]?.value;
    if (value === undefined || depth > 12) return undefined;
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

/** Pairs the names state: standard primary and secondary text on the default (page) and standard (surface) fills (light, disabled, placeholder and status text are not paired). */
export function declareWixPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureWixTheme(files) {
  const file = files.find((f) => THEME_FILE.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const tokens = readWixTokens(file.text);
  const values = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, t.value]));
  const sources = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, { file: file.path, line: t.line }]));
  const light = measureMode(values, declareWixPairs(Object.keys(values)), sources);
  return light ? { measurable: true, light, dark: null } : { measurable: false, light: null, dark: null };
}
