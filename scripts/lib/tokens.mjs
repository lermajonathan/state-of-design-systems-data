// A1: contrast of semantic colour pairs read from the CSS a package ships.
// Pairs come from names only (derived rule): semantic text tokens against the default background token.
// Nothing here scores; the output is a draft for a reviewer (DECISIONES.md).
import { parseColor, wcagRatio, apcaLc } from './color.mjs';

// A file in a dark folder or with dark in its name is the dark theme, whatever its selectors say.
const DARK_PATH = /(?:^|[/_.-])dark(?:[/_.-]|$)/i;
const LIGHT_PATH = /(?:^|[/_.-])light(?:[/_.-]|$)/i;
const DARK_CONTEXT = /dark|prefers-color-scheme\s*:\s*dark/i;

// Comments go, their line breaks stay, so line numbers still match the file.
function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''));
}

/** Custom property declarations with the mode (light or dark) of the rule they sit in. Other media queries are skipped. */
export function parseDeclarations(css, file = '') {
  const text = stripComments(css);
  const out = [];
  const stack = [];
  let buf = '';
  let line = 1;
  const at = { file, line: 1 };
  for (const ch of text) {
    if (ch === '\n') line += 1;
    at.line = line;
    if (ch === '{') {
      stack.push(buf.trim());
      buf = '';
    } else if (ch === '}') {
      flush(buf, stack, out, at);
      stack.pop();
      buf = '';
    } else if (ch === ';') {
      flush(buf, stack, out, at);
      buf = '';
    } else buf += ch;
  }
  return out;
}

function flush(buf, stack, out, at) {
  const m = buf.trim().match(/^(--[\w-]+)\s*:\s*([\s\S]+)$/);
  if (!m || stack.length === 0) return;
  const medias = stack.filter((s) => s.startsWith('@') && !/^@layer\b/i.test(s));
  const selectors = stack.filter((s) => !s.startsWith('@'));
  if (medias.some((s) => !/^@media/i.test(s) || !/prefers-color-scheme\s*:\s*dark/i.test(s))) return;
  const lightFile = LIGHT_PATH.test(at.file) && !DARK_PATH.test(at.file);
  const dark = !lightFile && (medias.length > 0 || selectors.some((s) => DARK_CONTEXT.test(s)) || DARK_PATH.test(at.file));
  out.push({ name: m[1], value: m[2].trim().replace(/\s*!important$/i, ''), mode: dark ? 'dark' : 'light', selector: selectors.join(' '), file: at.file, line: at.line });
}


/** Replaces each light-dark(a, b) with a (light) or b (dark); commas inside nested parentheses do not split. */
function pickLightDark(value, mode) {
  let out = value;
  for (let guard = 0; guard < 20; guard += 1) {
    const at = out.indexOf('light-dark(');
    if (at === -1) return out;
    let depth = 0;
    let comma = -1;
    let end = -1;
    for (let i = at + 10; i < out.length; i += 1) {
      if (out[i] === '(') depth += 1;
      else if (out[i] === ')') { depth -= 1; if (depth === 0) { end = i; break; } }
      else if (out[i] === ',' && depth === 1 && comma === -1) comma = i;
    }
    if (end === -1 || comma === -1) return '\u0000';
    const first = out.slice(at + 11, comma).trim();
    const second = out.slice(comma + 1, end).trim();
    out = out.slice(0, at) + (mode === 'dark' ? second : first) + out.slice(end + 1);
  }
  return '\u0000';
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
    const picked = pickLightDark(value, mode);
    resolved[name] = picked.includes('\u0000') ? undefined : picked;
    return resolved[name];
  };
  for (const name of Object.keys(raw)) walk(name, new Set());
  return Object.fromEntries(Object.entries(resolved).filter(([, v]) => v !== undefined));
}

// System-level names only. After the package prefix (the most common first segment) and an optional "color-",
// a token must start with a role (text, background, canvas, surface...) and carry at most a few known qualifiers.
// A name that starts with a component (calendar, input, menu...) is left out: METHODOLOGY takes the semantic level first.
/** Where each token's winning declaration sits for one mode (same precedence as resolveMode). */
export function sourcesFor(declarations, mode) {
  const src = {};
  for (const d of declarations) if (d.mode === 'light') src[d.name] = { file: d.file, line: d.line };
  if (mode === 'dark') for (const d of declarations) if (d.mode === 'dark') src[d.name] = { file: d.file, line: d.line };
  return src;
}

const TEXT_QUALIFIER = '(?:default|base|primary|secondary|tertiary|quaternary|muted|subtle|soft|strong|link|success|warning|danger|error|critical|info|urgent|standard|emphasis|heading|body|brand|accent)';
const TEXT_ROLE = new RegExp(`^(?:text|fg|fgcolor|foreground|content)(?:-${TEXT_QUALIFIER}){0,2}$|^body-color$`);
const PAGE_BG = /^(?:bg|bgcolor|background|canvas)(?:-(?:default|base|page|main))?$|^body(?:-bg)?$/;
const SURFACE_BG = /^(?:surface|container|panel)(?:-default)?$|^bg-(?:container|surface)$/;

// A first segment that is itself a role (fgColor, bg, text...) is part of the role, never a package prefix.
const ROLE_WORD = /^(?:fg|bg)color$|^(?:text|fg|bg|background|foreground|surface|canvas|content)$/i;

