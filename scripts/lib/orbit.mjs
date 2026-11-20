// A1: contrast of colour pairs read from `dist/index.js` in @kiwicom/orbit-design-tokens: palette literals (`var ink = { dark: "#252A31", … }`)
// and the tokens that point at them (`textPrimaryForeground: foundation2.palette.ink.dark`). Compiled JavaScript read as text, never run.
// Orbit ships one light theme and no dark theme. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const TEXT = ['textPrimaryForeground', 'textSecondaryForeground', 'textInfoForeground', 'textSuccessForeground', 'textWarningForeground', 'textCriticalForeground', 'textLinkPrimaryForeground', 'textLinkSecondaryForeground'];
const BACKGROUNDS = [['paletteWhite', 'surface'], ['paletteCloudLight', 'page']];

/** `{ ink: { dark: '#252A31', … }, … }` from the `var <scale> = { … };` literals that hold only hex strings. */
export function readOrbitPalette(text) {
  const palette = {};
  for (const m of text.matchAll(/^var (\w+) = \{([^{}]*)\};?$/gm)) {
    const tones = {};
    for (const t of m[2].matchAll(/(\w+):\s*"(#[0-9a-fA-F]{3,8})"/g)) tones[t[1]] = t[2];
    if (Object.keys(tones).length > 0) palette[m[1]] = tones;
  }
  return palette;
}

/** Token name to colour for every token written as `name: foundation2.palette.<scale>.<tone>`; tokens built with helpers (transparent tints) are left out. */
export function resolveOrbitColors(text) {
  const palette = readOrbitPalette(text);
  const out = {};
  for (const m of text.matchAll(/^\s+(\w+):\s*foundation2\.palette\.(\w+)\.(\w+),?\s*$/gm)) {
    const value = palette[m[2]]?.[m[3]];
    if (value) out[m[1]] = value;
  }
  return out;
}

/** Pairs the names state: eight text tokens on `paletteWhite` (surface) and `paletteCloudLight` (page, our reading). */
export function declareOrbitPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureOrbitTheme(files) {
  const file = files.find((f) => /(?:^|\/)dist\/index\.js$/.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const values = resolveOrbitColors(file.text);
  const pairs = declareOrbitPairs(Object.keys(values));
  const light = pairs.length ? measureMode(values, pairs, Object.fromEntries(Object.keys(values).map((n) => [n, { file: file.path }]))) : null;
  return light ? { measurable: true, light, dark: null } : { measurable: false, light: null, dark: null };
}
