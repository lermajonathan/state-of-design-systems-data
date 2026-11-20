// A1: contrast of colour pairs read from `dist/css/vars.css` in @khanacademy/wonder-blocks-tokens, the package that holds the colours (the listed main
// package, the button, carries none). One block per theme with plain custom properties: `default` is the light theme and `syl-dark` the dark one;
// the `thunderblocks` theme is not read. Parsed as text. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const VARS_FILE = /(?:^|\/)dist\/css\/vars\.css$/;
const THEME_OF_MODE = { light: 'default', dark: 'syl-dark' };
const PREFIX = '--wb-semanticColor-core-';
const TEXT = ['foreground-neutral-strong', 'foreground-neutral-default', 'foreground-instructive-default'].map((t) => `${PREFIX}${t}`);
const BACKGROUNDS = [[`${PREFIX}background-base-default`, 'page'], [`${PREFIX}background-base-subtle`, 'surface']];

/** `{ '--wb-semanticColor-core-foreground-neutral-strong': { value: '#21242c', line: 4 } }` for the block of one mode's theme. */
export function readWonderBlocksTokens(text, mode) {
  const out = {};
  for (const block of text.matchAll(/\[data-wb-theme='([\w-]+)'\]\s*\{([^{}]*)\}/g)) {
    if (block[1] !== THEME_OF_MODE[mode]) continue;
    const bodyStart = block.index + block[0].indexOf('{') + 1;
    for (const d of block[2].matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
      out[d[1]] = { value: d[2].trim(), line: text.slice(0, bodyStart + d.index).split('\n').length + (d[0].startsWith('\n') ? 1 : 0) };
    }
  }
  return out;
}

/** Pairs the names state: neutral strong, neutral default and instructive default foreground on the base default (page) and base subtle (surface) backgrounds (knockout and status text are not paired). */
export function declareWonderBlocksPairs(names) {
  const all = new Set(names);
  return TEXT.filter((t) => all.has(t)).flatMap((text) => BACKGROUNDS.filter(([b]) => all.has(b)).map(([background, role]) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' })));
}

export function measureWonderBlocksThemes(files) {
  const file = files.find((f) => VARS_FILE.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const read = (mode) => {
    const tokens = readWonderBlocksTokens(file.text, mode);
    const values = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, t.value]));
    const sources = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, { file: file.path, line: t.line }]));
    return measureMode(values, declareWonderBlocksPairs(Object.keys(values)), sources);
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
