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

const gamma = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const fromLinear = (linear) => {
  const [r, g, b] = linear.map((x) => clamp01(gamma(x)));
  return { r, g, b };
};
const times = (matrix, v) => matrix.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);

function oklabToRgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return fromLinear([
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]);
}

function oklchToRgb(L, C, hDeg) {
  const h = (hDeg * Math.PI) / 180;
  return oklabToRgb(L, C * Math.cos(h), C * Math.sin(h));
}

// CIE Lab (D50) to sRGB, with the constants of CSS Color 4.
const D50 = [0.3457 / 0.3585, 1, (1 - 0.3457 - 0.3585) / 0.3585];
const D50_TO_D65 = [
  [0.955473421488075, -0.02309845494876471, 0.06325924320057072],
  [-0.0283697093338637, 1.0099953980813041, 0.021041441191917323],
  [0.012314014864481998, -0.020507649298898964, 1.330365926242124],
];
const XYZ_TO_LINEAR = [
  [12831 / 3959, -329 / 214, -1974 / 3959],
  [-851781 / 878810, 1648619 / 878810, 36519 / 878810],
  [705 / 12673, -2585 / 12673, 705 / 667],
];

function labToRgb(L, a, b) {
  const kappa = 24389 / 27;
  const epsilon = 216 / 24389;
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;
  const inverse = (f) => (f ** 3 > epsilon ? f ** 3 : (116 * f - 16) / kappa);
  const y = L > kappa * epsilon ? fy ** 3 : L / kappa;
  const xyz = [inverse(fx), y, inverse(fz)].map((v, i) => v * D50[i]);
  return fromLinear(times(XYZ_TO_LINEAR, times(D50_TO_D65, xyz)));
}

const functionArgs = (body) => body.replace(/[,/]/g, ' ').trim().split(/\s+/);
const channel = (s) => (s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s) / 255);
const unit = (s) => (s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s));

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const P3_TO_XYZ = [
  [608311 / 1250200, 189793 / 714400, 198249 / 1000160],
  [35783 / 156275, 247089 / 357200, 198249 / 2500400],
  [0, 32229 / 714400, 5220557 / 5000800],
];

/** color(srgb …) and color(display-p3 …), clipped to sRGB. */
function colorFunction(space, channels) {
  const [r, g, b] = channels.map(unit);
  if (space === 'srgb') return { r, g, b };
  return fromLinear(times(XYZ_TO_LINEAR, times(P3_TO_XYZ, [r, g, b].map(toLinear))));
}

/** Parses a CSS colour into sRGB channels and alpha, all 0 to 1. */
export function parseColor(input) {
  const s = String(input).trim().toLowerCase();
  const hex = s.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
  if (hex) return parseHex(hex[1]);
  const fn = s.match(/^(rgba?|hsla?|oklch|oklab|lab)\((.+)\)$/);
  if (fn) {
    const [x, y, z, alpha] = functionArgs(fn[2]);
    const a = parseAlpha(alpha);
    if (fn[1].startsWith('rgb')) return { r: channel(x), g: channel(y), b: channel(z), a };
    if (fn[1].startsWith('hsl')) return { ...hslToRgb(parseFloat(x), unit(y), unit(z)), a };
    if (fn[1] === 'lab') return { ...labToRgb(parseFloat(x), parseFloat(y), parseFloat(z)), a };
    if (fn[1] === 'oklab') return { ...oklabToRgb(unit(x), parseFloat(y), parseFloat(z)), a };
    return { ...oklchToRgb(unit(x), parseFloat(y), parseFloat(z)), a };
  }
  const space = s.match(/^color\((srgb|display-p3)\s+(.+)\)$/);
  if (space) {
    const [x, y, z, alpha] = functionArgs(space[2]);
    return { ...colorFunction(space[1], [x, y, z]), a: parseAlpha(alpha) };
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
