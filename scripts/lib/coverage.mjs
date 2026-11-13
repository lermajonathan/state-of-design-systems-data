// Component coverage against the reference patterns.

export const normalise = (name) => name.toLowerCase().replace(/[\s_-]+/g, '');

const namesOf = (pattern) => [pattern.name, ...pattern.aliases, ...pattern.added].map(normalise);

export const matchesPattern = (component, pattern) => namesOf(pattern).includes(normalise(component));

/**
 * `mapping` gives, for each pattern name, the system's component that covers
 * it, or null. A component may cover one pattern only, and its name must be
 * the pattern name or a registered alias.
 */
export function coverage(mapping, patterns) {
  const used = new Map();
  const covered = [];
  for (const pattern of patterns) {
    const component = mapping[pattern.name];
    if (!component) continue;
    if (!matchesPattern(component, pattern)) {
      throw new Error(`"${component}" is not a registered name for "${pattern.name}"`);
    }
    const key = normalise(component);
    if (used.has(key)) {
      throw new Error(`"${component}" covers more than one pattern: ${used.get(key)}, ${pattern.name}`);
    }
    used.set(key, pattern.name);
    covered.push(pattern.name);
  }
  return { covered, points: Math.round((100 * covered.length) / patterns.length) };
}

/** Shipped components whose name matches a pattern the mapping left uncovered. */
export function unclaimedMatches(mapping, components, patterns) {
  const claimed = new Set(Object.values(mapping).filter(Boolean).map(normalise));
  const out = [];
  for (const pattern of patterns) {
    if (mapping[pattern.name]) continue;
    const hit = components.find((c) => !claimed.has(normalise(c)) && matchesPattern(c, pattern));
    if (hit) out.push({ pattern: pattern.name, component: hit });
  }
  return out;
}

/**
 * Draft mapping from names found in a package. `found` is a list of
 * { name, path }. A name equal to the pattern name wins over an alias, and a
 * component is used for one pattern only. Nothing here checks that the
 * component is stable or documented; a reviewer does.
 */
export function candidateMapping(found, patterns) {
  const mapping = Object.fromEntries(patterns.map((p) => [p.name, null]));
  const used = new Set();
  const take = (pattern, test) => {
    const hit = found.find((f) => !used.has(normalise(f.name)) && test(f.name));
    if (!hit) return;
    used.add(normalise(hit.name));
    mapping[pattern.name] = { component: hit.name, path: hit.path };
  };
  for (const p of patterns) take(p, (n) => normalise(n) === normalise(p.name));
  for (const p of patterns) if (!mapping[p.name]) take(p, (n) => matchesPattern(n, p));
  return mapping;
}
