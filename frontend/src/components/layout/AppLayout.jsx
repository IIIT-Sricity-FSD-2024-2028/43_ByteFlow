import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import NotificationBell from './NotificationBell';
import ChatUnreadBadge from './ChatUnreadBadge';
import TestDateBar from '../dev/TestDateBar';
import { useSelector } from 'react-redux';
import { selectTestDate } from '../../features/auth/selectors';
import { useAuth } from '../../features/auth/useAuth';
import './AppLayout.css';

// Pages that already show their own Logout in their header; showing the
// top-bar one there as well gave two Logout buttons on the same screen.
const PAGES_WITH_OWN_LOGOUT = new Set([
  '/farmer/dashboard',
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

// Dashboards that draw their own full-bleed header; the shell's top bar and
// sidebar would otherwise sit above them and squeeze the page into a column.
const PAGES_WITH_OWN_CHROME = new Set(['/worker/dashboard', '/supervisor/dashboard']);

// Pages whose own full-bleed header bar must touch the viewport edges. The app
// header/nav still render; only the main padding is dropped.
const PAGES_WITH_FULL_BLEED_MAIN = new Set(['/supervisor/crop-timelines']);

// Full-photo pages: the photo runs up behind a see-through header.
const PHOTO_PAGES = new Set(['/farmer/my-plans']);

// Roles that use the customer-facing Help & Support surface.
const CUSTOMER_SUPPORT_BASE = {
  Farmer: 'farmer',
  Worker: 'worker',
  Supervisor: 'supervisor',
};

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const testDate = useSelector(selectTestDate);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, '');
  const showLogout = !PAGES_WITH_OWN_LOGOUT.has(path);
  const bare = PAGES_WITH_OWN_CHROME.has(path);
  const fullBleedMain = PAGES_WITH_FULL_BLEED_MAIN.has(path);
  const isFarmerPage = path.startsWith('/farmer/');
  const isWorkerSchedule = path === '/worker/schedule';
  const initials = (user?.name || 'User')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  function handleLogout() {
    signOut();
    navigate('/login', { replace: true });
  }

  return (
    <div className={`app-shell${bare ? ' app-shell-bare' : ''}${isWorkerSchedule ? ' app-shell--worker-schedule' : ''}`}>
      <TestDateBar />
      {!bare && (
        <header className={`app-header${PHOTO_PAGES.has(path) ? ' app-header--over-photo' : ''}`}>
          <div className="app-brand">
            <span className="app-logo">BF</span>
            <span className="app-brand-name">FarmOps</span>
          </div>
          {user?.role === 'CustomerCareAgent' && (
            <button
              type="button"
              className="btn-secondary btn-small"
              onClick={() => navigate('/care/dashboard')}
            >
              Support Console
            </button>
          )}
          <div className="app-user">
            {CUSTOMER_SUPPORT_BASE[user?.role] && (
              <button
                type="button"
                className="btn-secondary btn-small"
                onClick={() => navigate(`/${CUSTOMER_SUPPORT_BASE[user.role]}/support`)}
              >
                Help &amp; Support
              </button>
            )}
            <ChatUnreadBadge />
            <NotificationBell />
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
      )}

      <div className="app-body">
        <main className={`app-main${fullBleedMain ? ' app-main-flush' : ''}`}>
          <Outlet key={testDate} />
        </main>
      </div>
    </div>
  );
}
