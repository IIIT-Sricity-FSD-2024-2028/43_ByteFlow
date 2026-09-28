import './Sidebar.css';

export default function Sidebar({ 
  userRole, 
  activeItem, 
  onNavigate, 
  isCollapsed = false, 
  onToggleCollapse 
}) {
  const menuItems = {
    farmer: [
      { key: 'dashboard', label: 'Dashboard', icon: '🏠' },
      { key: 'fields', label: 'My Fields', icon: '🌾' },
      { key: 'workers', label: 'Workers', icon: '👥' },
      { key: 'tasks', label: 'Tasks', icon: '📋' },
      { key: 'inventory', label: 'Inventory', icon: '📦' },
      { key: 'harvest', label: 'Harvest', icon: '🚜' },
      { key: 'expenses', label: 'Expenses', icon: '💰' },
      { key: 'reports', label: 'Reports', icon: '📊' },
      { key: 'settings', label: 'Settings', icon: '⚙️' },
    ],
    supervisor: [
      { key: 'dashboard', label: 'Dashboard', icon: '🏠' },
      { key: 'attendance', label: 'Attendance', icon: '📅' },
      { key: 'tasks', label: 'Task Progress', icon: '📋' },
      { key: 'inspections', label: 'Field Inspections', icon: '🔍' },
      { key: 'workers', label: 'Worker Feedback', icon: '👥' },
      { key: 'materials', label: 'Material Requests', icon: '📦' },
      { key: 'reports', label: 'Reports', icon: '📊' },
    ],
    worker: [
      { key: 'dashboard', label: 'My Dashboard', icon: '🏠' },
      { key: 'attendance', label: 'Clock In/Out', icon: '⏰' },
      { key: 'tasks', label: 'My Tasks', icon: '📋' },
      { key: 'schedule', label: 'My Schedule', icon: '📅' },
      { key: 'payslips', label: 'Payslips', icon: '💰' },
    ],
    admin: [
      { key: 'dashboard', label: 'Dashboard', icon: '🏠' },
      { key: 'farms', label: 'Farm Management', icon: '🌾' },
      { key: 'users', label: 'User Management', icon: '👥' },
      { key: 'payroll', label: 'Payroll', icon: '💰' },
      { key: 'expenses', label: 'Expense Approval', icon: '🧾' },
      { key: 'reports', label: 'Reports', icon: '📊' },
      { key: 'settings', label: 'System Settings', icon: '⚙️' },
    ],
    verification_admin: [
      { key: 'dashboard', label: 'Dashboard', icon: '🏠' },
      { key: 'payroll', label: 'Payroll Runs', icon: '💰' },
      { key: 'expenses', label: 'Expense Verification', icon: '🧾' },
      { key: 'attendance', label: 'Attendance Audit', icon: '📅' },
      { key: 'reports', label: 'Financial Reports', icon: '📊' },
    ],
    operations_admin: [
      { key: 'dashboard', label: 'Dashboard', icon: '🏠' },
      { key: 'farms', label: 'Farm Operations', icon: '🌾' },
      { key: 'compliance', label: 'Compliance', icon: '✅' },
      { key: 'schedules', label: 'Shift Schedules', icon: '📅' },
      { key: 'reports', label: 'Operational Reports', icon: '📊' },
    ],
  };

  const items = menuItems[userRole] || menuItems.farmer;

  return (
    <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        {!isCollapsed && (
          <div className="logo">
            <span className="logo-icon">🌾</span>
            <span className="logo-text">ByteFlow</span>
          </div>
        )}
        <button 
          className="collapse-toggle" 
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {isCollapsed ? (
              <path d="M9 18l6-6-6-6" />
            ) : (
              <path d="M15 18l-6-6 6-6" />
            )}
          </svg>
        </button>
      </div>
      
      <nav className="sidebar-nav" role="navigation" aria-label="Main navigation">
        <ul className="nav-list">
          {items.map((item) => (
            <li key={item.key}>
              <button
                className={`nav-item ${activeItem === item.key ? 'active' : ''}`}
                onClick={() => onNavigate(item.key)}
                title={isCollapsed ? item.label : ''}
              >
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {!isCollapsed && <span className="nav-label">{item.label}</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      
      <div className="sidebar-footer">
        {!isCollapsed && (
          <div className="user-info">
            <div className="user-avatar">👤</div>
            <div className="user-details">
              <span className="user-name">John Farmer</span>
              <span className="user-role">{userRole}</span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}