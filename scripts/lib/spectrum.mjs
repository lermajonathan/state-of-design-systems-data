// A1: contrast of colour pairs read from `dist/json/variables.json` in @adobe/spectrum-tokens, the package Spectrum 2 imports its colours from.
// The file is JSON and is parsed as data. The pair rule is read from Spectrum's own token names and is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

/** A token's colour in one colour theme (`light` or `dark`): a leaf has `value`; otherwise follow `sets[theme]` down, as often as the file nests it. */
export function resolveSpectrumToken(token, theme) {
  let node = token;
  for (let depth = 0; node && typeof node === 'object' && depth < 6; depth += 1) {
    if (typeof node.value === 'string') return /^(?:rgba?\(|#)/.test(node.value) ? node.value : undefined;
    node = node.sets?.[theme];
  }
  return undefined;
}

const TEXT = ['heading-color', 'body-color', 'neutral-subdued-content-color-default', 'accent-content-color-default', 'negative-content-color-default'];
const SURFACES = [['background-base-color', 'page'], ['background-layer-1-color', 'layer']];

/** Pairs the names state: heading, body, subdued, accent and negative content on the base background and the first layer. */
export function declareSpectrumPairs(names) {
  const all = new Set(names);
  const out = [];
  for (const text of TEXT.filter((n) => all.has(n))) {
    for (const [background, role] of SURFACES) {
      if (all.has(background)) out.push({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' });
    }
  }
  return out;
}

/** Light and dark colour themes of the one file; the wireframe theme is not a product theme and is left out. */
export function measureSpectrumThemes(files) {
  const file = files.find((f) => f.path.endsWith('dist/json/variables.json'));
  if (!file) return { measurable: false, light: null, dark: null };
  let variables;
  try {
    variables = JSON.parse(file.text);
  } catch {
    return { measurable: false, light: null, dark: null };
  }
  const pairs = declareSpectrumPairs(Object.keys(variables));
  const read = (theme) => {
    const values = {};
    for (const name of new Set(pairs.flatMap((p) => [p.text, p.background]))) {
      const value = resolveSpectrumToken(variables[name], theme);
      if (value) values[name] = value;
    }
    return measureMode(values, pairs, Object.fromEntries(Object.keys(values).map((n) => [n, { file: file.path }])));
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
