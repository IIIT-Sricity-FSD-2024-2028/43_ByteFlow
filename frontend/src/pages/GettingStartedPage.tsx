import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './GettingStartedPage.css';

interface RoleCardProps {
  icon: React.ReactNode;
  name: string;
  description: string;
  backgroundColor: string;
  iconColor: string;
  onClick: () => void;
}

function RoleCard({ icon, name, description, backgroundColor, iconColor, onClick }: RoleCardProps) {
  return (
    <article
      className="role-card"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      style={{ '--role-icon-bg': backgroundColor, '--role-icon-color': iconColor } as React.CSSProperties}
    >
      <div className="role-icon" style={{ backgroundColor, color: iconColor }} aria-hidden="true">
        {icon}
      </div>
      <h3 className="role-name">{name}</h3>
      <p className="role-desc">{description}</p>
    </article>
  );
}

export default function GettingStartedPage() {
  const navigate = useNavigate();

  const handleFarmerClick = () => navigate('/auth/farmer-login');
  const handleSupervisorClick = () => navigate('/auth/supervisor-login');
  const handleWorkerClick = () => navigate('/auth/worker-login');
  const handleAdminClick = () => navigate('/auth/admin-role-select');
  const handleRegisterClick = () => navigate('/auth/register');

  return (
    <div className="landing-page">
      <button
        className="admin-btn"
        onClick={handleAdminClick}
        aria-label="Admin Login"
        title="Admin Login"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      </button>

      <main className="landing-content" role="main">
        <div className="landing-logo" aria-hidden="true">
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

        <h1 className="landing-title">Farm Operations Platform</h1>
        <p className="landing-subtitle">
          Manage your farm efficiently with our comprehensive agricultural management system
        </p>

        <div className="role-selection" role="list" aria-label="User roles">
          <RoleCard
            icon={
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            }
            name="Farmer"
            description="Manage farm & workers"
            backgroundColor="#DCFCE7"
            iconColor="#15803D"
            onClick={handleFarmerClick}
          />

          <RoleCard
            icon={
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            }
            name="Supervisor"
            description="Oversee operations"
            backgroundColor="#E0E7FF"
            iconColor="#4F46E5"
            onClick={handleSupervisorClick}
          />

          <RoleCard
            icon={
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            }
            name="Worker"
            description="View tasks & attendance"
            backgroundColor="#FEF3C7"
            iconColor="#D97706"
            onClick={handleWorkerClick}
          />
        </div>

        <div className="register-link">
          <Link to="/auth/register" onClick={(e) => { e.preventDefault(); handleRegisterClick(); }}>
            Create an account
          </Link>
        </div>
      </main>
    </div>
  );
}