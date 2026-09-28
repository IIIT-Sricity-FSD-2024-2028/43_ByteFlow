import './LogoutButton.css';

export default function LogoutButton({ 
  onLogout, 
  variant = 'icon', 
  isLoading = false,
  showConfirm = true
}) {
  const handleClick = () => {
    if (isLoading) return;
    
    if (showConfirm && variant !== 'icon') {
      if (!window.confirm('Are you sure you want to logout?')) {
        return;
      }
    }
    
    onLogout();
  };

  if (variant === 'icon') {
    return (
      <button 
        className="btn-logout-icon"
        onClick={handleClick}
        disabled={isLoading}
        aria-label="Logout"
        title="Logout"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        {isLoading && <span className="spinner-mini" aria-hidden="true"></span>}
      </button>
    );
  }

  if (variant === 'text') {
    return (
      <button 
        className="btn-logout-text"
        onClick={handleClick}
        disabled={isLoading}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        <span>{isLoading ? 'Logging out...' : 'Logout'}</span>
        {isLoading && <span className="spinner-mini" aria-hidden="true"></span>}
      </button>
    );
  }

  return (
    <button 
      className="btn-logout-full"
      onClick={handleClick}
      disabled={isLoading}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
      <span>{isLoading ? 'Logging out...' : 'Logout'}</span>
      {isLoading && <span className="spinner-mini" aria-hidden="true"></span>}
    </button>
  );
}