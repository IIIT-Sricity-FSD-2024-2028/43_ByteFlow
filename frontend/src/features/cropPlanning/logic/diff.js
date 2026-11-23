// Differences between two timeline versions, matched by activity id.

const FIELDS = [
  ['title', 'Title'],
  ['start', 'Start'],
  ['end', 'End'],
  ['estimatedCost', 'Cost'],
  ['description', 'Description'],
  ['resources', 'Resources'],
  ['actions', 'Actions'],
];

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** [{ id, title, change: 'added'|'removed'|'changed', fields: [{ field, label, before, after }] }] */
export function diffActivities(before = [], after = []) {
  const old = new Map(before.map((a) => [a.id, a]));
  const now = new Map(after.map((a) => [a.id, a]));
  const out = [];
  for (const a of after) {
    const prev = old.get(a.id);
    if (!prev) {
      out.push({ id: a.id, title: a.title, change: 'added', fields: [] });
      continue;
    }
    const fields = FIELDS.filter(([f]) => !same(prev[f], a[f])).map(([field, label]) => ({ field, label, before: prev[field], after: a[field] }));
    if (fields.length) out.push({ id: a.id, title: a.title, change: 'changed', fields });
  }
  for (const a of before) if (!now.has(a.id)) out.push({ id: a.id, title: a.title, change: 'removed', fields: [] });
  return out;
}

/** Field names that changed per activity id, for highlighting table cells. */
export function changedFields(before = [], after = []) {
  const map = {};
  for (const d of diffActivities(before, after)) map[d.id] = d.change === 'changed' ? d.fields.map((f) => f.field) : [d.change];
  return map;
}
