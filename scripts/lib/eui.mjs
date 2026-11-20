// A1: contrast of colour pairs read from `lib/eui_theme_borealis_light.json` and `lib/eui_theme_borealis_dark.json` in @elastic/eui-theme-borealis, the
// default theme that @elastic/eui declares as an exact dependency (the main package carries no colour values). Each file is one flat JSON object
// of theme variables, parsed as data. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const BACKGROUNDS = [['euiPageBackgroundColor', 'page'], ['euiColorBackgroundBasePlain', 'surface']];
const TEXT = ['euiColorTextParagraph', 'euiColorTextHeading', 'euiColorTextSubdued', 'euiColorTextPrimary', 'euiColorTextAccent', 'euiColorTextSuccess', 'euiColorTextWarning', 'euiColorTextDanger', 'euiLinkColor'];

/** Pairs the names state: text tones and link on the page background and the plain base background (not the disabled, neutral, risk or assistance tones). */
export function declareEuiPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

function readTheme(files, mode) {
  const file = files.find((f) => f.path.endsWith(`lib/eui_theme_borealis_${mode}.json`));
  if (!file) return null;
  try {
    const theme = JSON.parse(file.text);
    return { file, values: Object.fromEntries(Object.entries(theme).filter(([, v]) => typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v))) };
  } catch {
    return null;
  }
}

export function measureEuiThemes(files) {
  const read = (mode) => {
    const theme = readTheme(files, mode);
    if (!theme) return null;
    return measureMode(theme.values, declareEuiPairs(Object.keys(theme.values)), Object.fromEntries(Object.keys(theme.values).map((n) => [n, { file: theme.file.path }])));
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
