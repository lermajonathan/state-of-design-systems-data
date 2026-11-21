// A3 read on documentation sites: a draft only, never confirmed by the script.

const isShipped = (c) => c.shipped !== false;

export function buildA3Site(reading, { seen }) {
  const entries = Object.entries(reading.components);
  const shipped = entries.filter(([, c]) => isShipped(c));
  const count = (pred) => shipped.filter(([, c]) => pred(c)).length;
  return {
    confirmed: false,
    seen,
    base: reading.base,
    shipped: shipped.length,
    with_guidance: count((c) => c.guidance === true),
    without_guidance: count((c) => c.guidance === false),
    undecided: count((c) => c.guidance === null || c.guidance === undefined),
    not_shipped: entries.length - shipped.length,
    components: reading.components,
    evidence: [...new Set(entries.map(([, c]) => c.page).filter(Boolean))],
    ...(reading.note ? { note: reading.note } : {}),
  };
}

export function mergeA3Site(draft, reading, opts) {
  if (draft.id !== reading.id) {
    throw new Error(`reading for ${reading.id} cannot go into draft ${draft.id}`);
  }
  if (draft.A3_site?.confirmed === true) {
    throw new Error(`A3_site of ${draft.id} is confirmed; not overwriting`);
  }
  return { ...draft, A3_site: buildA3Site(reading, opts) };
}
