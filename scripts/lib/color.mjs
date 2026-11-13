// Colour parsing and contrast maths. No dependencies.

const clamp01 = (x) => Math.min(1, Math.max(0, x));

function parseAlpha(s) {
  if (s === undefined) return 1;
  return s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s);
}

function parseHex(hex) {
  const h = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex;
  const n = (i) => parseInt(h.slice(i, i + 2), 16) / 255;
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 };
}

function hslToRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: f(0), g: f(8), b: f(4) };
}

function oklchToRgb(L, C, hDeg) {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const gamma = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  const [r, g, bl] = linear.map((x) => clamp01(gamma(x)));
  return { r, g, b: bl };
}

const functionArgs = (body) => body.replace(/[,/]/g, ' ').trim().split(/\s+/);
const channel = (s) => (s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s) / 255);
const unit = (s) => (s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s));

/** Parses a CSS colour into sRGB channels and alpha, all 0 to 1. */
export function parseColor(input) {
  const s = String(input).trim().toLowerCase();
  const hex = s.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) return parseHex(hex[1]);
  const fn = s.match(/^(rgba?|hsla?|oklch)\((.+)\)$/);
  if (fn) {
    const [x, y, z, alpha] = functionArgs(fn[2]);
    const a = parseAlpha(alpha);
    if (fn[1].startsWith('rgb')) return { r: channel(x), g: channel(y), b: channel(z), a };
    if (fn[1].startsWith('hsl')) return { ...hslToRgb(parseFloat(x), unit(y), unit(z)), a };
    return { ...oklchToRgb(unit(x), parseFloat(y), parseFloat(z)), a };
  }
  throw new Error(`Cannot parse colour: ${input}`);
}

function opaque(colour, role) {
  const c = parseColor(colour);
  if (c.a < 1) throw new Error(`The ${role} must be opaque: ${colour}`);
  return c;
}

function flatten(fgInput, bg) {
  const fg = parseColor(fgInput);
  const mix = (f, b) => f * fg.a + b * (1 - fg.a);
  return { r: mix(fg.r, bg.r), g: mix(fg.g, bg.g), b: mix(fg.b, bg.b) };
}

function relativeLuminance({ r, g, b }) {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2.x contrast ratio. A translucent foreground is composited first. */
export function wcagRatio(fgInput, bgInput) {
  const bg = opaque(bgInput, 'background');
  const l1 = relativeLuminance(flatten(fgInput, bg));
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function apcaY({ r, g, b }) {
  const y = 0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.072175 * b ** 2.4;
  return y < 0.022 ? y + (0.022 - y) ** 1.414 : y;
}

/** APCA lightness contrast (Lc), APCA-W3 0.0.98G constants. Signed. */
export function apcaLc(textInput, bgInput) {
  const bg = opaque(bgInput, 'background');
  const yText = apcaY(flatten(textInput, bg));
  const yBg = apcaY(bg);
  if (Math.abs(yBg - yText) < 0.0005) return 0;
  if (yBg > yText) {
    const c = (yBg ** 0.56 - yText ** 0.57) * 1.14;
    return c < 0.1 ? 0 : (c - 0.027) * 100;
  }
  const c = (yBg ** 0.65 - yText ** 0.62) * 1.14;
  return c > -0.1 ? 0 : (c + 0.027) * 100;
}
