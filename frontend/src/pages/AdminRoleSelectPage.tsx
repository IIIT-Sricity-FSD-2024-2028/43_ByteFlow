import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdminRole, ROLE_LOGIN_MAP, ROLE_THEMES, ROLE_DISPLAY_NAMES } from '../../types/auth';
import { Button } from '../../components/ui/Button';
import './AdminRoleSelectPage.css';

interface AdminRoleCardProps {
  role: AdminRole;
  onSelect: (role: AdminRole) => void;
}

function AdminRoleCard({ role, onSelect }: AdminRoleCardProps) {
  const theme = ROLE_THEMES[role];
  const displayName = ROLE_DISPLAY_NAMES[role];
  const descriptions: Record<AdminRole, string> = {
    TechnicalAdmin: 'System errors & diagnostics',
    SupervisorVerificationAdmin: 'Approve supervisors',
    OperationsAdmin: 'Manage operations',
    Superuser: 'Full system access',
    Admin3: 'User management',
  };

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
      <div
        className="admin-role-icon"
        style={{ backgroundColor: theme.primaryLight, color: theme.primaryColor } as React.CSSProperties}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          style={{ stroke: theme.primaryColor } as React.CSSProperties}
        >
          {theme.iconPaths.map((path, i) => (
            <path key={i} d={path} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </svg>
      </div>
      <div className="admin-role-name">{displayName}</div>
      <div className="admin-role-desc">{descriptions[role]}</div>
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
      <div className="admin-role-logo">
        <svg width="80" height="80" viewBox="0 0 56 56" fill="none">
          <rect width="56" height="56" rx="12" fill="#DCFCE7"/>
          <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round"/>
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