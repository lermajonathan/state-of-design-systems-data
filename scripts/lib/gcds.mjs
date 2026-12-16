// A1: contrast of colour pairs read from `build/web/css/global/color.css` in @gcds-core/tokens. Plain CSS custom properties on `:root`, parsed as text.
// GC Design System ships one light theme and no dark theme. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { parseDeclarations, resolveMode, measureMode, sourcesFor } from './tokens.mjs';

const BACKGROUNDS = [['--gcds-bg-white', 'page'], ['--gcds-bg-light', 'surface']];
const TEXT = ['--gcds-text-primary', '--gcds-text-secondary', '--gcds-danger-text', '--gcds-link-default', '--gcds-link-hover', '--gcds-link-visited'];

/** Pairs the names state: text, danger and link states on the white and light backgrounds (light text, disabled and the dark and primary backgrounds are not paired). */
export function declareGcdsPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureGcdsTheme(files) {
  const file = files.find((f) => /(?:^|\/)build\/web\/css\/global\/color\.css$/.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const declarations = parseDeclarations(file.text, file.path);
  const light = resolveMode(declarations, 'light');
  const pairs = declareGcdsPairs(Object.keys(light));
  return pairs.length ? { measurable: true, light: measureMode(light, pairs, sourcesFor(declarations, 'light')), dark: null } : { measurable: false, light: null, dark: null };
}
