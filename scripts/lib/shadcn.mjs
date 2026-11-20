// A1: contrast of colour pairs read from `apps/v4/registry/themes.ts` in the shadcn-ui/ui repository, at the pinned commit. The npm package `shadcn`
// is only the CLI and carries no semantic colours, so the file is read from the repository (an exception to «the packages listed for each
// system», documented in METHODOLOGY). The `neutral` theme is the default base colour; its `cssVars.light` and `cssVars.dark` objects are read as
// text, never run. The pair rule is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

const REGISTRY_FILE = /(?:^|\/)apps\/v4\/registry\/themes\.ts$/;
const BASE_THEME = 'neutral';
const SURFACES = ['card', 'popover', 'primary', 'secondary', 'muted', 'accent'];

/** `{ '--muted-foreground': { value: 'oklch(0.556 0 0)', line: 22 } }` for one mode of the `neutral` theme; keys come back in custom-property form. */
export function readShadcnTheme(text, mode) {
  const start = text.search(new RegExp(`\\n\\s*name:\\s*"${BASE_THEME}"`));
  if (start < 0) return {};
  const next = text.slice(start + 1).search(/\n {2}\{\n\s*name:\s*"/);
  const end = next < 0 ? text.length : start + 1 + next;
  const entry = text.slice(start, end);
  const block = entry.match(new RegExp(`\\n(\\s*)${mode}:\\s*\\{([\\s\\S]*?)\\n\\1\\}`));
  if (!block) return {};
  const bodyStart = start + block.index + block[0].indexOf('{') + 1;
  const out = {};
  for (const m of block[2].matchAll(/^\s*"?([\w-]+)"?:\s*"((?:oklch|hsl|rgb|color)\([^"]*\)|#[0-9a-fA-F]{3,8})"\s*,?\s*$/gm)) {
    out[`--${m[1]}`] = { value: m[2].trim(), line: text.slice(0, bodyStart + m.index).split('\n').length + (m[0].startsWith('\n') ? 1 : 0) };
  }
  return out;
}

/** Pairs the names state (`X-foreground` on `X`): card, popover, primary, secondary, muted and accent, plus foreground on background. Destructive has no foreground token. */
export function declareShadcnPairs(names) {
  const all = new Set(names);
  const pair = (text, background, role) => ({ text, background, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' });
  const out = [];
  if (all.has('--foreground') && all.has('--background')) out.push(pair('--foreground', '--background', 'page'));
  for (const s of SURFACES) if (all.has(`--${s}-foreground`) && all.has(`--${s}`)) out.push(pair(`--${s}-foreground`, `--${s}`, s === 'primary' ? 'emphasis' : 'surface'));
  return out;
}

export function measureShadcnTheme(files) {
  const file = files.find((f) => REGISTRY_FILE.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const read = (mode) => {
    const tokens = readShadcnTheme(file.text, mode);
    const values = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, t.value]));
    const sources = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, { file: file.path, line: t.line }]));
    return measureMode(values, declareShadcnPairs(Object.keys(values)), sources);
  };
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
