// A1: contrast of semantic colour pairs read from the CSS a package ships.
// Pairs come from names only (derived rule): semantic text tokens against the default background token.
// Nothing here scores; the output is a draft for a reviewer (DECISIONES.md).
import { parseColor, wcagRatio, apcaLc } from './color.mjs';

const DARK_CONTEXT = /dark|prefers-color-scheme\s*:\s*dark/i;

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Custom property declarations with the mode (light or dark) of the rule they sit in. Other media queries are skipped. */
export function parseDeclarations(css) {
  const text = stripComments(css);
  const out = [];
  const stack = [];
  let buf = '';
  for (const ch of text) {
    if (ch === '{') {
      stack.push(buf.trim());
      buf = '';
    } else if (ch === '}') {
      flush(buf, stack, out);
      stack.pop();
      buf = '';
    } else if (ch === ';') {
      flush(buf, stack, out);
      buf = '';
    } else buf += ch;
  }
  return out;
}

function flush(buf, stack, out) {
  const m = buf.trim().match(/^(--[\w-]+)\s*:\s*([\s\S]+)$/);
  if (!m || stack.length === 0) return;
  const medias = stack.filter((s) => s.startsWith('@'));
  const selectors = stack.filter((s) => !s.startsWith('@'));
  if (medias.some((s) => !/^@media/i.test(s) || !/prefers-color-scheme\s*:\s*dark/i.test(s))) return;
  const dark = medias.length > 0 || selectors.some((s) => DARK_CONTEXT.test(s));
  out.push({ name: m[1], value: m[2].trim().replace(/\s*!important$/i, ''), mode: dark ? 'dark' : 'light', selector: selectors.join(' ') });
}

/** Every token resolved to a literal value for one mode. Dark falls back to light for tokens it does not override. */
export function resolveMode(declarations, mode) {
  const raw = {};
  for (const d of declarations) if (d.mode === 'light') raw[d.name] = d.value;
  if (mode === 'dark') for (const d of declarations) if (d.mode === 'dark') raw[d.name] = d.value;
  const resolved = {};
  const walk = (name, seen) => {
    if (name in resolved) return resolved[name];
    if (seen.has(name) || !(name in raw)) return undefined;
    seen.add(name);
    const value = raw[name].replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (_, ref, fallback) => {
      const v = walk(ref, seen);
      return v ?? (fallback ? fallback.trim() : '\u0000');
    });
    resolved[name] = value.includes('\u0000') ? undefined : value;
    return resolved[name];
  };
  for (const name of Object.keys(raw)) walk(name, new Set());
  return Object.fromEntries(Object.entries(resolved).filter(([, v]) => v !== undefined));
}

const BG_NAME = /(^|-)(bg|background|surface|canvas)(-|$)/;
const BG_DEFAULT = /-(default|base|page|body|primary|main)$|^--(bg|background|canvas)$|-(bg|background)$/;
const TEXT_NAME = /(^|-)(text|fg|foreground|content)(-|$)/;
const NOT_TEXT = /disabled|inverse|inverted|(^|-)on-|placeholder|selected|(^|-)bg(-|$)|background|surface/;
const SCALE = /-\d+$/;

/** Pairs chosen from names alone: semantic text tokens against the default background token. */
export function derivePairs(names) {
  const lower = (n) => n.toLowerCase();
  const backgrounds = names.filter((n) => BG_NAME.test(lower(n).slice(2)) && !SCALE.test(n));
  const preferred = backgrounds.find((n) => BG_DEFAULT.test(lower(n)) && !/inverse|inverted|subtle|muted|(-|^)on-/.test(lower(n)));
  if (!preferred) return [];
  return names
    .filter((n) => TEXT_NAME.test(lower(n).slice(2)) && !NOT_TEXT.test(lower(n).slice(2)) && !SCALE.test(n))
    .map((text) => ({ text, background: preferred, kind: 'text', pair_rule: 'derived' }));
}

function measureMode(resolved, pairs) {
  const rows = [];
  for (const p of pairs) {
    const fg = resolved[p.text];
    const bg = resolved[p.background];
    if (fg === undefined || bg === undefined) continue;
    try {
      parseColor(fg);
      const ratio = Math.floor(wcagRatio(fg, bg) * 100) / 100;
      rows.push({ ...p, ratio, apca: Math.round(apcaLc(fg, bg) * 10) / 10 });
    } catch {
      /* a value that is not a plain colour is left out, not guessed */
    }
  }
  if (rows.length === 0) return null;
  const mean = rows.reduce((s, r) => s + r.ratio, 0) / rows.length;
  return { pairs: rows, mean_ratio: Math.round(mean * 100) / 100 };
}

export function measureContrast(css) {
  const declarations = parseDeclarations(css);
  const light = resolveMode(declarations, 'light');
  const pairs = derivePairs(Object.keys(light));
  if (pairs.length === 0) return { measurable: false, light: null, dark: null };
  const hasDark = declarations.some((d) => d.mode === 'dark');
  return {
    measurable: true,
    light: measureMode(light, pairs),
    dark: hasDark ? measureMode(resolveMode(declarations, 'dark'), pairs) : null,
  };
}
