import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdminRole, ROLE_LOGIN_MAP, ROLE_DISPLAY_NAMES } from '../types/auth';
import './AdminRoleSelectPage.css';

interface AdminRoleCardProps {
  role: AdminRole;
  onSelect: (role: AdminRole) => void;
}

const ROLE_ICONS: Record<AdminRole, React.ReactNode> = {
  TechnicalAdmin: (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  SupervisorVerificationAdmin: (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M9 12l2 2 4-4" />
      <path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" />
    </svg>
  ),
  OperationsAdmin: (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
    </svg>
  ),
  Superuser: (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  ),
  Admin3: (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 2L2 7l10 5 10-5-10-5z" />
      <path d="M2 17l10 5 10-5" />
      <path d="M2 12l10 5 10-5" />
    </svg>
  ),
};

const ROLE_ICON_CLASSES: Record<AdminRole, string> = {
  TechnicalAdmin: 'technical',
  SupervisorVerificationAdmin: 'verification',
  OperationsAdmin: 'operations',
  Superuser: 'super',
  Admin3: 'super',
};

const ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  TechnicalAdmin: 'System errors & diagnostics',
  SupervisorVerificationAdmin: 'Approve supervisors',
  OperationsAdmin: 'Manage operations',
  Superuser: 'Full system access',
  Admin3: 'User management',
};

function AdminRoleCard({ role, onSelect }: AdminRoleCardProps) {
  const iconClass = ROLE_ICON_CLASSES[role];
  const displayName = ROLE_DISPLAY_NAMES[role];
  const description = ROLE_DESCRIPTIONS[role];

  return (
    <article
      className="admin-role-card"
      onClick={() => onSelect(role)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(role);
        }
      }}
    >
      <div className={`admin-role-icon ${iconClass}`} aria-hidden="true">
        {ROLE_ICONS[role]}
      </div>
      <div className="admin-role-name">{displayName}</div>
      <div className="admin-role-desc">{description}</div>
    </article>
  );
}

export default function AdminRoleSelectPage() {
  const navigate = useNavigate();

  const roles: AdminRole[] = [
    'TechnicalAdmin',
    'SupervisorVerificationAdmin',
    'OperationsAdmin',
    'Superuser',
  ];

  const handleSelectRole = (role: AdminRole) => {
    const loginPath = ROLE_LOGIN_MAP[role];
    if (loginPath) {
      navigate(loginPath);
    }
  };

  return (
    <div className="admin-role-page">
      <div className="admin-role-logo" aria-hidden="true">
        <svg viewBox="0 0 56 56" fill="none" width="80" height="80">
          <rect width="56" height="56" rx="12" fill="#DCFCE7" />
          <path
            d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10"
            stroke="#008236"
            strokeWidth="2.67"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <h1 className="admin-role-title">Select Admin Role</h1>
      <p className="admin-role-subtitle">Choose your administrative role to continue</p>

      <div className="admin-role-grid" role="list" aria-label="Admin roles">
        {roles.map((role) => (
          <AdminRoleCard
            key={role}
            role={role}
            onSelect={handleSelectRole}
          />
        ))}
      </div>

      <div className="back-link">
        <Link to="/" className="back-link__anchor">
          ← Back to Home
        </Link>
      </div>
    </div>
  );
}