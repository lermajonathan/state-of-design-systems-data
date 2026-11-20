// A1: contrast of colour pairs read from `styles/module.tokens.css` (light) and `styles/theme.dark.css` (dark, on `[cds-theme~=dark]`) in @cds/core,
// the Clarity package that carries the colour tokens (the main package, @clr/angular, ships no CSS). Plain CSS custom properties, parsed as text.
// The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { parseDeclarations, resolveMode, measureMode, sourcesFor } from './tokens.mjs';

const BACKGROUNDS = [['--cds-alias-object-container-background', 'surface'], ['--cds-alias-object-app-background', 'page']];
const TEXT = ['color-200', 'color-300', 'color-400', 'color-450', 'color-500', 'link-color'].map((n) => `--cds-alias-typography-${n}`);

/** Pairs the names state: body text tones (not colour 100, which is text on filled backgrounds) and links on the container and app backgrounds. */
export function declareClarityPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureClarityThemes(files) {
  const wanted = files.filter((f) => /(?:^|\/)styles\/(?:module\.tokens|theme\.dark)\.css$/.test(f.path));
  const declarations = wanted.flatMap((f) => parseDeclarations(f.text, f.path));
  const light = resolveMode(declarations, 'light');
  const pairs = declareClarityPairs(Object.keys(light));
  const lightRows = pairs.length ? measureMode(light, pairs, sourcesFor(declarations, 'light')) : null;
  if (!lightRows) return { measurable: false, light: null, dark: null };
  const redefined = new Set(declarations.filter((d) => d.mode === 'dark').map((d) => d.name));
  const darkRows = pairs.some((p) => redefined.has(p.text) || redefined.has(p.background))
    ? measureMode(resolveMode(declarations, 'dark'), pairs, sourcesFor(declarations, 'dark')) : null;
  return { measurable: true, light: lightRows, dark: darkRows };
}
