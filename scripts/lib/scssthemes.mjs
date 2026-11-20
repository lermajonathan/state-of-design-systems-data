// A1: contrast of colour pairs read from SCSS settings, as text (GOV.UK Frontend and USWDS). Nothing here scores and Sass is never run.
// Neither system publishes a table of pairs, so the pairs come from reading their own setting names; the rules are documented in METHODOLOGY (Limits).
// Both ship a single light theme, so `dark` is always null.
import { measureMode } from './tokens.mjs';
import { parseScssMaps, parseScssVariables } from './scss.mjs';

const pairOf = (text, background, role) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' });
const endsWith = (files, suffix) => files.find((f) => f.path.endsWith(suffix));
const isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v);

// ---- GOV.UK Frontend: `settings/_colours-palette--internal.scss` and `settings/_colours-functional.scss` ----

const GOVUK_PAGE_TEXT = ['text', 'secondary-text', 'link', 'link-visited', 'link-hover', 'link-active', 'error'];

/** Pairs the names state: text, secondary text, links and error on `body-background`; `surface-text` on `surface-background`; `inverse-text` on `brand`; `focus-text` on `focus`. */
export function declareGovukPairs(names) {
  const all = new Set(names);
  const out = [];
  if (all.has('body-background')) for (const t of GOVUK_PAGE_TEXT.filter((n) => all.has(n))) out.push(pairOf(t, 'body-background', 'page'));
  if (all.has('surface-text') && all.has('surface-background')) out.push(pairOf('surface-text', 'surface-background', 'layer'));
  if (all.has('inverse-text') && all.has('brand')) out.push(pairOf('inverse-text', 'brand', 'emphasis'));
  if (all.has('focus-text') && all.has('focus')) out.push(pairOf('focus-text', 'focus', 'emphasis'));
  return out;
}

/** Functional colour name to hex: `(name: "blue", variant: "shade-10")` looks the colour up in the palette (variant `primary` by default); a plain hex stays as it is. */
function resolveGovukColours(palette, functional) {
  const out = {};
  for (const [name, spec] of Object.entries(functional)) {
    if (isHex(spec)) out[name] = spec;
    else if (spec && typeof spec === 'object' && typeof spec.name === 'string') {
      const family = palette[spec.name];
      const value = typeof family === 'string' ? family : family?.[spec.variant ?? 'primary'];
      if (isHex(value)) out[name] = value;
    }
  }
  return out;
}

export function measureGovukTheme(files) {
  const paletteFile = endsWith(files, '/_colours-palette--internal.scss');
  const functionalFile = endsWith(files, '/_colours-functional.scss');
  if (!paletteFile || !functionalFile) return { measurable: false, light: null, dark: null };
  const palette = parseScssMaps(paletteFile.text)['$govuk-palette'];
  const functional = parseScssMaps(functionalFile.text)['$govuk-default-functional-colours'];
  if (!palette || !functional) return { measurable: false, light: null, dark: null };
  const values = resolveGovukColours(palette, functional);
  const sources = Object.fromEntries(Object.keys(values).map((n) => [n, { file: functionalFile.path }]));
  const rows = measureMode(values, declareGovukPairs(Object.keys(values)), sources);
  return rows ? { measurable: true, light: rows, dark: null } : { measurable: false, light: null, dark: null };
}

// ---- USWDS: `settings/_settings-color.scss` and the system palettes in `tokens/color/_<family>.scss` ----

const USWDS_PAGE = ['theme-text-color', 'theme-link-color', 'theme-link-visited-color', 'theme-link-hover-color', 'theme-link-active-color'];
const USWDS_REVERSE = ['theme-text-reverse-color', 'theme-link-reverse-color', 'theme-link-reverse-hover-color', 'theme-link-reverse-active-color'];
const USWDS_REVERSE_BACKGROUND = 'theme-color-base-darker';

/** Pairs the names state: text and links on `theme-body-background-color`; reverse text and reverse links on `base-darker`, the background `usa-dark-background` puts them on. */
export function declareUswdsPairs(names) {
  const all = new Set(names);
  const out = [];
  if (all.has('theme-body-background-color')) for (const t of USWDS_PAGE.filter((n) => all.has(n))) out.push(pairOf(t, 'theme-body-background-color', 'page'));
  if (all.has(USWDS_REVERSE_BACKGROUND)) for (const t of USWDS_REVERSE.filter((n) => all.has(n))) out.push(pairOf(t, USWDS_REVERSE_BACKGROUND, 'inverse'));
  return out;
}

const BASIC = { white: '#ffffff', black: '#000000' };

/** A colour token as hex: `white`/`black`, a theme alias (`primary`, `ink`, `base-lighter`) that points at a system token, or a system token like `blue-warm-70v`. */
function resolveUswdsToken(token, vars, families, depth = 0) {
  if (typeof token !== 'string' || depth > 3) return undefined;
  if (BASIC[token]) return BASIC[token];
  const alias = vars[`$theme-color-${token === 'ink' ? 'base-ink' : token}`];
  if (typeof alias === 'string') return resolveUswdsToken(alias, vars, families, depth + 1);
  const m = token.match(/^(.+)-(\d+)(v?)$/);
  if (!m) return undefined;
  const family = families[m[1]];
  const value = m[3] ? family?.vivid?.[m[2]] : family?.[m[2]];
  return isHex(value) ? value : undefined;
}

export function measureUswdsTheme(files) {
  const settings = endsWith(files, '/settings/_settings-color.scss');
  if (!settings) return { measurable: false, light: null, dark: null };
  const vars = parseScssVariables(settings.text);
  const families = {};
  for (const f of files.filter((x) => /\/tokens\/color\/_[\w-]+\.scss$/.test(x.path))) {
    for (const [name, map] of Object.entries(parseScssMaps(f.text))) {
      if (name.startsWith('$system-color-')) Object.assign(families, map);
    }
  }
  const wanted = [...USWDS_PAGE, ...USWDS_REVERSE, 'theme-body-background-color', USWDS_REVERSE_BACKGROUND];
  const values = {};
  for (const name of wanted) {
    const hex = resolveUswdsToken(vars[`$${name}`], vars, families);
    if (hex) values[name] = hex;
  }
  const sources = Object.fromEntries(Object.keys(values).map((n) => [n, { file: settings.path }]));
  const rows = measureMode(values, declareUswdsPairs(Object.keys(values)), sources);
  return rows ? { measurable: true, light: rows, dark: null } : { measurable: false, light: null, dark: null };
}
