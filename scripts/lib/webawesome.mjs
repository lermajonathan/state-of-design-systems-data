// A1: contrast of colour pairs read from the default theme of @awesome.me/webawesome, the main package: `dist/styles/themes/default.css` (semantic
// tokens, a light block and a dark block), `dist/styles/color/palettes/default.css` (hex values) and `dist/styles/color/variants/*.css` (which palette
// each variant uses; the default selector is `:where(:root)`). Plain CSS custom properties parsed as text; the `awesome` and `shoelace` themes and the
// other palettes and variants are not read. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const PALETTE = /(?:^|\/)dist\/styles\/color\/palettes\/default\.css$/;
const VARIANTS = /(?:^|\/)dist\/styles\/color\/variants\/(?:brand|neutral|success|warning|danger)\.css$/;
const THEME = /(?:^|\/)dist\/styles\/themes\/default\.css$/;
const TEXT = ['text-normal', 'text-quiet', 'text-link'].map((t) => `--wa-color-${t}`);
const SURFACES = [['--wa-color-surface-default', 'page'], ['--wa-color-surface-raised', 'surface']];
const VARIANT_NAMES = ['brand', 'success', 'warning', 'danger', 'neutral'];
const EMPHASES = ['quiet', 'normal', 'loud'];
const PLAIN_COLOUR = /^(?:#[0-9a-f]{3,8}|(?:rgb|rgba|hsl|hsla|oklch)\((?!from\b)[^()]*\))$/i;

/** Same text with comments blanked out (newlines kept), so offsets and line numbers still match the file. */
const maskComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));

/** Declarations of the blocks the filter accepts: `{ name: { value, file, line } }`, later ones win. */
function readBlocks(file, accept) {
  const masked = maskComments(file.text);
  const out = {};
  for (const block of masked.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    const selector = block[1].replace(/\s+/g, ' ').trim();
    if (!accept(selector, block[2])) continue;
    const bodyStart = block.index + block[0].indexOf('{') + 1;
    for (const d of block[2].matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
      out[d[1]] = { value: d[2].trim().replace(/\s+/g, ' '), file: file.path, line: masked.slice(0, bodyStart + d.index).split('\n').length + (d[0].startsWith('\n') ? 1 : 0) };
    }
  }
  return out;
}

const isDefaultScope = (selector) => /:where\(:root\)|\.wa-palette-default\b/.test(selector);

/** `{ '--wa-color-text-normal': { value: '#1b1d26', source: { file, line } } }` for one mode: palette and default variants, then the theme block of that mode. */
export function readWebAwesomeTokens(files, mode) {
  const theme = files.find((f) => THEME.test(f.path));
  const palette = files.find((f) => PALETTE.test(f.path));
  if (!theme || !palette) return {};
  const raw = {};
  for (const f of [palette, ...files.filter((x) => VARIANTS.test(x.path))]) Object.assign(raw, readBlocks(f, isDefaultScope));
  Object.assign(raw, readBlocks(theme, (_selector, body) => new RegExp(`color-scheme:\\s*${mode}\\b`).test(body)));
  const resolve = (name, depth = 0) => {
    const value = raw[name]?.value;
    if (value === undefined || depth > 12) return undefined;
    const ref = value.match(/^var\((--[\w-]+)\)$/);
    if (ref) return resolve(ref[1], depth + 1);
    return value.toLowerCase() === 'white' ? '#ffffff' : value;
  };
  const out = {};
  for (const name of Object.keys(raw)) {
    const value = resolve(name);
    if (value !== undefined && PLAIN_COLOUR.test(value)) out[name] = { value, source: { file: raw[name].file, line: raw[name].line } };
  }
  return out;
}

/** Pairs the names state: text on the default (page) and raised (surface) backgrounds, and `X-on-K` on `X-fill-K` for each variant and emphasis (the lowered surface is not paired). */
export function declareWebAwesomePairs(names) {
  const all = new Set(names);
  const pair = (text, background, role) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' });
  const out = TEXT.filter((t) => all.has(t)).flatMap((text) => SURFACES.filter(([b]) => all.has(b)).map(([background, role]) => pair(text, background, role)));
  for (const v of VARIANT_NAMES) {
    for (const k of EMPHASES) {
      const text = `--wa-color-${v}-on-${k}`;
      const background = `--wa-color-${v}-fill-${k}`;
      if (all.has(text) && all.has(background)) out.push(pair(text, background, 'emphasis'));
    }
  }
  return out;
}

export function measureWebAwesomeThemes(files) {
  const read = (mode) => {
    const tokens = readWebAwesomeTokens(files, mode);
    const values = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, t.value]));
    const sources = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, t.source]));
    return measureMode(values, declareWebAwesomePairs(Object.keys(values)), sources);
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
