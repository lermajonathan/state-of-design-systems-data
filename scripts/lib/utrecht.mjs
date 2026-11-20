// A1: contrast of colour pairs read from the CSS of @utrecht/design-tokens (NL Design System, Utrecht): `dist/index.css` for light and
// `dist/dark/index.css` for dark. The values are plain CSS custom properties and are parsed as text. The pair rule is read from Utrecht's own
// token names and is documented in METHODOLOGY (Limits). Nothing here scores.
import { parseDeclarations, resolveMode, measureMode, sourcesFor } from './tokens.mjs';

const BACKGROUND = '--utrecht-document-background-color';
// Document and link text only. Component tokens (heading-2, blockquote, link-social, buttons...) sit on their own backgrounds, not on the page.
const TEXT = ['--utrecht-document-color', '--utrecht-link-color', '--utrecht-link-hover-color', '--utrecht-link-focus-color', '--utrecht-link-active-color', '--utrecht-link-visited-color'];

/** Pairs the names state: document and link text on the document background. */
export function declareUtrechtPairs(names) {
  const all = new Set(names);
  if (!all.has(BACKGROUND)) return [];
  return TEXT.filter((n) => all.has(n)).map((text) => ({ text, background: BACKGROUND, background_role: 'page', kind: 'text', pair_rule: 'declared', declared_via: 'name' }));
}

/** Light from `dist/index.css`, dark from `dist/dark/index.css` (dark overrides light, as resolveMode does); dark only if a pair token is redefined. */
export function measureUtrechtThemes(files) {
  const wanted = files.filter((f) => /dist\/(?:dark\/)?index\.css$/.test(f.path));
  const declarations = wanted.flatMap((f) => parseDeclarations(f.text, f.path));
  const light = resolveMode(declarations, 'light');
  const pairs = declareUtrechtPairs(Object.keys(light));
  if (pairs.length === 0) return { measurable: false, light: null, dark: null };
  const lightRows = measureMode(light, pairs, sourcesFor(declarations, 'light'));
  if (!lightRows) return { measurable: false, light: null, dark: null };
  const redefined = new Set(declarations.filter((d) => d.mode === 'dark').map((d) => d.name));
  const darkRows = pairs.some((p) => redefined.has(p.text) || redefined.has(p.background))
    ? measureMode(resolveMode(declarations, 'dark'), pairs, sourcesFor(declarations, 'dark')) : null;
  return { measurable: true, light: lightRows, dark: darkRows };
}
