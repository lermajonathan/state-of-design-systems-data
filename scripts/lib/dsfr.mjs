// A1: contrast of colour pairs read from `dist/core/core.css` (light, `:root`) and `dist/scheme/scheme.css` (dark, `:root[data-fr-theme=dark]`) in
// @gouvfr/dsfr. Plain CSS custom properties, parsed as text. The semantic names (`--text-default-grey`...) are aliases of colour tokens; the dark file
// redefines the colour tokens, so dark exists when a pair token resolves to another value in dark. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { parseDeclarations, resolveMode, measureMode, sourcesFor } from './tokens.mjs';

const BACKGROUNDS = [['--background-default-grey', 'page'], ['--background-alt-grey', 'surface']];
const TEXT = ['default-grey', 'title-grey', 'label-grey', 'mention-grey', 'action-high-blue-france', 'default-error', 'default-success', 'default-info', 'default-warning'].map((n) => `--text-${n}`);

/** Pairs the names state: text tones (not the disabled one) on the default and alt backgrounds. */
export function declareDsfrPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureDsfrThemes(files) {
  const wanted = files.filter((f) => /(?:^|\/)dist\/(?:core\/core|scheme\/scheme)\.css$/.test(f.path));
  if (!wanted.some((f) => f.path.endsWith('core/core.css'))) return { measurable: false, light: null, dark: null };
  const declarations = wanted.flatMap((f) => parseDeclarations(f.text, f.path));
  const light = resolveMode(declarations, 'light');
  const pairs = declareDsfrPairs(Object.keys(light));
  const lightRows = pairs.length ? measureMode(light, pairs, sourcesFor(declarations, 'light')) : null;
  if (!lightRows) return { measurable: false, light: null, dark: null };
  // The aliases are not redefined in dark: dark exists when the colour tokens they point at resolve to other values.
  const dark = resolveMode(declarations, 'dark');
  const changes = pairs.some((p) => dark[p.text] !== light[p.text] || dark[p.background] !== light[p.background]);
  return { measurable: true, light: lightRows, dark: changes ? measureMode(dark, pairs, sourcesFor(declarations, 'dark')) : null };
}
