// A1: contrast of colour pairs read from `lib/css/blueprint-design-tokens.css` in @blueprintjs/core. Plain CSS custom properties, parsed as text.
// Light is `:root`; dark is `[data-bp-color-scheme=dark], .bp6-dark`. The `@supports (color: oklch(from ...))` blocks recompute some colours with
// relative colour syntax, which this reader does not evaluate: those declarations are not plain colours and are left out, so the plain value stands.
// The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { parseDeclarations, resolveMode, measureMode, sourcesFor } from './tokens.mjs';

const BACKGROUND = '--bp-surface-background-color-default-rest';
const TEXT = ['default-rest', 'muted', 'primary-rest', 'success-rest', 'warning-rest', 'danger-rest'].map((n) => `--bp-typography-color-${n}`);

/** Pairs the names state: text tones at rest on the default surface. */
export function declareBlueprintPairs(names) {
  const all = new Set(names);
  if (!all.has(BACKGROUND)) return [];
  return TEXT.filter((n) => all.has(n)).map((text) => ({ text, background: BACKGROUND, background_role: 'surface', kind: 'text', pair_rule: 'declared', declared_via: 'name' }));
}

export function measureBlueprintThemes(files) {
  const file = files.find((f) => /(?:^|\/)lib\/css\/blueprint-design-tokens\.css$/.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const declarations = parseDeclarations(file.text, file.path);
  const light = resolveMode(declarations, 'light');
  const pairs = declareBlueprintPairs(Object.keys(light));
  const lightRows = pairs.length ? measureMode(light, pairs, sourcesFor(declarations, 'light')) : null;
  if (!lightRows) return { measurable: false, light: null, dark: null };
  const redefined = new Set(declarations.filter((d) => d.mode === 'dark').map((d) => d.name));
  const darkRows = pairs.some((p) => redefined.has(p.text) || redefined.has(p.background))
    ? measureMode(resolveMode(declarations, 'dark'), pairs, sourcesFor(declarations, 'dark')) : null;
  return { measurable: true, light: lightRows, dark: darkRows };
}
