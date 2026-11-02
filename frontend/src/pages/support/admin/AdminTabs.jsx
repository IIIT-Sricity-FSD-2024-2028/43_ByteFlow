import { Link, useLocation } from 'react-router-dom';
import styles from './adminSupport.module.css';

/**
 * AdminTabs — the support-management section nav.
 *
 * The admin console shell has no sidebar, so every screen renders this strip.
 * Items are real routes registered by the orchestrator (never build a tab for a
 * page that does not exist).
 */
const TABS = [
  { to: '/admin/support', label: 'Overview', end: true },
  { to: '/admin/support/tickets', label: 'Tickets' },
  { to: '/admin/support/agents', label: 'Agents' },
  { to: '/admin/support/categories', label: 'Categories' },
  { to: '/admin/support/sla', label: 'SLA & settings' },
  { to: '/admin/support/analytics', label: 'Analytics' },
  { to: '/admin/support/kb', label: 'Knowledge base' },
];

export default function AdminTabs() {
  const { pathname } = useLocation();
  const current = pathname.replace(/\/+$/, '') || '/';

  return (
    <nav className={styles.tabs} aria-label="Support management">
      {TABS.map((tab) => {
        const active = tab.end ? current === tab.to : current === tab.to || current.startsWith(`${tab.to}/`);
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={`${styles.tab} ${active ? styles.tabActive : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

export { TABS as ADMIN_TABS };
