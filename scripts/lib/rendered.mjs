// Rendered measurements (METHODOLOGY section 5): what the browser paints.
// The page script only collects computed styles; the arithmetic lives here.
import { parseColor, wcagRatio } from './color.mjs';

const css = ({ r, g, b }) => `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
const round = (n) => Math.round(n * 100) / 100;

/** `layers` go from the element outwards. The canvas under them is white. */
export function effectiveBackground(layers) {
  let out = { r: 1, g: 1, b: 1 };
  for (const layer of [...layers].reverse()) {
    const c = parseColor(layer);
    const mix = (f, b) => f * c.a + b * (1 - c.a);
    out = { r: mix(c.r, out.r), g: mix(c.g, out.g), b: mix(c.b, out.b) };
  }
  return css(out);
}

const isLarge = (size, weight) => size >= 24 || (size >= 18.66 && weight >= 700);

export function evaluateText({ color, backgrounds, fontSize, fontWeight }) {
  const ratio = round(wcagRatio(color, effectiveBackground(backgrounds)));
  const threshold = isLarge(fontSize, fontWeight) ? 3 : 4.5;
  return { ratio, threshold, passes: ratio >= threshold };
}

const painted = (colour) => parseColor(colour).a > 0;
const strongestShadowColour = (shadow, bg) => {
  const colours = (shadow.match(/(?:rgba?|hsla?|oklch|oklab|lab|color)\([^)]*\)|#[0-9a-f]{3,8}/gi) || []).filter(painted);
  return colours.reduce((best, c) => (!best || wcagRatio(c, bg) > wcagRatio(best, bg) ? c : best), null);
};

/** Everything the node starts painting on focus, in order: outline, shadow, border. */
function indicators(before, after, bg) {
  const found = [];
  const outline = after.outlineStyle !== 'none' && parseFloat(after.outlineWidth) > 0;
  const outlineChanged = outline && (before.outlineStyle === 'none' || parseFloat(before.outlineWidth) === 0
    || before.outlineColor !== after.outlineColor || before.outlineWidth !== after.outlineWidth);
  if (outlineChanged && painted(after.outlineColor)) found.push({ via: 'outline', colour: after.outlineColor });
  if (after.boxShadow !== before.boxShadow && after.boxShadow !== 'none') {
    const colour = strongestShadowColour(after.boxShadow, bg);
    if (colour) found.push({ via: 'box-shadow', colour });
  }
  const bordered = after.borderStyle !== 'none' && parseFloat(after.borderWidth ?? '1') > 0;
  if (bordered && after.borderColor !== before.borderColor && painted(after.borderColor)) found.push({ via: 'border', colour: after.borderColor });
  return found;
}

/** `outer` are the background layers around the element (from its parent outwards). */
export function evaluateFocus({ before, after, outer }) {
  const bg = effectiveBackground(outer);
  const hits = indicators(before, after, bg).map((h) => ({ ...h, ratio: round(wcagRatio(h.colour, bg)) }));
  // The first one that reaches 3:1; if none does, the first one painted.
  const hit = hits.find((h) => h.ratio >= 3) ?? hits[0];
  if (!hit) return { visible: false, via: null, ratio: null, passes: false };
  return { visible: true, via: hit.via, ratio: hit.ratio, passes: hit.ratio >= 3 };
}

const unpainted = ({ where, after }) => Boolean(where?.includes('::')) && ['none', 'normal'].includes(after.content);

/** Candidates are the element, its pseudo-elements and close neighbours, in order. Visually hidden and unpainted ones are skipped. */
export function evaluateFocusCandidates(candidates) {
  for (const c of candidates) {
    if (c.hidden || unpainted(c)) continue;
    const r = evaluateFocus(c);
    if (r.visible) return { ...r, where: c.where };
  }
  return { visible: false, via: null, ratio: null, passes: false, where: null };
}

/** One result row per system and component. An empty field (no text yet) has no text contrast. */
export function summariseReading(system, component, reading) {
  const measurable = reading.text.sample || ['input', 'textarea'].includes(reading.tag);
  const t = measurable ? evaluateText(reading.text) : { ratio: null, threshold: null, passes: null };
  const f = evaluateFocusCandidates(reading.focus);
  return {
    system, component, url: reading.url,
    text_ratio: t.ratio, text_threshold: t.threshold, text_passes: t.passes,
    focus_visible: f.visible, focus_via: f.via, focus_where: f.where, focus_ratio: f.ratio, focus_passes: f.passes,
  };
}
