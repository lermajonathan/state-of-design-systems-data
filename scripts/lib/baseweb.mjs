// A1: contrast of colour pairs read from the default light and dark themes of `baseui` (Base Web). Their colours are compiled CommonJS: primitive
// literals (`tokens/color-primitive-tokens.js`), a foundation file per theme that points at them, and a semantic file per theme that points at the
// foundation or the primitives. The files are read as text and never run. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

/** Every `name: '#RRGGBB'` literal of a file. */
export function readBaseWebPalette(text) {
  return Object.fromEntries([...text.matchAll(/^\s*(\w+):\s*'(#[0-9A-Fa-f]{6})'/gm)].map((m) => [m[1], m[2]]));
}

/** Semantic entries that are a plain reference to the foundation (`foundation.x`) or to a primitive; computed values (hexToRgb...) are left out. */
export function resolveBaseWebTheme({ palette, foundation, semantic }) {
  const base = { ...Object.fromEntries([...foundation.matchAll(/^\s*(\w+):\s*_tokens\.primitive(?:Light|Dark)Colors\.(\w+)/gm)].map((m) => [m[1], palette[m[2]]])), ...readBaseWebPalette(foundation) };
  const values = {};
  const lines = {};
  semantic.split('\n').forEach((line, i) => {
    const m = line.match(/^\s*(\w+):\s*(?:foundation\.(\w+)|_colorPrimitiveTokens\.(?:default|primitive(?:Light|Dark)Colors)\.(\w+))\s*,?\s*(?:\/\/.*)?$/);
    if (!m) return;
    const value = m[2] ? base[m[2]] : palette[m[3]];
    if (value) {
      values[m[1]] = value;
      lines[m[1]] = i + 1;
    }
  });
  return { values, lines };
}

const TEXT = ['contentPrimary', 'contentSecondary', 'contentTertiary'];
const SURFACES = [['backgroundPrimary', 'page'], ['backgroundSecondary', 'surface']];

/** Pairs the names state: content primary, secondary and tertiary on background primary (page) and secondary (default surface). */
export function declareBaseWebPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => SURFACES.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureBaseWebThemes(files) {
  const find = (suffix) => files.find((f) => f.path.endsWith(suffix));
  const primitives = find('tokens/color-primitive-tokens.js');
  if (!primitives) return { measurable: false, light: null, dark: null };
  const palette = readBaseWebPalette(primitives.text);
  const read = (mode) => {
    const foundation = find(`themes/${mode}-theme/color-foundation-tokens.js`);
    const semantic = find(`themes/${mode}-theme/color-semantic-tokens.js`);
    if (!foundation || !semantic) return null;
    const { values, lines } = resolveBaseWebTheme({ palette, foundation: foundation.text, semantic: semantic.text });
    const sources = Object.fromEntries(Object.keys(values).map((n) => [n, { file: semantic.path, line: lines[n] }]));
    return measureMode(values, declareBaseWebPairs(Object.keys(values)), sources);
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
