// A1: contrast of colour pairs read from the theme of @chakra-ui/react: `dist/esm/theme/tokens/colors.js` (colour scale) and
// `dist/esm/theme/semantic-tokens/colors.js` (semantic `fg.*` and `bg.*` with `_light` and `_dark` values that point at the scale).
// The files are JavaScript object literals; they are turned into JSON and parsed as data, never run. The pair rule is documented in METHODOLOGY
// (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

/** The first `({ ... })` object literal after `.colors(`, parsed as data (keys quoted, trailing commas removed). `undefined` if it is not plain data. */
export function readChakraObject(text) {
  const from = text.indexOf('.colors(');
  if (from < 0) return undefined;
  const start = text.indexOf('{', from);
  let depth = 0;
  let end = -1;
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (start < 0 || end < 0) return undefined;
  const json = text.slice(start, end + 1).replace(/([{,]\s*)([A-Za-z_0-9]+)\s*:/g, '$1"$2":').replace(/,(\s*[}\]])/g, '$1');
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

const leaf = (tree, path) => path.reduce((node, key) => (node && typeof node === 'object' ? node[key] : undefined), tree);
const COLOUR = /^(?:#[0-9a-f]{3,8}|rgba?\()/i;

/** Semantic `fg` and `bg` tokens for one mode as plain colours; `DEFAULT` collapses (`bg.DEFAULT` is `bg`). References are `{colors.gray.50}`. */
export function resolveChakraColors(scale, semantic, mode) {
  const out = {};
  for (const group of ['fg', 'bg']) {
    for (const key of Object.keys(semantic?.[group] ?? {})) {
      const ref = semantic[group][key]?.value?.[`_${mode}`];
      if (typeof ref !== 'string') continue;
      const match = ref.match(/^\{colors\.([\w.]+)\}$/);
      const value = match ? leaf(scale, match[1].split('.'))?.value : ref;
      if (typeof value === 'string' && COLOUR.test(value)) out[key === 'DEFAULT' ? group : `${group}.${key}`] = value;
    }
  }
  return out;
}

const TEXT = ['fg', 'fg.muted', 'fg.error', 'fg.warning', 'fg.success', 'fg.info'];
const SURFACES = [['bg', 'page'], ['bg.panel', 'surface']];

/** Pairs the names state: fg tones (not `subtle`, the low-emphasis one) on `bg` (page) and `bg.panel` (surface). */
export function declareChakraPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => SURFACES.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureChakraThemes(files) {
  const scaleFile = files.find((f) => /(?:^|\/)dist\/esm\/theme\/tokens\/colors\.js$/.test(f.path));
  const semanticFile = files.find((f) => /(?:^|\/)dist\/esm\/theme\/semantic-tokens\/colors\.js$/.test(f.path));
  if (!scaleFile || !semanticFile) return { measurable: false, light: null, dark: null };
  const scale = readChakraObject(scaleFile.text);
  const semantic = readChakraObject(semanticFile.text);
  if (!scale || !semantic) return { measurable: false, light: null, dark: null };
  const read = (mode) => {
    const values = resolveChakraColors(scale, semantic, mode);
    return measureMode(values, declareChakraPairs(Object.keys(values)), Object.fromEntries(Object.keys(values).map((n) => [n, { file: semanticFile.path }])));
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
