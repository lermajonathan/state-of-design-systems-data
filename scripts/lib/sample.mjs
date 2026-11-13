// Seeded, stratified sampling so the draw can be repeated by anyone.

function hash(text) {
  let h = 1779033703 ^ text.length;
  for (const ch of text) {
    h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(items, random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Draws `quota[group]` systems from each group, in a seed-determined order. */
export function stratifiedSample(systems, quota, seed) {
  const random = mulberry32(hash(seed));
  return Object.entries(quota).flatMap(([group, n]) =>
    shuffled(systems.filter((s) => s.group === group).sort((a, b) => a.id.localeCompare(b.id)), random).slice(0, n));
}

/** Draws `n` systems regardless of group. */
export function simpleSample(systems, n, seed) {
  const random = mulberry32(hash(seed));
  return shuffled([...systems].sort((a, b) => a.id.localeCompare(b.id)), random).slice(0, n);
}
