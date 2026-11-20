// A minimal reader for the SCSS that design systems use to declare colours: top-level `$name: ( ... );` maps and `$name: "value";` assignments.
// It reads text only. Sass is never compiled or run, and anything it cannot read (function calls, `$references`) is left out, not guessed.

// Removes line comments and block comments outside strings. Line breaks are kept.
export function stripScssComments(text) {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === '\\' ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j + 1;
    } else if (c === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') i += 1;
    } else if (c === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end === -1 ? text.length : end + 2;
    } else {
      out += c;
      i += 1;
    }
  }
  return out;
}

const SKIP = Symbol('unreadable');
const HEX = /^#[0-9a-fA-F]{3,8}(?![\w-])/;
const NUMBER = /^-?\d+(?:\.\d+)?(?![\w-])/;
const IDENT = /^[A-Za-z_][\w-]*/;

function parseValue(src, pos) {
  let i = pos;
  while (/\s/.test(src[i] ?? '')) i += 1;
  const rest = src.slice(i, i + 40);
  if (src[i] === '(') return parseParen(src, i);
  if (src[i] === '"' || src[i] === "'") {
    const q = src[i];
    let j = i + 1;
    while (j < src.length && src[j] !== q) j += src[j] === '\\' ? 2 : 1;
    const after = skipSpace(src, j + 1);
    if (isEnd(src[after])) return [src.slice(i + 1, j), j + 1];
  }
  let m = rest.match(HEX);
  if (m && isEnd(src[skipSpace(src, i + m[0].length)])) return [m[0], i + m[0].length];
  m = rest.match(NUMBER);
  if (m && isEnd(src[skipSpace(src, i + m[0].length)])) return [Number(m[0]), i + m[0].length];
  m = rest.match(IDENT);
  if (m && isEnd(src[skipSpace(src, i + m[0].length)])) {
    const word = m[0];
    return [word === 'false' ? false : word === 'true' ? true : word, i + word.length];
  }
  return [SKIP, skipBalanced(src, i)];
}

const skipSpace = (src, i) => {
  while (/\s/.test(src[i] ?? '')) i += 1;
  return i;
};
const isEnd = (c) => c === undefined || c === ',' || c === ')' || c === ';';

/** Position after the unreadable value that starts at `i`, stopping at a top-level `,`, `)` or `;`. */
function skipBalanced(src, i) {
  let depth = 0;
  let j = i;
  while (j < src.length) {
    const c = src[j];
    if (c === '"' || c === "'") {
      j += 1;
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
    } else if (c === '(') depth += 1;
    else if (c === ')') {
      if (depth === 0) return j;
      depth -= 1;
    } else if ((c === ',' || c === ';') && depth === 0) return j;
    j += 1;
  }
  return j;
}

function parseKey(src, pos) {
  let i = skipSpace(src, pos);
  let key;
  if (src[i] === '"' || src[i] === "'") {
    const q = src[i];
    let j = i + 1;
    while (j < src.length && src[j] !== q) j += src[j] === '\\' ? 2 : 1;
    key = src.slice(i + 1, j);
    i = j + 1;
  } else {
    const m = src.slice(i, i + 80).match(/^-?[\w.-]+/);
    if (!m) return null;
    key = m[0];
    i += m[0].length;
  }
  i = skipSpace(src, i);
  return src[i] === ':' ? [key, i + 1] : null;
}

/** `( ... )` as a map (entries with keys) or, for a list, an array; a list of one map is that map (Sass `((a: 1))`). */
function parseParen(src, pos) {
  let i = pos + 1;
  const map = {};
  const list = [];
  let hasKeys = false;
  while (i < src.length) {
    i = skipSpace(src, i);
    if (src[i] === ')') return [finish(map, list, hasKeys), i + 1];
    if (src[i] === ',') {
      i += 1;
      continue;
    }
    const k = parseKey(src, i);
    if (k) {
      hasKeys = true;
      const [value, end] = parseValue(src, k[1]);
      if (value !== SKIP) map[k[0]] = value;
      i = end;
    } else {
      const [value, end] = parseValue(src, i);
      if (value !== SKIP) list.push(value);
      i = end;
    }
    if (i >= src.length) break;
  }
  return [finish(map, list, hasKeys), i];
}

const finish = (map, list, hasKeys) => (hasKeys ? map : list.length === 1 && typeof list[0] === 'object' && list[0] !== null ? list[0] : list);

/** Top-level `$name: ( ... );` maps as name (with the `$`) to object. Assignments that are not a parenthesised map are skipped. */
export function parseScssMaps(text) {
  const src = stripScssComments(text);
  const out = {};
  for (const m of src.matchAll(/^[ \t]*(\$[\w-]+)\s*:\s*\(/gm)) {
    const [value] = parseParen(src, m.index + m[0].length - 1);
    if (value && typeof value === 'object') out[m[1]] = value;
  }
  return out;
}

/** Top-level `$name: "value";` or `$name: false;` assignments (with or without `!default`) as name (with the `$`) to string or boolean. */
export function parseScssVariables(text) {
  const out = {};
  for (const m of stripScssComments(text).matchAll(/^[ \t]*(\$[\w-]+)\s*:\s*(?:"([^"]*)"|'([^']*)'|(false|true))\s*(?:!default)?\s*;/gm)) {
    out[m[1]] = m[4] !== undefined ? m[4] === 'true' : (m[2] ?? m[3]);
  }
  return out;
}
