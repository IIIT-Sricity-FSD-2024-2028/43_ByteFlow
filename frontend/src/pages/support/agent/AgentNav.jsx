import { Link, useLocation } from 'react-router-dom';
import styles from './AgentNav.module.css';

/**
 * AgentNav — section navigation for the Customer Care Agent workstation.
 *
 * The shell (AppLayout) has no sidebar, so every agent page carries this nav.
 * `unassignedCount` is optional; the dashboard passes the real queue depth so
 * the agent can see outstanding work from any tab.
 *
 * Active state is computed here rather than by NavLink because a ticket
 * workspace (`/care/tickets/:id`) belongs to "My tickets" while
 * `/care/tickets/unassigned` belongs to "Unassigned".
 */
const ITEMS = [
  { to: '/care/dashboard', label: 'Overview', match: (path) => path === '/care/dashboard' },
  {
    to: '/care/tickets',
    label: 'My tickets',
    match: (path) => path === '/care/tickets' || /^\/care\/tickets\/\d+$/.test(path),
  },
  {
    to: '/care/tickets/unassigned',
    label: 'Unassigned',
    badgeKey: 'unassigned',
    match: (path) => path === '/care/tickets/unassigned',
  },
  { to: '/care/kb', label: 'Knowledge base', match: (path) => path === '/care/kb' },
  { to: '/care/profile', label: 'My performance', match: (path) => path === '/care/profile' },
];

export default function AgentNav({ unassignedCount = null }) {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, '') || '/';
  const count = Number(unassignedCount);

  return (
    <nav className={styles.nav} aria-label="Support workstation">
      <ul className={styles.list}>
        {ITEMS.map((item) => {
          const active = item.match(path);
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                className={`${styles.link} ${active ? styles.active : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <span>{item.label}</span>
                {item.badgeKey === 'unassigned' && Number.isFinite(count) && count > 0 ? (
                  <span className={styles.count} aria-label={`${count} unassigned`}>
                    {count > 99 ? '99+' : count}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
