// A1: contrast of colour pairs read from `index-visual-refresh.json` in @cloudscape-design/design-tokens: each token has `$value: { light, dark }`.
// The file is JSON and is parsed as data. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const BACKGROUND = 'color-background-layout-main';
const TEXT = ['body-default', 'body-secondary', 'heading-default', 'heading-secondary', 'link-default', 'status-error', 'status-success', 'status-warning', 'status-info', 'status-inactive']
  .map((n) => `color-text-${n}`);

/** Pairs the names state: body, heading, link and status text on the main layout background (the surface tokens have the same value). */
export function declareCloudscapePairs(names) {
  const all = new Set(names);
  if (!all.has(BACKGROUND)) return [];
  return TEXT.filter((n) => all.has(n)).map((text) => ({ text, background: BACKGROUND, background_role: 'page', kind: 'text', pair_rule: 'declared', declared_via: 'name' }));
}

export function measureCloudscapeThemes(files) {
  const file = files.find((f) => /(?:^|\/)index-visual-refresh\.json$/.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  let tokens;
  try {
    tokens = JSON.parse(file.text).tokens;
  } catch {
    return { measurable: false, light: null, dark: null };
  }
  if (!tokens || typeof tokens !== 'object') return { measurable: false, light: null, dark: null };
  const pairs = declareCloudscapePairs(Object.keys(tokens));
  const read = (mode) => {
    const values = {};
    for (const name of new Set(pairs.flatMap((p) => [p.text, p.background]))) {
      const value = tokens[name]?.$value?.[mode];
      if (typeof value === 'string' && /^#[0-9a-f]{3,8}$/i.test(value)) values[name] = value;
    }
    return pairs.length ? measureMode(values, pairs, Object.fromEntries(Object.keys(values).map((n) => [n, { file: file.path }]))) : null;
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
