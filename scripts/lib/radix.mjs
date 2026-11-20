// A1: contrast of colour pairs read from @radix-ui/themes (the main package): `tokens/colors/gray.css` and `indigo.css` (the 12-step scales) and
// `tokens/base.css` (`--color-background` and `--color-panel-solid`, which point at gray-1 and gray-2 in dark). Plain CSS custom properties parsed
// as text; only the sRGB hex values are read, the Display P3 `@supports` copies and the alpha steps are left out. The pair rule is documented in
// METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const TEXT_STEPS = [11, 12];
const SCALES = ['gray', 'indigo'];
const BACKGROUNDS = [['--color-background', 'page'], ['--color-panel-solid', 'surface']];
const DARK_BLOCK = /^\s*\.dark, \.dark-theme\s*\{/;
const DARK_BASE_BLOCK = /^\s*:is\(\.dark, \.dark-theme\),?\s*$/;

/** Lines of a stylesheet outside any `@supports` block, each as `{ text, line }` with the 1-based line of the original file. */
function outsideSupports(text) {
  const out = [];
  let depth = 0;
  text.split('\n').forEach((lineText, i) => {
    if (depth === 0 && /^\s*@supports\b/.test(lineText)) depth = 1;
    if (depth > 0) {
      depth += (lineText.match(/\{/g) ?? []).length - (lineText.match(/\}/g) ?? []).length - (/^\s*@supports\b/.test(lineText) ? 1 : 0);
      return;
    }
    out.push({ text: lineText, line: i + 1 });
  });
  return out;
}

/** `{ light: { '--gray-11': { value: '#646464', line: 12 } }, dark: {...} }` for one scale file (steps 1 to 12, hex only; alpha steps ignored). */
export function readRadixScale(text, name) {
  const re = new RegExp(`^\\s*(--${name}-\\d+):\\s*(#[0-9a-fA-F]{6})\\s*;`);
  const out = { light: {}, dark: {} };
  let mode = 'light';
  for (const { text: lineText, line } of outsideSupports(text)) {
    if (DARK_BLOCK.test(lineText)) mode = 'dark';
    const m = lineText.match(re);
    if (m) out[mode][m[1]] = { value: m[2].toLowerCase(), line };
  }
  return out;
}

/** Pairs the names state: steps 11 (low-contrast text) and 12 (high-contrast text) of gray and indigo on the page and panel backgrounds. */
export function declareRadixPairs(names) {
  const all = new Set(names);
  const texts = SCALES.flatMap((s) => TEXT_STEPS.map((n) => `--${s}-${n}`)).filter((t) => all.has(t));
  return texts.flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

/** `--color-background` and `--color-panel-solid` per mode from base.css; `white` is the literal the file uses, `var(--gray-N)` resolves in the dark gray scale. */
function readRadixBackgrounds(text, darkGray) {
  const out = { light: {}, dark: {} };
  let mode = 'light';
  for (const { text: lineText, line } of outsideSupports(text)) {
    if (DARK_BASE_BLOCK.test(lineText)) mode = 'dark';
    const m = lineText.match(/^\s*(--color-background|--color-panel-solid):\s*([^;]+);/);
    if (!m) continue;
    const raw = m[2].trim();
    const ref = raw.match(/^var\((--gray-\d+)\)$/);
    const value = raw === 'white' ? '#ffffff' : ref ? darkGray[ref[1]]?.value : raw;
    if (value !== undefined) out[mode][m[1]] = { value, line };
  }
  return out;
}

export function measureRadixThemes(files) {
  const find = (name) => files.find((f) => f.path.split('/').pop() === name && (name !== 'base.css' || /(?:^|\/)tokens\/base\.css$/.test(f.path)));
  const grayFile = find('gray.css');
  const baseFile = find('base.css');
  if (!grayFile || !baseFile) return { measurable: false, light: null, dark: null };
  const scales = [[grayFile, 'gray'], [find('indigo.css'), 'indigo']].filter(([f]) => f).map(([f, name]) => ({ file: f, scale: readRadixScale(f.text, name) }));
  const gray = scales[0].scale;
  const backgrounds = readRadixBackgrounds(baseFile.text, gray.dark);
  const mode = (m) => {
    const values = {};
    const sources = {};
    for (const { file, scale } of scales) {
      for (const [n, t] of Object.entries(scale[m])) {
        values[n] = t.value;
        sources[n] = { file: file.path, line: t.line };
      }
    }
    for (const [n, t] of Object.entries(backgrounds[m])) {
      values[n] = t.value;
      sources[n] = { file: baseFile.path, line: t.line };
    }
    return measureMode(values, declareRadixPairs(Object.keys(values)), sources);
  };
  const light = mode('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: mode('dark') };
}
