// A1: contrast of colour pairs read from the Aura preset of @primeuix/themes (`dist/aura/base/index.mjs`), the package that holds the colours
// of PrimeReact 11 (the `primereact` package itself is unstyled). The file is a minified JavaScript module whose `primitive` and `semantic`
// objects are plain data; they are scanned and parsed as data, never run. Values use `{path}` aliases and `light-dark(light, dark)`.
// The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const TEXT = ['text.color', 'text.hoverColor', 'text.mutedColor', 'text.hoverMutedColor'];
const BACKGROUNDS = [['formField.background', 'page'], ['content.background', 'surface']];

/** The `{ … }` object literal that starts at `start`, as JSON: unquoted keys are quoted, strings are kept whole. `undefined` if it is not plain data. */
function objectLiteral(text, start) {
  let out = '';
  let depth = 0;
  let i = start;
  while (i < text.length) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (c === '{') depth += 1;
    if (c === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(out + '}');
        } catch {
          return undefined;
        }
      }
    }
    const key = text.slice(i).match(/^([A-Za-z_][\w]*|\d+):/);
    if (key && /[{,]$/.test(out)) {
      out += `"${key[1]}":`;
      i += key[0].length;
      continue;
    }
    out += c;
    i += 1;
  }
  return undefined;
}

/** `{ primitive, semantic }` from the minified module, following its `export{… as primitive, … as semantic}`. */
export function readPrimeuixPreset(text) {
  const exported = text.match(/export\{([^}]*)\}/)?.[1] ?? '';
  const preset = {};
  for (const part of ['primitive', 'semantic']) {
    const name = exported.match(new RegExp(`(\\w+) as ${part}\\b`))?.[1];
    const at = name && text.search(new RegExp(`(?:var\\s+|,)${name}=\\{`));
    if (!name || at < 0) return undefined;
    const object = objectLiteral(text, text.indexOf('{', at));
    if (!object) return undefined;
    preset[part] = object;
  }
  return preset;
}

const leaf = (tree, path) => path.split('.').reduce((node, key) => (node && typeof node === 'object' ? node[key] : undefined), tree);

/** Evaluates one value for one mode: `{path}` aliases are replaced (semantic tree first, then primitive), `light-dark(a, b)` picks a or b. */
function evaluate(value, preset, mode, depth = 0) {
  if (typeof value !== 'string' || depth > 12) return undefined;
  let current = value;
  for (let guard = 0; guard < 24 && /\{[\w.]+\}|light-dark\(/.test(current); guard += 1) {
    // light-dark() first, so only the argument for this mode is followed (the other one may point at a token that does not exist)
    const call = current.match(/light-dark\(((?:[^()]|\([^()]*\))*)\)/);
    if (call) {
      const args = [];
      let depthParens = 0;
      let from = 0;
      for (let k = 0; k < call[1].length; k += 1) {
        if (call[1][k] === '(') depthParens += 1;
        else if (call[1][k] === ')') depthParens -= 1;
        else if (call[1][k] === ',' && depthParens === 0) {
          args.push(call[1].slice(from, k));
          from = k + 1;
        }
      }
      args.push(call[1].slice(from));
      if (args.length !== 2) return undefined;
      current = current.replace(call[0], args[mode === 'dark' ? 1 : 0].trim());
      continue;
    }
    const alias = current.match(/\{([\w.]+)\}/);
    if (!alias) return undefined;
    const target = leaf(preset.semantic, alias[1]) ?? leaf(preset.primitive, alias[1]);
    if (typeof target !== 'string') return undefined;
    current = current.replace(alias[0], target);
  }
  const plain = current.trim();
  return /^(?:#[0-9a-f]{3,8}|rgba?\([^)]*\))$/i.test(plain) ? plain : undefined;
}

/** Colour tokens of one mode keyed `group.token` (`text.color`, `content.background`…); anything that does not end in a plain colour is left out. */
export function resolvePrimeuixColors(text, mode) {
  const preset = readPrimeuixPreset(text);
  if (!preset) return {};
  const out = {};
  for (const [group, tokens] of Object.entries(preset.semantic)) {
    if (!tokens || typeof tokens !== 'object') continue;
    for (const [name, value] of Object.entries(tokens)) {
      const colour = evaluate(value, preset, mode);
      if (colour) out[`${group}.${name}`] = colour;
    }
  }
  return out;
}

/** Pairs the names state: four text tokens on `formField.background` (page, our reading: Aura names no page background) and `content.background` (surface). */
export function declarePrimeuixPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measurePrimeuixThemes(files) {
  const file = files.find((f) => /(?:^|\/)dist\/aura\/base\/index\.mjs$/.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const read = (mode) => {
    const values = resolvePrimeuixColors(file.text, mode);
    return measureMode(values, declarePrimeuixPairs(Object.keys(values)), Object.fromEntries(Object.keys(values).map((n) => [n, { file: file.path }])));
  };
  const light = read('light');
  return light ? { measurable: true, light, dark: read('dark') } : { measurable: false, light: null, dark: null };
}
