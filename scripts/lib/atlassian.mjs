// A1: contrast of colour pairs read from the resolved token files of @atlaskit/tokens (`dist/esm/artifacts/tokens-raw/<theme>.js`).
// Each file is a JSON array assigned to `var tokens`; it is parsed as data and never run.
// The pair rule is read from Atlassian's own token names and is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

/** Token array of a `tokens-raw` file as cleanName to colour. Values that are not strings (shadows) are left out. Anything unparsable gives {}. */
export function parseRawTokens(text) {
  const start = text.indexOf('var tokens =');
  const end = text.lastIndexOf(']');
  if (start === -1 || end < start) return {};
  let list;
  try {
    list = JSON.parse(text.slice(start + 'var tokens ='.length, end + 1));
  } catch {
    return {};
  }
  if (!Array.isArray(list)) return {};
  const out = {};
  for (const t of list) if (t && typeof t.cleanName === 'string' && typeof t.value === 'string') out[t.cleanName] = t.value;
  return out;
}

const TEXT = ['color.text', 'color.text.subtle', 'color.text.subtlest', 'color.text.danger', 'color.link'];
const SURFACES = [['elevation.surface', 'page'], ['elevation.surface.raised', 'layer']];

/** Pairs the names state: default, subtle, subtlest and danger text and the link colour on the page and raised surface; text.inverse on the bold brand fill. */
export function declareAtlassianPairs(names) {
  const all = new Set(names);
  const pair = (text, background, role) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' });
  const out = [];
  for (const text of TEXT.filter((n) => all.has(n))) {
    for (const [bg, role] of SURFACES) if (all.has(bg)) out.push(pair(text, bg, role));
  }
  if (all.has('color.text.inverse') && all.has('color.background.brand.bold')) out.push(pair('color.text.inverse', 'color.background.brand.bold', 'emphasis'));
  return out;
}

const fileOf = (files, theme) => files.find((f) => f.path.split('/').pop() === `${theme}.js`);

/** Light is `atlassian-light` and dark `atlassian-dark`; increased-contrast, legacy, future and brand-refresh themes are B3, not A1. */
export function measureAtlassianThemes(files, { light = 'atlassian-light', dark = 'atlassian-dark' } = {}) {
  const lightFile = fileOf(files, light);
  if (!lightFile) return { measurable: false, light: null, dark: null };
  const read = (f) => {
    const values = parseRawTokens(f.text);
    return { values, sources: Object.fromEntries(Object.keys(values).map((n) => [n, { file: f.path }])) };
  };
  const l = read(lightFile);
  const pairs = declareAtlassianPairs(Object.keys(l.values));
  const lightRows = pairs.length > 0 ? measureMode(l.values, pairs, l.sources) : null;
  if (!lightRows) return { measurable: false, light: null, dark: null };
  const darkFile = fileOf(files, dark);
  const d = darkFile ? read(darkFile) : null;
  return { measurable: true, light: lightRows, dark: d ? measureMode(d.values, pairs, d.sources) : null };
}
