// E4 read on documentation sites: a draft only, never confirmed by the script.
// A null level means unread (no localisation page found), never zero.

const LEVELS = ['documented', 'props', null];

export function buildE4Site(reading, { seen }) {
  const level = reading.level ?? null;
  if (!LEVELS.includes(level)) {
    throw new Error(`level ${level} of ${reading.id} must be documented, props or null`);
  }
  return {
    confirmed: false,
    seen,
    base: reading.base,
    level,
    evidence: reading.evidence ?? [],
    ...(reading.note ? { note: reading.note } : {}),
  };
}

export function mergeE4Site(draft, reading, opts) {
  if (draft.id !== reading.id) {
    throw new Error(`reading for ${reading.id} cannot go into draft ${draft.id}`);
  }
  if (draft.E4_site?.confirmed === true) {
    throw new Error(`E4_site of ${draft.id} is confirmed; not overwriting`);
  }
  return { ...draft, E4_site: buildE4Site(reading, opts) };
}
