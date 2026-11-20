// A1: contrast of colour pairs read from `dist/themes/default/variables.css` in @heroui/styles, the package that @heroui/react declares as an exact
// dependency (the main package carries no colour values). Plain CSS custom properties in oklch, parsed as text; light is `:root`/`.light`, dark is `.dark`.
// color-mix() tokens are not evaluated. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { parseDeclarations, resolveMode, measureMode, sourcesFor } from './tokens.mjs';

const BACKGROUNDS = [['--background', 'page'], ['--surface', 'surface']];
const TEXT = ['--foreground', '--muted'];

/** Pairs the names state: foreground and muted text on the page background and the surface (the status fills and their foregrounds are not paired). */
export function declareHerouiPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureHerouiThemes(files) {
  const file = files.find((f) => /(?:^|\/)dist\/themes\/default\/variables\.css$/.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const declarations = parseDeclarations(file.text, file.path);
  const read = (mode) => {
    const values = resolveMode(declarations, mode);
    const pairs = declareHerouiPairs(Object.keys(values));
    return pairs.length ? measureMode(values, pairs, sourcesFor(declarations, mode)) : null;
  };
  const light = read('light');
  return light ? { measurable: true, light, dark: read('dark') } : { measurable: false, light: null, dark: null };
}
