import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './AdminRoleSelectPage.css';

const ROLE_LOGIN_MAP = {
  TechnicalAdmin: '/login/tech',
  SupervisorVerificationAdmin: '/login/verification',
  OperationsAdmin: '/login/ops',
  Superuser: '/login/super-admin',
};

const ROLE_TO_PATH_KEY = {
  TechnicalAdmin: 'technical-admin-login',
  SupervisorVerificationAdmin: 'verification-admin-login',
  OperationsAdmin: 'operations-admin-login',
  Superuser: 'super-admin-login',
};

export default function AdminRoleSelectPage({ onNavigate }) {
  const navigate = useNavigate();

  useEffect(() => {
    sessionStorage.removeItem('selectedAdminRole');
    return () => {
      sessionStorage.removeItem('selectedAdminRole');
    };
  }, []);

  function selectRole(role) {
    sessionStorage.setItem('selectedAdminRole', role);
    const key = ROLE_TO_PATH_KEY[role];
    const loginUrl = ROLE_LOGIN_MAP[role];
    if (onNavigate && key) {
      onNavigate(key);
    } else if (loginUrl) {
      navigate(loginUrl);
    }
  }

  function handleBack(e) {
    e.preventDefault();
    if (onNavigate) {
      onNavigate('role-select');
    } else {
      navigate('/select-role');
    }
  }

  return (
    <div className="admin-role-page">
      <div className="admin-role-logo">
        <svg viewBox="0 0 56 56" fill="none">
          <rect width="56" height="56" rx="12" fill="#DCFCE7" />
          <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      <h1 className="admin-role-title">Select Admin Role</h1>
      <p className="admin-role-subtitle">Choose your administrative role to continue</p>

      <div className="admin-role-grid">
        <div className="admin-role-card" onClick={() => selectRole('TechnicalAdmin')}>
          <div className="admin-role-icon technical">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
          <div className="admin-role-name">Technical Admin</div>
          <div className="admin-role-desc">System errors &amp; diagnostics</div>
        </div>

        <div className="admin-role-card" onClick={() => selectRole('SupervisorVerificationAdmin')}>
          <div className="admin-role-icon verification">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 12l2 2 4-4" />
              <path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" />
            </svg>
          </div>
          <div className="admin-role-name">Verification Admin</div>
          <div className="admin-role-desc">Approve supervisors</div>
        </div>

        <div className="admin-role-card" onClick={() => selectRole('OperationsAdmin')}>
          <div className="admin-role-icon operations">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
          </div>
          <div className="admin-role-name">Operations Admin</div>
          <div className="admin-role-desc">Manage operations</div>
        </div>

        <div className="admin-role-card" onClick={() => selectRole('Superuser')}>
          <div className="admin-role-icon super">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
          </div>
          <div className="admin-role-name">Super Admin</div>
          <div className="admin-role-desc">Full system access</div>
        </div>
      </div>

      <div className="back-link">
        <a href="/select-role" onClick={handleBack}>← Back to Home</a>
      </div>
    </div>
  );
}
