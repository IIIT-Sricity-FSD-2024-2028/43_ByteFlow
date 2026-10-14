/**
 * RoleSelect — React port of frontend_V0/global/index.html (Farm Operations
 * Platform role-selection landing page). Presents the Farmer, Supervisor, and
 * Worker login entry points plus an admin button, all mapped to the React login
 * pages via onNavigate.
 */
import { showToast } from '../../components/feedback/Toast';
import './RoleSelect.css';

const ROLES = [
  {
    key: 'farmer',
    name: 'Farmer',
    desc: 'Manage farm & workers',
    target: 'farmer-login',
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
      </svg>
    ),
  },
  {
    key: 'supervisor',
    name: 'Supervisor',
    desc: 'Oversee operations',
    target: 'supervisor-login',
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    key: 'worker',
    name: 'Worker',
    desc: 'View tasks & attendance',
    target: 'worker-login',
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
];

export default function RoleSelect({ onNavigate }) {
  const go = (target) => onNavigate && onNavigate(target);

  return (
    <div className="role-select">
      <button
        className="admin-btn"
        title="Admin Login"
        onClick={() => go('admin-login')}
        aria-label="Admin Login"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      </button>

      <div className="landing-page">
        <div className="landing-logo">
          <svg viewBox="0 0 56 56" fill="none">
            <rect width="56" height="56" rx="12" fill="#DCFCE7" />
            <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <h1 className="landing-title">Farm Operations Platform</h1>
        <p className="landing-subtitle">
          Manage your farm efficiently with our comprehensive agricultural management system
        </p>

        <div className="role-selection">
          {ROLES.map((role) => (
            <button key={role.key} className="role-card" onClick={() => go(role.target)}>
              <div className={`role-icon ${role.key}`}>{role.icon}</div>
              <div className="role-name">{role.name}</div>
              <div className="role-desc">{role.desc}</div>
            </button>
          ))}
        </div>

        <div className="create-account">
          <button
            className="create-account-link"
            onClick={() => showToast('Registration is coming in a future iteration.', 'warning')}
          >
            Create an account
          </button>
        </div>

        <button className="back-home" onClick={() => go('getting-started')}>
          ← Back to Home
        </button>
      </div>
    </div>
  );
}