// C, "stable", read on one component status or index page of a documentation
// site: a draft only, never confirmed by the script. A covered component the page
// does not label is null (unlabelled). No page found means unread: components null.

const LABELS = ['labs', 'beta', 'experimental', 'unstable', 'alpha', 'preview', 'deprecated', 'legacy'];

export function buildCStableSite(reading, draft, { seen }) {
  const covered = Object.entries(draft.C_names?.mapping ?? {}).filter(([, v]) => v).map(([k]) => k);
  const labels = reading.labels ?? {};
  for (const [pattern, label] of Object.entries(labels)) {
    if (!covered.includes(pattern)) throw new Error(`${pattern} is not covered by ${reading.id}`);
    if (!LABELS.includes(label)) throw new Error(`label ${label} of ${reading.id} ${pattern} must be one of ${LABELS.join(', ')}`);
  }
  const page = reading.page ?? null;
  const components = page ? Object.fromEntries(covered.map((p) => [p, labels[p] ?? null])) : null;
  return {
    confirmed: false,
    seen,
    base: reading.base,
    page,
    components,
    labelled: components ? Object.values(components).filter(Boolean).length : 0,
    ...(reading.note ? { note: reading.note } : {}),
  };
}

export function mergeCStableSite(draft, reading, opts) {
  if (draft.id !== reading.id) throw new Error(`reading for ${reading.id} cannot go into draft ${draft.id}`);
  if (draft.C_stable_site?.confirmed === true) throw new Error(`C_stable_site of ${draft.id} is confirmed; not overwriting`);
  return { ...draft, C_stable_site: buildCStableSite(reading, draft, opts) };
}
