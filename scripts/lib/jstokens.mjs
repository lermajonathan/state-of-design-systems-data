// A1: contrast of colour pairs read from theme files that export plain constants (Carbon: `export const textPrimary = '#161616'`).
// The pair rule is read from Carbon's own token names and is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

/** `export const name = 'value'` lines as name to value. Comments, imports and non-string exports are ignored. */
export function parseExportedColors(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^export const (\w+)\s*=\s*(['"])(.*?)\2\s*;?\s*$/);
    if (m) out[m[1]] = m[3];
  }
  return out;
}

const PAGE_TEXT = /^text(?:Primary|Secondary|Helper|Error)$/;
const PAGE_BACKGROUNDS = ['background', 'layer01'];
const EMPHASIS_FILLS = ['backgroundBrand'];

/** Pairs the names themselves state: text on the page and first layer, textOnColor on emphasis fills, textInverse on the inverse background. */
export function declareCamelPairs(names) {
  const all = new Set(names);
  const pair = (text, background, role) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' });
  const out = [];
  for (const text of names.filter((n) => PAGE_TEXT.test(n))) {
    for (const bg of PAGE_BACKGROUNDS) if (all.has(bg)) out.push(pair(text, bg, bg === 'background' ? 'page' : 'layer'));
  }
  if (all.has('textOnColor')) for (const bg of EMPHASIS_FILLS) if (all.has(bg)) out.push(pair('textOnColor', bg, 'emphasis'));
  if (all.has('textInverse') && all.has('backgroundInverse')) out.push(pair('textInverse', 'backgroundInverse', 'inverse'));
  return out;
}

const fileOf = (files, theme) => files.find((f) => f.path.split('/').pop() === `${theme}.js`);

/** Light and dark come from the named default theme files only; the other themes are B3, not A1. */
export function measureThemeObjects(files, { light, dark }) {
  const lightFile = fileOf(files, light);
  if (!lightFile) return { measurable: false, light: null, dark: null };
  const read = (f) => {
    const values = parseExportedColors(f.text);
    return { values, sources: Object.fromEntries(Object.keys(values).map((n) => [n, { file: f.path }])) };
  };
  const l = read(lightFile);
  const pairs = declareCamelPairs(Object.keys(l.values));
  const lightRows = pairs.length > 0 ? measureMode(l.values, pairs, l.sources) : null;
  if (!lightRows) return { measurable: false, light: null, dark: null };
  const darkFile = fileOf(files, dark);
  const d = darkFile ? read(darkFile) : null;
  return { measurable: true, light: lightRows, dark: d ? measureMode(d.values, pairs, d.sources) : null };
}

/** Systems whose tokens ship as exported JavaScript constants, with the package, the files and the default light and dark themes (DECISIONES.md). */
export const THEME_OBJECTS = {
  carbon: { package: '@carbon/themes', files: /^js\/generated\/themes\/(?:white|g10|g90|g100)\.js$/, light: 'white', dark: 'g100' },
};
