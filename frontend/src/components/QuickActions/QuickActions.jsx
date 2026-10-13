import './QuickActions.css';

export default function QuickActions({ onNavigate }) {
  const actions = [
    { 
      key: 'view-schedule', 
      label: 'View My Schedule',
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
          <line x1="16" y1="2" x2="16" y2="6"/>
          <line x1="8" y1="2" x2="8" y2="6"/>
          <line x1="3" y1="10" x2="21" y2="10"/>
          <line x1="10" y1="14" x2="10" y2="18"/>
          <line x1="14" y1="14" x2="14" y2="18"/>
        </svg>
      ),
      navigateTo: 'my-schedule'
    },
    { 
      key: 'attendance', 
      label: 'Attendance',
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/>
        </svg>
      ),
      navigateTo: 'worker-attendance'
    },
    { 
      key: 'report-issue', 
      label: 'Report Issue',
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
      ),
      navigateTo: 'report-new-issue-worker'
    },
    { 
      key: 'my-wages', 
      label: 'My Wages',
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2-1.343-2-3-2z"/>
          <path d="M12 2a10 10 0 0 0-10 10v5a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5A10 10 0 0 0 12 2z"/>
        </svg>
      ),
      navigateTo: 'worker-wages'
    }
  ];

  return (
    <div className="quick-actions-card">
      <div className="quick-actions-header">
        <h3>Quick Actions</h3>
      </div>
      <div className="quick-actions-grid">
        {actions.map((action) => (
          <button
            key={action.key}
            className="quick-action-btn"
            onClick={() => onNavigate && onNavigate(action.navigateTo)}
          >
            <span className="quick-action-icon" aria-hidden="true">
              {action.icon}
            </span>
            <span className="quick-action-label">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}