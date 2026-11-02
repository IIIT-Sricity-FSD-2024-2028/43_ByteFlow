/**
 * Notification deep-link resolution.
 *
 * Historical rows can carry a route that belongs to another role: the first
 * task-cancel emitter sent workers to `/farmer/tasks`, and an attendance row
 * for a worker points at `/farmer/attendance`. Those rows are kept as-is for
 * auditability, so the link is resolved against the reader's role at click
 * time instead of rewriting history.
 *
 * Only known, equivalent destinations are remapped — anything else is
 * returned unchanged.
 */

const WORKER_LINKS = {
  '/farmer/tasks': '/worker/schedule',
  '/farmer/attendance': '/worker/attendance',
  '/farmer/issues': '/worker/issues',
  '/farmer/wages': '/worker/wages',
  '/farmer/dashboard': '/worker/dashboard',
};

const SUPERVISOR_PREFIX = {
  '/farmer/issues': '/supervisor/issues',
  '/farmer/dashboard': '/supervisor/dashboard',
};

export function resolveNotificationLink(link, role) {
  if (!link || typeof link !== 'string') return '/';
  const normalizedRole = String(role || '').toLowerCase();
  if (normalizedRole === 'worker') {
    return WORKER_LINKS[link] || link;
  }
  if (normalizedRole === 'supervisor') {
    return SUPERVISOR_PREFIX[link] || link;
  }
  return link;
}