function dominantPrefix(names) {
  const count = new Map();
  for (const n of names) {
    const first = n.slice(2).split('-')[0];
    count.set(first, (count.get(first) ?? 0) + 1);
  }
  const [top, hits] = [...count.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  return hits / names.length >= 0.25 && !ROLE_WORD.test(top) ? top : null;
}

function role(name, prefix) {
  let rest = name.slice(2).toLowerCase();
  if (prefix && rest.startsWith(`${prefix}-`)) rest = rest.slice(prefix.length + 1);
  if (rest.startsWith('color-')) rest = rest.slice(6);
  return rest;
}

/** Pairs chosen from names alone: system-level text tokens against the page background and the default surface. */
export function derivePairs(names) {
  const prefix = dominantPrefix(names);
  const roleOf = (n) => role(n, prefix);
  const page = names.find((n) => PAGE_BG.test(roleOf(n)));
  const surface = names.find((n) => SURFACE_BG.test(roleOf(n)) && n !== page);
  if (!page) return [];
  const texts = names.filter((n) => TEXT_ROLE.test(roleOf(n)));
  const backgrounds = [{ token: page, role: 'page' }, ...(surface ? [{ token: surface, role: 'surface' }] : [])];
  return texts.flatMap((text) => backgrounds.map((bg) => ({ text, background: bg.token, background_role: bg.role, kind: 'text', pair_rule: 'derived' })));
}

const DISABLED = /disabled|inactive/;

/** Pairs the system names itself: on-X on X (Material) and X-foreground on X (shadcn). Text only; both halves must exist. */
export function declarePairs(names) {
  const all = new Set(names);
  const family = dominantPrefix(names);
  const inFamily = (n) => !family || n.slice(2).split('-').length <= 2 || n.slice(2).split('-')[0] === family;
  const pairs = [];
  for (const text of names) {
    if (DISABLED.test(text) || !inFamily(text)) continue;
    let background;
    const camel = text.match(/^(.*?)-?on([A-Z]\w*)$/);
    if (camel) {
      const bgStem = camel[1].replace(/fgColor/, 'bgColor');
      const family = camel[2].toLowerCase();
      for (const bg of names.filter((n) => n.startsWith(bgStem) && (n === `${bgStem}-${family}` || n.endsWith(`-${family}`)))) {
        pairs.push({ text, background: bg, background_role: bg.replace(/^--/, ''), kind: 'text', pair_rule: 'declared', declared_via: 'name' });
      }
      continue;
    }
    if (/(^|-)on-/.test(text)) background = text.replace(/(^|-)on-/, '$1').replace(/^--(?=-)/, '--');
    else if (/-(?:foreground|fg)$/.test(text)) {
      background = text.replace(/-(?:foreground|fg)$/, '');
      if (!all.has(background)) background = text.replace(/foreground$/, 'background').replace(/fg$/, 'bg');
    }
    if (background && background !== text && all.has(background)) pairs.push({ text, background, background_role: background.replace(/^--/, ''), kind: /(?:^|-)(?:icon|border|outline|stroke)(?:-|$)/.test(text) ? 'non-text' : 'text', pair_rule: 'declared', declared_via: 'name' });
  }
  return pairs;
}

export function measureMode(resolved, pairs, sources = {}) {
  const rows = [];
  for (const p of pairs) {
    const fg = resolved[p.text];
    const bg = resolved[p.background];
    if (fg === undefined || bg === undefined) continue;
    try {
      parseColor(fg);
      const ratio = Math.floor(wcagRatio(fg, bg) * 100) / 100;
      rows.push({ ...p, ratio, apca: Math.round(apcaLc(fg, bg) * 10) / 10, text_source: sources[p.text], background_source: sources[p.background] });
    } catch {
      /* a value that is not a plain colour is left out, not guessed */
    }
  }
  if (rows.length === 0) return null;
  const mean = rows.reduce((s, r) => s + r.ratio, 0) / rows.length;
  return { pairs: rows, mean_ratio: Math.round(mean * 100) / 100 };
}

export function measureContrastFiles(files) {
  const declarations = files.flatMap((f) => parseDeclarations(f.text, f.path));
  const light = resolveMode(declarations, 'light');
  const declared = declarePairs(Object.keys(light));
  const pairs = declared.length > 0 ? declared : derivePairs(Object.keys(light));
  if (pairs.length === 0) return { measurable: false, light: null, dark: null };
  const hasDark = declarations.some((d) => d.mode === 'dark' || /light-dark\(/.test(d.value));
  const overriddenInDark = new Set(declarations.filter((d) => d.mode === 'dark' || /light-dark\(/.test(d.value)).map((d) => d.name));
  const lightRows = measureMode(light, pairs, sourcesFor(declarations, 'light'));
  if (!lightRows) return { measurable: false, light: null, dark: null };
  return {
    measurable: true,
    light: lightRows,
    dark: hasDark && pairs.some((p) => overriddenInDark.has(p.text) || overriddenInDark.has(p.background)) ? measureMode(resolveMode(declarations, 'dark'), pairs, sourcesFor(declarations, 'dark')) : null,
  };
}

export function measureContrast(css) {
  return measureContrastFiles([{ path: '', text: css }]);
}

// Contrast, colour-blind and dimmed files are other themes (B3), not the default light and dark that A1 reads.
export const isDefaultThemeFile = (path) =>
  !/high-contrast|colorblind|tritanopia|dimmed|internalcss/i.test(path) && !/(?:^|\/)themes\/(?!(?:light|dark|default)\/)[^/]+\//i.test(path);
