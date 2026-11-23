import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Toast, useLogout, usePage } from '../../features/superAdmin/pages';
import { selectPermissions, selectUi } from '../../features/superAdmin/selectors';
import {
  ACCESS_LEVELS,
  ALL_MODULES,
  ROLES,
  cyclePermission,
  fetchPermissions,
  savePermissions,
} from '../../features/superAdmin/slices/permissionsSlice';
import { setFilter, showToast } from '../../features/superAdmin/slices/uiSlice';
import './SuperAdminPermissions.css';
import './superAdminShared.css';

// ── Permission Levels ──────────────────────────────────────────
// Access levels: none, view, create, edit, delete, full

const ACCESS_LABELS = {
  none:   { label: 'No Access', color: '#E5E7EB', textColor: '#9CA3AF', icon: '—' },
  view:   { label: 'View',      color: '#DBEAFE', textColor: '#1D4ED8', icon: '👁' },
  create: { label: 'Create',    color: '#D1FAE5', textColor: '#059669', icon: '➕' },
  edit:   { label: 'Edit',      color: '#FEF3C7', textColor: '#92400E', icon: '✏️' },
  delete: { label: 'Delete',    color: '#FEE2E2', textColor: '#DC2626', icon: '🗑' },
  full:   { label: 'Full',      color: '#D1FAE5', textColor: '#065F46', icon: '✅' },
};

// The Super Admin always has full access (fixed); the API rejects changes to that row.
const isLocked = (role) => role === 'Superuser';

