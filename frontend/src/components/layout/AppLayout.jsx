import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { ROLES } from '../../routes/roles';
import './AppLayout.css';

const NAV_BY_ROLE = {
  [ROLES.WORKER]: [
    { to: '/worker/dashboard', label: 'Dashboard' },
    { to: '/worker/schedule', label: 'My Schedule' },
    { to: '/worker/attendance', label: 'Attendance' },
    { to: '/worker/leave', label: 'Apply for Leave' },
    { to: '/worker/wages', label: 'My Wages' },
    { to: '/worker/issues', label: 'My Issues' },
    { to: '/worker/requests', label: 'Requests' },
    { to: '/worker/find-farmer', label: 'Find a Farmer' },
  ],
};

// Pages that already show their own Logout in their header; showing the
// top-bar one there as well gave two Logout buttons on the same screen.
const PAGES_WITH_OWN_LOGOUT = new Set([
  '/admin/super',
  '/admin/dashboard',
  '/admin/super/accounts',
  '/admin/super/users',
  '/admin/super/permissions',
  '/admin/super/audit',
  '/admin/super/escalations',
  '/admin/super/payment-records',
  '/admin/users',
  '/admin/management',
  '/admin/roles-permissions',
  '/admin/audit-logs',
  '/operations/dashboard',
  '/ops/dashboard',
  '/admin/operations',
  '/technical/dashboard',
  '/tech/dashboard',
  '/admin/technical',
  '/verification/dashboard',
  '/admin/verification',
  '/admin3/dashboard',
  '/admin/admin3',
  '/supervisor/dashboard',
  '/supervisor/verification',
]);

// Full-photo pages: the photo runs up behind a see-through header.
const PHOTO_PAGES = new Set(['/farmer/my-plans']);

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const normalizedPath = pathname.replace(/\/+$/, '');
  const showLogout = !PAGES_WITH_OWN_LOGOUT.has(normalizedPath);
  const isFarmerPage = normalizedPath.startsWith('/farmer/');
  const items = NAV_BY_ROLE[user?.role] || [];
  const initials = (user?.name || 'User')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  function handleLogout() {
    signOut();
    navigate('/select-role', { replace: true });
  }

  return (
    <div className="app-shell">
      <header className={`app-header${PHOTO_PAGES.has(pathname.replace(/\/+$/, '')) ? ' app-header--over-photo' : ''}`}>
        <div className="app-brand">
          <span className="app-logo">BF</span>
          <span className="app-brand-name">FarmOps</span>
        </div>
        <div className="app-user">
          <div className="app-avatar">{initials}</div>
          <div className="app-user-info">
            <span className="app-user-name">{user?.name || 'User'}</span>
            <span className="app-user-role">{user?.role}</span>
          </div>
          {showLogout && (
            <button
              type="button"
              className={`btn-secondary btn-small${isFarmerPage ? ' farmer-page-logout' : ''}`}
              onClick={handleLogout}
            >
              Logout
            </button>
          )}
        </div>
      </header>

      <div className={`app-body${items.length > 0 ? ' has-nav' : ''}`}>
        {items.length > 0 && (
          <nav className="app-nav">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `app-nav-link${isActive ? ' active' : ''}`}
                end={item.end}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
        <main className="app-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
