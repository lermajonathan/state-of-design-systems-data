// A1: contrast of colour pairs read from `@zendeskgarden/react-theming`, the package that holds the colours (the listed main package, the button, carries
// none): `dist/esm/elements/palette/index.js` (hex values by hue and shade) and `dist/esm/elements/theme/index.js` (the light and dark variables as
// `hue.shade` references, e.g. `neutralHue.900` or `palette.white`). Both are JavaScript object literals read as text, never run; `rgba()` values are
// left out. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const PALETTE_FILE = /(?:^|\/)dist\/esm\/elements\/palette\/index\.js$/;
const THEME_FILE = /(?:^|\/)dist\/esm\/elements\/theme\/index\.js$/;
const BASE_TEXT = ['foreground.default', 'foreground.subtle'];
const SURFACES = [['background.default', 'page'], ['background.raised', 'surface']];
const EMPHASIS_FILLS = ['emphasis', 'primaryEmphasis', 'successEmphasis', 'warningEmphasis', 'dangerEmphasis'].map((n) => `background.${n}`);
const STATUS = ['success', 'warning', 'danger'];

/** `{ grey: { 900: '#293239' }, palette: { white: '#fff', black: '#000' } }` from the palette object literal. */
function readPalette(text) {
  const out = { palette: {} };
  for (const m of text.matchAll(/^ {2}(black|white): '(#[0-9a-fA-F]{3,8})'/gm)) out.palette[m[1]] = m[2];
  for (const block of text.matchAll(/^ {2}(\w+): \{\n([\s\S]*?)\n {2}\}/gm)) {
    const shades = Object.fromEntries([...block[2].matchAll(/(\d+): '(#[0-9a-fA-F]{3,8})'/g)].map((s) => [s[1], s[2]]));
    if (Object.keys(shades).length > 0) out[block[1]] = shades;
  }
  return out;
}

/** `{ 'foreground.default': { value: '#293239', source: { file, line } } }` for one mode, references resolved through the theme hues and the palette. */
export function readZendeskTokens(files, mode) {
  const paletteFile = files.find((f) => PALETTE_FILE.test(f.path));
  const themeFile = files.find((f) => THEME_FILE.test(f.path));
  if (!paletteFile || !themeFile) return {};
  const palette = readPalette(paletteFile.text);
  const hues = Object.fromEntries([...themeFile.text.matchAll(/^ {2}(\w+Hue): '(\w+)'/gm)].map((m) => [m[1], m[2]]));
  const start = themeFile.text.search(new RegExp(`^ {4}${mode}: \\{`, 'm'));
  if (start < 0) return {};
  const end = themeFile.text.slice(start).search(/^ {4}\}/m);
  const modeBlock = themeFile.text.slice(start, end < 0 ? undefined : start + end);
  const out = {};
  for (const group of modeBlock.matchAll(/^ {6}(background|border|foreground): \{\n([\s\S]*?)\n {6}\}/gm)) {
    const groupStart = start + group.index + group[0].indexOf('\n') + 1;
    for (const entry of group[2].matchAll(/^ {8}(\w+): '([^']*)'/gm)) {
      const ref = entry[2].match(/^(\w+)\.(\w+)$/);
      if (!ref) continue;
      const value = palette[hues[ref[1]] ?? ref[1]]?.[ref[2]];
      if (value === undefined) continue;
      out[`${group[1]}.${entry[1]}`] = { value, source: { file: themeFile.path, line: themeFile.text.slice(0, groupStart + entry.index).split('\n').length } };
    }
  }
  return out;
}

/** Pairs the names state: base text on the default (page) and raised (surface) backgrounds, `onEmphasis` on the emphasis fills, and `successEmphasis`/`warningEmphasis`/`dangerEmphasis` text on the matching status background (coloured text is not paired). */
export function declareZendeskPairs(names) {
  const all = new Set(names);
  const pair = (text, background, role) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' });
  const out = BASE_TEXT.filter((t) => all.has(t)).flatMap((text) => SURFACES.filter(([b]) => all.has(b)).map(([background, role]) => pair(text, background, role)));
  if (all.has('foreground.onEmphasis')) for (const fill of EMPHASIS_FILLS) if (all.has(fill)) out.push(pair('foreground.onEmphasis', fill, 'emphasis'));
  for (const s of STATUS) if (all.has(`foreground.${s}Emphasis`) && all.has(`background.${s}`)) out.push(pair(`foreground.${s}Emphasis`, `background.${s}`, 'status'));
  return out;
}

export function measureZendeskTheme(files) {
  const read = (mode) => {
    const tokens = readZendeskTokens(files, mode);
    const values = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, t.value]));
    const sources = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, t.source]));
    return measureMode(values, declareZendeskPairs(Object.keys(values)), sources);
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
