// A1: contrast of colour pairs read from `src/core/goldTheme.ts` in @ag.ds-next/react, AgDS's default theme (GOLD). The TypeScript object is read
// as text and never run. The pair rule is read from AgDS's own token names and is documented in METHODOLOGY (Limits). Nothing here scores.
import { measureMode } from './tokens.mjs';

/** `key: 'colour'` lines of the theme object, with the line each one sits on. */
export function readAgdsTheme(text) {
  const values = {};
  const lines = {};
  text.split('\n').forEach((line, i) => {
    const m = line.match(/^\s*((?:light|dark)[A-Za-z]+):\s*'([^']+)'/);
    if (m) {
      values[m[1]] = m[2];
      lines[m[1]] = i + 1;
    }
  });
  return { values, lines };
}

const TEXT = ['ForegroundText', 'ForegroundMuted', 'ForegroundAction'];
const SURFACES = [['BackgroundBody', 'page'], ['BackgroundShade', 'surface']];

/** Pairs the names state, per mode: text, muted and action on the body (page) and shade (default surface) backgrounds. */
export function declareAgdsPairs(names, mode) {
  const all = new Set(names);
  const out = [];
  for (const t of TEXT.map((n) => mode + n).filter((n) => all.has(n))) {
    for (const [b, role] of SURFACES) if (all.has(mode + b)) out.push({ text: t, background: mode + b, background_role: role, kind: 'text', pair_rule: 'declared', declared_via: 'name' });
  }
  return out;
}

export function measureAgdsTheme(files) {
  const file = files.find((f) => /(?:^|\/)src\/core\/goldTheme\.ts$/.test(f.path));
  if (!file) return { measurable: false, light: null, dark: null };
  const { values, lines } = readAgdsTheme(file.text);
  const sources = Object.fromEntries(Object.keys(values).map((n) => [n, { file: file.path, line: lines[n] }]));
  const read = (mode) => measureMode(values, declareAgdsPairs(Object.keys(values), mode), sources);
  const light = read('light');
  if (!light) return { measurable: false, light: null, dark: null };
  return { measurable: true, light, dark: read('dark') };
}
