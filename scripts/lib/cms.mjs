// A1: contrast of colour pairs read from `dist/css/core-theme.css` in @cmsgov/design-system. Plain CSS custom properties on `:root`, parsed as text.
// CMS ships one light theme and no dark theme. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { parseDeclarations, resolveMode, measureMode, sourcesFor } from './tokens.mjs';

const BACKGROUND = '--color-background';
const TEXT = ['--color-base', '--color-muted', '--link__color'];

/** Pairs the names state: base, muted and link text on the page background (the inverse family sits on `--color-background-inverse` and is not paired). */
export function declareCmsPairs(names) {
  const all = new Set(names);
  if (!all.has(BACKGROUND)) return [];
  return TEXT.filter((n) => all.has(n)).map((text) => ({ text, background: BACKGROUND, background_role: 'page', kind: 'text', pair_rule: 'declared', declared_via: 'name' }));
}

export function measureCmsTheme(files) {
  const file = files.find((f) => /(?:^|\/)dist\/css\/core-theme\.css$/.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const declarations = parseDeclarations(file.text, file.path);
  const light = resolveMode(declarations, 'light');
  const pairs = declareCmsPairs(Object.keys(light));
  const rows = pairs.length ? measureMode(light, pairs, sourcesFor(declarations, 'light')) : null;
  return rows ? { measurable: true, light: rows, dark: null } : { measurable: false, light: null, dark: null };
}