// All data on this page is read with useSelector and changed by thunks.
export default function SuperAdminPermissions() {
  const dispatch = useDispatch();
  const logout = useLogout();
  const { matrix, pending: pendingChanges, status, error, saving } = useSelector(selectPermissions);
  const { module: moduleFilter, role: roleFilter } = useSelector(selectUi).filters.permissions;
  usePage('permissions', (d) => d(fetchPermissions()));
  const loading = status === 'idle' || status === 'loading';
  const loadError = status === 'error' ? error : null;
  const denied = false;
  const loadData = () => dispatch(fetchPermissions());
  const setModuleFilter = (value) => dispatch(setFilter({ page: 'permissions', name: 'module', value }));
  const setRoleFilter = (value) => dispatch(setFilter({ page: 'permissions', name: 'role', value }));

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    function handler(e) {
      if (pendingChanges.length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [pendingChanges]);

  function cyclePerm(role, module) {
    if (!isLocked(role)) dispatch(cyclePermission({ role, module }));
  }

  async function saveAllChanges() {
    if (pendingChanges.length === 0) {
      dispatch(showToast({ message: 'No changes to save', type: 'info' }));
      return;
    }
    const { payload } = await dispatch(savePermissions());
    dispatch(showToast(payload?.failed
      ? { message: `${payload.failed} change(s) failed to save and are still pending`, type: 'error' }
      : { message: 'All permissions saved successfully!', type: 'success' }));
  }

  const discardChanges = loadData;

  // ── Derived values ───────────────────────────────────────────

  const totalPerms = ROLES.length * ALL_MODULES.length;
  let fullPerms = 0;
  ROLES.forEach((r) => {
    ALL_MODULES.forEach((m) => {
      if (matrix[r] && matrix[r][m] === 'full') fullPerms++;
    });
  });

  const visibleModules = ALL_MODULES.filter((m) => !moduleFilter || m === moduleFilter);
  const visibleRoles = ROLES.filter((r) => !roleFilter || r === roleFilter);

  const hasMatrix = Object.keys(matrix).length > 0;

  return (
    <div className="super-admin-permissions-page sa-page">
      <div className="dashboard-wrapper">
        <header className="main-header">
          <div className="header-left">
            <div className="logo">
              <svg viewBox="0 0 32 32" fill="none" width="40" height="40">
                <rect width="32" height="32" rx="6" fill="#266210" />
                <path d="M16 6L18.5 11L24 12L20 16L21 22L16 19L11 22L12 16L8 12L13.5 11L16 6Z" fill="white" />
              </svg>
            </div>
            <div className="header-title-group">
              <h1>Roles &amp; Permissions</h1>
              <p>Super Admin</p>
            </div>
          </div>
          <div className="header-actions">
            <button className="sa-logout-btn" onClick={logout}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            Logout
            </button>
          </div>
        </header>

        <main className="main-content">
          <Link to="/admin/super" className="back-btn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>
            Back to Dashboard
          </Link>

          <div className="content-area">
            {!denied && loading ? (
              <div className="loading">Loading permissions...</div>
            ) : !denied && loadError ? (
              <div className="empty-state">
                <div className="empty-state-icon">⚠️</div>
                <h3>Failed to load permissions</h3>
                <p>{loadError}</p>
                <button className="btn btn-primary" style={{ marginTop: '12px' }} onClick={loadData}>Retry</button>
              </div>
            ) : !denied && hasMatrix ? (
              <>
                {/* Pending banner */}
                {pendingChanges.length > 0 && (
                  <div className="pending-banner">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
                    <span>{pendingChanges.length}</span> unsaved change(s)
                    <button className="btn btn-primary" onClick={saveAllChanges} disabled={saving}>{saving ? 'Saving...' : 'Save All Changes'}</button>
                    <button className="btn btn-secondary" onClick={discardChanges}>Discard</button>
                  </div>
                )}

                {/* Stats */}
                <div className="stats-grid">
                  <div className="stat-card" style={{ borderLeft: '4px solid #266210' }}>
                    <div className="stat-value" style={{ color: '#266210' }}>{ALL_MODULES.length}</div>
                    <div className="stat-label">Modules</div>
                  </div>
                  <div className="stat-card" style={{ borderLeft: '4px solid #7C3AED' }}>
                    <div className="stat-value" style={{ color: '#7C3AED' }}>{ROLES.length}</div>
                    <div className="stat-label">Roles</div>
                  </div>
                  <div className="stat-card" style={{ borderLeft: '4px solid #059669' }}>
                    <div className="stat-value" style={{ color: '#059669' }}>{fullPerms} / {totalPerms}</div>
                    <div className="stat-label">Full Access</div>
                  </div>
                </div>

                {/* Top bar */}
                <div className="top-bar">
                  <div>
                    <h2 style={{ fontSize: '18px', fontWeight: 600, color: '#111827' }}>Permission Matrix</h2>
                    <p style={{ fontSize: '13px', color: '#6B7280', marginTop: '4px' }}>Select the access level for each role on each module. Click a cell to cycle through levels.</p>
                  </div>
                  <div className="search-filter-group">
                    <select className="filter-select" value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)}>
                      <option value="">All Modules</option>
                      {ALL_MODULES.map((m) => (
                        <option key={m} value={m}>{formatModule(m)}</option>
                      ))}
                    </select>
                    <select className="filter-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                      <option value="">All Roles</option>
                      {ROLES.map((r) => (
                        <option key={r} value={r}>{formatRole(r)}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Legend */}
                <div className="legend">
                  <span className="legend-title">Access Levels:</span>
                  {ACCESS_LEVELS.map((l) => {
                    const info = ACCESS_LABELS[l];
                    return (
                      <span key={l} className="legend-item" style={{ background: info.color, color: info.textColor }}>
                        {info.icon} {info.label}
                      </span>
                    );
                  })}
                </div>

                {/* Matrix table */}
                <div className="card">
                  <div className="card-header"><h2 className="card-title">Role vs Permission Matrix</h2></div>
                  <div className="table-container">
                    <table className="perm-matrix">
                      <thead>
                        <tr>
                          <th className="module-col">Module</th>
                          {visibleRoles.map((r) => (
                            <th key={r} className="role-col">{formatRole(r)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {visibleModules.map((mod) => (
                          <tr key={mod}>
                            <td className="module-label">{formatModule(mod)}</td>
                            {visibleRoles.map((role) => {
                              const level = (matrix[role] && matrix[role][mod]) || 'none';
                              const info = ACCESS_LABELS[level] || ACCESS_LABELS.none;
                              const locked = isLocked(role);
                              return (
                                <td key={role} className="perm-cell">
                                  <div className="perm-dropdown-wrap">
                                    <button
                                      className="perm-badge"
                                      style={{ background: info.color, color: info.textColor, cursor: locked ? 'not-allowed' : undefined }}
                                      onClick={() => cyclePerm(role, mod)}
                                      disabled={locked}
                                      title={locked ? 'Super Admin always has full access (fixed)' : 'Click to change'}
                                    >
                                      <span className="perm-icon">{info.icon}</span>
                                      <span className="perm-text">{info.label}</span>
                                      <svg className="perm-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg>
                                    </button>
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Role descriptions */}
                <div className="card">
                  <div className="card-header"><h2 className="card-title">Role Descriptions</h2></div>
                  <div className="role-desc-grid">
                    <div className="role-desc-card role-desc-super"><h3>Super Admin</h3><p>Full platform access across all modules. Can create, edit, delete, and manage everything.</p></div>
                    <div className="role-desc-card"><h3>Operations Admin</h3><p>Manages day-to-day operations, tasks, issues, and inspections. View-only for finance and audit.</p></div>
                    <div className="role-desc-card"><h3>Technical Admin</h3><p>Manages system health, errors, and technical configuration. Can view users and messages.</p></div>
                    <div className="role-desc-card"><h3>Verification Admin</h3><p>Handles identity verification, supervisor approval, and onboarding workflows.</p></div>
                    <div className="role-desc-card"><h3>Farmer</h3><p>Full access to manage their own workers, tasks, crops, attendance, and messages.</p></div>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </main>
      </div>

      <Toast />
    </div>
  );
}

// ── Helpers ────────────────────────────────────────────────────

function formatRole(role) {
  const m = {
    Superuser: 'Super Admin',
    TechnicalAdmin: 'Technical Admin',
    SupervisorVerificationAdmin: 'Verification Admin',
    OperationsAdmin: 'Operations Admin',
    Admin: 'Admin',
    Supervisor: 'Supervisor',
    Farmer: 'Farmer',
    Worker: 'Worker',
  };
  return m[role] || role;
}

function formatModule(mod) {
  const labels = {
    user_management: 'User Management',
    task_management: 'Task Management',
    crop_management: 'Crop Management',
    issue_management: 'Issue Management',
    inspection_management: 'Inspection Management',
    finance_management: 'Finance & Payments',
    payment_management: 'Payment Management',
    reports_analytics: 'Reports & Analytics',
    audit_logs: 'Audit Logs',
    system_settings: 'System Settings',
    resource_management: 'Resource Management',
    attendance_management: 'Attendance Management',
    leave_management: 'Leave Management',
    wage_management: 'Wage Management',
    supervision_management: 'Supervision Management',
    message_management: 'Message Management',
    agribazaar: 'AgriBazaar',
    onboarding: 'Onboarding',
    verification: 'Verification',
    plans: 'Plans & Subscriptions',
  };
  if (labels[mod]) return labels[mod];
  return mod.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
