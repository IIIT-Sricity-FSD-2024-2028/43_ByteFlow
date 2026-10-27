const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

export function asWarningList(value, keys = []) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  for (const key of [...keys, 'items', 'data', 'results']) {
    if (Array.isArray(value[key])) return value[key];
  }
  for (const key of [...keys, 'data', 'results']) {
    if (value[key] && typeof value[key] === 'object') {
      const nested = asWarningList(value[key], keys);
      if (nested.length) return nested;
    }
  }
  return [];
}

export function buildFarmWarnings({ issues = [], resources = [] } = {}) {
  issues = asWarningList(issues, ['issues']);
  resources = asWarningList(resources, ['resources']);
  const issueWarnings = issues
    .filter((issue) => !['resolved', 'closed'].includes(String(issue.status || '').toLowerCase()))
    .map((issue) => {
      const priority = ['high', 'medium', 'low'].includes(String(issue.priority || '').toLowerCase())
        ? String(issue.priority).toLowerCase()
        : 'medium';
      return {
        ...issue,
        id: `issue-${issue.id}`,
        sourceId: issue.id,
        source: 'issue',
        title: issue.title || 'Farm issue',
        desc: issue.description || 'Needs attention',
        description: issue.description || 'Needs attention',
        priority,
        category: issue.category || 'Farm Issue',
        location: issue.location || 'Farm',
        createdAt: issue.createdAt,
        updatedAt: issue.updatedAt,
        history: issue.history || [],
        actions: [],
      };
    });

  const resourceWarnings = resources.flatMap((resource) => {
    const quantity = Number(resource.quantity);
    const threshold = Number(resource.threshold);
    const status = String(resource.status || '').toLowerCase();
    const isLow = ['low', 'out', 'poor'].includes(status)
      || (Number.isFinite(quantity) && Number.isFinite(threshold) && quantity <= threshold);
    if (!isLow) return [];

    const outOfStock = quantity <= 0 || status === 'out';
    const description = `Stock: ${resource.quantity ?? 'Unknown'} ${resource.unit || ''} · Threshold: ${resource.threshold ?? 0} ${resource.unit || ''}`.trim();
    return [{
      id: `resource-${resource.id}`,
      sourceId: resource.id,
      source: 'resource',
      title: `${resource.name || 'Resource'} is ${outOfStock ? 'out of' : 'low in'} stock`,
      desc: description,
      description,
      priority: outOfStock ? 'high' : 'medium',
      category: 'Resource Management',
      location: resource.location || resource.storageLocation || 'Farm storage',
      status: 'active',
      createdAt: resource.createdAt,
      updatedAt: resource.updatedAt,
      history: [],
      actions: [],
    }];
  });

  return [...issueWarnings, ...resourceWarnings].sort((a, b) =>
    (PRIORITY_ORDER[a.priority] ?? 3) - (PRIORITY_ORDER[b.priority] ?? 3)
    || new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0),
  );
}
