import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import './SidebarNavigation.css';

const SidebarNavigation = ({
  role,
  currentPath,
  onNavigate,
  isCollapsed,
  onToggleCollapse,
  user
}) => {
  const [expandedMenus, setExpandedMenus] = useState({});

  const menuConfig = {
    superadmin: [
      { label: 'Dashboard', icon: 'dashboard', path: '/superadmin/dashboard' },
      { 
        label: 'User Management', 
        icon: 'users', 
        path: '/superadmin/users',
        children: [
          { label: 'All Users', path: '/superadmin/users' },
          { label: 'Admin Accounts', path: '/superadmin/admins' },
          { label: 'Roles & Permissions', path: '/superadmin/permissions' }
        ]
      },
      { 
        label: 'System', 
        icon: 'settings', 
        path: '/superadmin/system',
        children: [
          { label: 'Audit Logs', path: '/superadmin/audit-logs' },
          { label: 'Escalations', path: '/superadmin/escalations' },
          { label: 'System Settings', path: '/superadmin/settings' }
        ]
      },
      { label: 'Payments', icon: 'payment', path: '/superadmin/payments' },
      { label: 'Farms', icon: 'farm', path: '/superadmin/farms' }
    ],
    admin: [
      { label: 'Dashboard', icon: 'dashboard', path: '/admin/dashboard' },
      { 
        label: 'Management', 
        icon: 'management', 
        path: '/admin/management',
        children: [
          { label: 'Complaints', path: '/admin/complaints' },
          { label: 'User Management', path: '/admin/users' },
          { label: 'Roles & Permissions', path: '/admin/roles-permissions' },
          { label: 'Audit Logs', path: '/admin/audit-logs' }
        ]
      },
      { 
        label: 'Approvals', 
        icon: 'approval', 
        path: '/admin/approvals',
        children: [
          { label: 'Account Approvals', path: '/admin/account-approvals' },
          { label: 'Supervisor Verification', path: '/admin/supervisor-verification' }
        ]
      }
    ],
    admin3: [
      { label: 'Dashboard', icon: 'dashboard', path: '/admin3/dashboard' },
      { label: 'User Management', icon: 'users', path: '/admin3/users' }
    ],
    verificationadmin: [
      { label: 'Dashboard', icon: 'dashboard', path: '/verification/dashboard' },
      { 
        label: 'Payroll', 
        icon: 'payroll', 
        path: '/verification/payroll',
        children: [
          { label: 'Payroll Runs', path: '/verification/payroll/runs' },
          { label: 'Worker Hours', path: '/verification/payroll/hours' },
          { label: 'Payslips', path: '/verification/payroll/payslips' }
        ]
      },
      { 
        label: 'Expenses', 
        icon: 'expense', 
        path: '/verification/expenses',
        children: [
          { label: 'Approval Queue', path: '/verification/expenses/queue' },
          { label: 'Approved', path: '/verification/expenses/approved' },
          { label: 'Rejected', path: '/verification/expenses/rejected' }
        ]
      },
      { 
        label: 'Finance', 
        icon: 'finance', 
        path: '/verification/finance',
        children: [
          { label: 'Invoices', path: '/verification/finance/invoices' },
          { label: 'Payments Received', path: '/verification/finance/payments' },
          { label: 'Reports', path: '/verification/finance/reports' }
        ]
      }
    ],
    operationsadmin: [
      { label: 'Dashboard', icon: 'dashboard', path: '/operations/dashboard' },
      { 
        label: 'Farms', 
        icon: 'farm', 
        path: '/operations/farms',
        children: [
          { label: 'All Farms', path: '/operations/farms' },
          { label: 'Fields & Zones', path: '/operations/farms/fields' },
          { label: 'Compliance', path: '/operations/farms/compliance' }
        ]
      },
      { 
        label: 'Workers', 
        icon: 'workers', 
        path: '/operations/workers',
        children: [
          { label: 'Worker Roster', path: '/operations/workers/roster' },
          { label: 'Shift Templates', path: '/operations/workers/shifts' },
          { label: 'Assignments', path: '/operations/workers/assignments' }
        ]
      },
      { 
        label: 'Resources', 
        icon: 'resources', 
        path: '/operations/resources',
        children: [
          { label: 'Inventory', path: '/operations/resources/inventory' },
          { label: 'Marketplace', path: '/operations/resources/marketplace' }
        ]
      }
    ],
    technicaladmin: [
      { label: 'Dashboard', icon: 'dashboard', path: '/technical/dashboard' },
      { 
        label: 'User Management', 
        icon: 'users', 
        path: '/technical/users',
        children: [
          { label: 'Roles & Permissions', path: '/technical/roles-permissions' },
          { label: 'SSO Configuration', path: '/technical/sso' },
          { label: 'API Keys', path: '/technical/api-keys' }
        ]
      },
      { 
        label: 'System', 
        icon: 'system', 
        path: '/technical/system',
        children: [
          { label: 'Integrations', path: '/technical/integrations' },
          { label: 'Feature Flags', path: '/technical/feature-flags' },
          { label: 'Notification Templates', path: '/technical/notifications' },
          { label: 'Theme & Branding', path: '/technical/theme' }
        ]
      },
      { 
        label: 'Monitoring', 
        icon: 'monitoring', 
        path: '/technical/monitoring',
        children: [
          { label: 'Audit Logs', path: '/technical/audit-logs' },
          { label: 'System Health', path: '/technical/health' },
          { label: 'License & Usage', path: '/technical/license' }
        ]
      }
    ]
  };

  const getMenuItems = () => {
    return menuConfig[role] || menuConfig.admin;
  };

  const toggleMenu = (menuLabel) => {
    setExpandedMenus(prev => ({
      ...prev,
      [menuLabel]: !prev[menuLabel]
    }));
  };

  const isMenuExpanded = (menuLabel) => {
    return expandedMenus[menuLabel] === true;
  };

  const isActive = (path) => {
    return currentPath === path || currentPath.startsWith(path + '/');
  };

  const isChildActive = (children) => {
    return children.some(child => isActive(child.path));
  };

  const MenuIcon = ({ name, size = 20 }) => {
    const icons = {
      dashboard: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
        </svg>
      ),
      users: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
      settings: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      ),
      payment: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      ),
      farm: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      ),
      management: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      ),
      approval: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      ),
      payroll: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      ),
      expense: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      ),
      finance: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      ),
      workers: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="8.5" cy="7" r="4" />
          <line x1="20" y1="8" x2="20" y2="14" />
          <line x1="23" y1="11" x2="17" y2="11" />
        </svg>
      ),
      resources: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
      ),
      system: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      ),
      monitoring: (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      )
    };
    return icons[name] || icons.dashboard;
  };

  const ChevronIcon = ({ isExpanded }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}>
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );

  const menuItems = getMenuItems();

  return (
    <aside 
      className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}
      role="navigation"
      aria-label="Main navigation"
    >
      <div className="sidebar-header">
        {!isCollapsed && (
          <div className="sidebar-brand">
            <svg viewBox="0 0 32 32" fill="none" width="32" height="32" className="brand-icon">
              <rect width="32" height="32" rx="6" fill="#266210" />
              <path d="M16 6L18.5 11L24 12L20 16L21 22L16 19L11 22L12 16L8 12L13.5 11L16 6Z" fill="white" />
            </svg>
            <span className="brand-text">FarmOps</span>
          </div>
        )}
        <button
          className="collapse-toggle"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!isCollapsed}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {isCollapsed ? (
              <polyline points="9 18 15 12 9 6" />
            ) : (
              <polyline points="15 18 9 12 15 6" />
            )}
          </svg>
        </button>
      </div>

      <nav className="sidebar-nav">
        <ul className="nav-menu" role="list">
          {menuItems.map((item, index) => (
            <li key={`${item.label}-${index}`} className="nav-item">
              {item.children ? (
                <>
                  <button
                    className={`nav-link ${isMenuExpanded(item.label) ? 'expanded' : ''} ${isChildActive(item.children) ? 'active' : ''}`}
                    onClick={() => toggleMenu(item.label)}
                    aria-expanded={isMenuExpanded(item.label)}
                    aria-controls={`submenu-${item.label}`}
                  >
                    <MenuIcon name={item.icon} />
                    {!isCollapsed && <span className="nav-label">{item.label}</span>}
                    {!isCollapsed && <ChevronIcon isExpanded={isMenuExpanded(item.label)} />}
                  </button>
                  {!isCollapsed && isMenuExpanded(item.label) && (
                    <ul id={`submenu-${item.label}`} className="submenu" role="list">
                      {item.children.map((child, childIndex) => (
                        <li key={`${child.path}-${childIndex}`}>
                          <button
                            className={`nav-link submenu-item ${isActive(child.path) ? 'active' : ''}`}
                            onClick={() => onNavigate(child.path)}
                          >
                            {child.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <button
                  className={`nav-link ${isActive(item.path) ? 'active' : ''}`}
                  onClick={() => onNavigate(item.path)}
                  aria-current={isActive(item.path) ? 'page' : undefined}
                >
                  <MenuIcon name={item.icon} />
                  {!isCollapsed && <span className="nav-label">{item.label}</span>}
                </button>
              )}
            </li>
          ))}
        </ul>
      </nav>

      {!isCollapsed && user && (
        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">
              {user.name?.charAt(0).toUpperCase() || user.role?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="user-details">
              <span className="user-name">{user.name || 'User'}</span>
              <span className="user-role">{user.role}</span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};

SidebarNavigation.propTypes = {
  role: PropTypes.oneOf([
    'superadmin',
    'admin',
    'admin3',
    'verificationadmin',
    'operationsadmin',
    'technicaladmin'
  ]).isRequired,
  currentPath: PropTypes.string.isRequired,
  onNavigate: PropTypes.func.isRequired,
  isCollapsed: PropTypes.bool,
  onToggleCollapse: PropTypes.func,
  user: PropTypes.shape({
    name: PropTypes.string,
    role: PropTypes.string
  })
};

SidebarNavigation.defaultProps = {
  isCollapsed: false,
  onToggleCollapse: () => {},
  user: null
};

export default SidebarNavigation;