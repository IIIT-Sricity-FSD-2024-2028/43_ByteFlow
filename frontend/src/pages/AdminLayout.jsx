import React, { useState, useEffect } from 'react';
import { SidebarNavigation } from '../components';
import './AdminLayout.css';

const AdminLayout = ({ children, role, user }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useEffect(() => {
    const handlePathChange = () => {
      setCurrentPath(window.location.pathname);
      setIsMobileOpen(false);
    };

    window.addEventListener('popstate', handlePathChange);
    return () => window.removeEventListener('popstate', handlePathChange);
  }, []);

  const handleNavigate = (path) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
  };

  const toggleCollapse = () => {
    setIsCollapsed(prev => !prev);
  };

  const toggleMobile = () => {
    setIsMobileOpen(prev => !prev);
  };

  const sidebarClass = `sidebar ${isCollapsed ? 'collapsed' : ''} ${isMobileOpen ? 'open' : ''}`;

  return (
    <div className="admin-layout">
      <button
        className="mobile-menu-toggle"
        onClick={toggleMobile}
        aria-label={isMobileOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={isMobileOpen}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          {isMobileOpen ? (
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          ) : (
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="18" x2="21" y2="18" />
          )}
        </svg>
      </button>

      <SidebarNavigation
        role={role}
        currentPath={currentPath}
        onNavigate={handleNavigate}
        isCollapsed={isCollapsed}
        onToggleCollapse={toggleCollapse}
        user={user}
        className={sidebarClass}
      />

      <div className="sidebar-overlay" onClick={() => setIsMobileOpen(false)} aria-hidden="true" />

      <main className="main-content" style={{ marginLeft: isCollapsed ? '72px' : '260px' }}>
        <header className="top-header">
          <div className="header-left">
            <h1 className="page-title">Dashboard</h1>
          </div>
          <div className="header-right">
            <div className="user-menu">
              <div className="user-avatar-small">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <span className="user-name-small">{user?.name || 'User'}</span>
            </div>
          </div>
        </header>
        <div className="page-content">
          {children}
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;