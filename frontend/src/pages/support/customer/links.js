/**
 * Every Help & Support link is derived from the role base the router passes in
 * (`/farmer`, `/worker` or `/supervisor`) so the three areas can never drift.
 */
const VALID_BASES = ['/farmer', '/worker', '/supervisor'];

export function supportLinks(roleBase) {
  const safeBase = VALID_BASES.includes(roleBase) ? roleBase : '/farmer';
  const base = `${safeBase}/support`;
  return {
    base,
    home: base,
    dashboard: `${safeBase}/dashboard`,
    create: `${base}/new`,
    createWithCategory: (categoryId) =>
      categoryId ? `${base}/new?categoryId=${encodeURIComponent(String(categoryId))}` : `${base}/new`,
    tickets: `${base}/tickets`,
    ticket: (id) => `${base}/tickets/${encodeURIComponent(String(id))}`,
    kb: `${base}/kb`,
    kbSearch: (q) => `${base}/kb${q ? `?q=${encodeURIComponent(String(q))}` : ''}`,
    kbCategory: (categoryId) =>
      categoryId ? `${base}/kb?categoryId=${encodeURIComponent(String(categoryId))}` : `${base}/kb`,
    article: (slug) => `${base}/kb/${encodeURIComponent(String(slug || ''))}`,
  };
}

export default supportLinks;
