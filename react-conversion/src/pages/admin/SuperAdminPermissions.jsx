import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './SuperAdminPermissions.css';

// ── Permission Levels ──────────────────────────────────────────
// Access levels: none, view, create, edit, delete, full

const ACCESS_LEVELS = ['none', 'view', 'create', 'edit', 'delete', 'full'];

const ACCESS_LABELS = {
  none:   { label: 'No Access', color: '#E5E7EB', textColor: '#9CA3AF', icon: '—' },
  view:   { label: 'View',      color: '#DBEAFE', textColor: '#1D4ED8', icon: '👁' },
  create: { label: 'Create',    color: '#D1FAE5', textColor: '#059669', icon: '➕' },
  edit:   { label: 'Edit',      color: '#FEF3C7', textColor: '#92400E', icon: '✏️' },
  delete: { label: 'Delete',    color: '#FEE2E2', textColor: '#DC2626', icon: '🗑' },
  full:   { label: 'Full',      color: '#D1FAE5', textColor: '#065F46', icon: '✅' },
};

// ── Modules ────────────────────────────────────────────────────

const ALL_MODULES = [
  'user_management',
  'task_management',
  'crop_management',
  'issue_management',
  'inspection_management',
  'finance_management',
  'payment_management',
  'resource_management',
  'attendance_management',
  'leave_management',
  'wage_management',
  'supervision_management',
  'message_management',
  'reports_analytics',
  'agribazaar',
  'onboarding',
  'verification',
  'plans',
  'audit_logs',
  'system_settings',
];

// ── Roles (editable) ───────────────────────────────────────────

const ROLES = ['Superuser', 'OperationsAdmin', 'TechnicalAdmin', 'SupervisorVerificationAdmin', 'Farmer'];

// ── Default Permission Matrix ──────────────────────────────────
// Based on actual business logic and user requirements

const DEFAULT_MATRIX = {
  Superuser: {
    user_management: 'full',
    task_management: 'full',
    crop_management: 'full',
    issue_management: 'full',
    inspection_management: 'full',
    finance_management: 'full',
    payment_management: 'full',
    resource_management: 'full',
    attendance_management: 'full',
    leave_management: 'full',
    wage_management: 'full',
    supervision_management: 'full',
    message_management: 'full',
    reports_analytics: 'full',
    agribazaar: 'full',
    onboarding: 'full',
    verification: 'full',
    plans: 'full',
    audit_logs: 'full',
    system_settings: 'full',
  },
  OperationsAdmin: {
    user_management: 'view',
    task_management: 'edit',
    crop_management: 'view',
    issue_management: 'edit',
    inspection_management: 'edit',
    finance_management: 'view',
    payment_management: 'view',
    resource_management: 'edit',
    attendance_management: 'view',
    leave_management: 'view',
    wage_management: 'view',
    supervision_management: 'edit',
    message_management: 'view',
    reports_analytics: 'view',
    agribazaar: 'view',
    onboarding: 'edit',
    verification: 'view',
    plans: 'view',
    audit_logs: 'view',
    system_settings: 'none',
  },
  TechnicalAdmin: {
    user_management: 'view',
    task_management: 'view',
    crop_management: 'none',
    issue_management: 'edit',
    inspection_management: 'none',
    finance_management: 'none',
    payment_management: 'none',
    resource_management: 'view',
    attendance_management: 'none',
    leave_management: 'none',
    wage_management: 'none',
    supervision_management: 'none',
    message_management: 'view',
    reports_analytics: 'view',
    agribazaar: 'none',
    onboarding: 'none',
    verification: 'none',
    plans: 'none',
    audit_logs: 'view',
    system_settings: 'edit',
  },
  SupervisorVerificationAdmin: {
    user_management: 'view',
    task_management: 'view',
    crop_management: 'none',
    issue_management: 'view',
    inspection_management: 'edit',
    finance_management: 'none',
    payment_management: 'none',
    resource_management: 'none',
    attendance_management: 'none',
    leave_management: 'none',
    wage_management: 'none',
    supervision_management: 'edit',
    message_management: 'view',
    reports_analytics: 'view',
    agribazaar: 'none',
    onboarding: 'edit',
    verification: 'edit',
    plans: 'view',
    audit_logs: 'view',
    system_settings: 'none',
  },
  Farmer: {
    user_management: 'full',
    task_management: 'full',
    crop_management: 'full',
    issue_management: 'create',
    inspection_management: 'create',
    finance_management: 'view',
    payment_management: 'view',
    resource_management: 'full',
    attendance_management: 'full',
    leave_management: 'create',
    wage_management: 'view',
    supervision_management: 'view',
    message_management: 'full',
    reports_analytics: 'view',
    agribazaar: 'view',
    onboarding: 'full',
    verification: 'none',
    plans: 'view',
    audit_logs: 'none',
    system_settings: 'none',
  },
};

const ALL_ACTIONS = ['view','edit','create','delete','export','configure','reset','filter','approve','reject','assign','manage'];

export default function SuperAdminPermissions() {
  const navigate = useNavigate();

  const [matrix, setMatrix] = useState({});
  const [pendingChanges, setPendingChanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [denied, setDenied] = useState(false);
  const [moduleFilter, setModuleFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [toast, setToast] = useState(null);

  // ── Init (role guard) ────────────────────────────────────────

  useEffect(() => {
    const role = localStorage.getItem('userRole');
    if (role !== 'Superuser' && role !== 'Admin' && role !== 'MasterAdmin') {
      showToast('Access denied.', 'error');
      setDenied(true);
      setTimeout(() => navigate('/admin-role-select'), 1500);
      return;
    }
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  // ── Warn on unload ───────────────────────────────────────────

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

  function showToast(message, type = 'info') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }

  function logout() {
    localStorage.clear();
    navigate('/');
  }

  // ── Load ─────────────────────────────────────────────────────

  async function loadData() {
    setLoading(true);
    setError(null);

    try {
      // Try loading from backend, fall back to defaults
      let serverMatrix = null;
      try {
        const res = await fetch('/api/permissions/matrix', { headers: getAuthHeaders() });
        if (res.ok) {
          const json = await res.json();
          serverMatrix = unwrapData(json);
        }
      } catch (e) {
        serverMatrix = null;
      }

      // Build current matrix from server or defaults
      const built = {};
      ROLES.forEach((role) => {
        built[role] = {};
        ALL_MODULES.forEach((mod) => {
          if (serverMatrix && serverMatrix[role] && serverMatrix[role][mod]) {
            // Extract highest access level from the actions map
            const actions = serverMatrix[role][mod];
            built[role][mod] = extractAccessLevel(actions);
          } else {
            built[role][mod] = (DEFAULT_MATRIX[role] && DEFAULT_MATRIX[role][mod]) || 'none';
          }
        });
      });

      setMatrix(built);
      setPendingChanges([]);
    } catch (e) {
      setError((e && e.message) || 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  // ── Cycle Permission ─────────────────────────────────────────

  function cyclePerm(role, mod) {
    const current = (matrix[role] && matrix[role][mod]) || 'none';
    const idx = ACCESS_LEVELS.indexOf(current);
    const nextIdx = (idx + 1) % ACCESS_LEVELS.length;
    const next = ACCESS_LEVELS[nextIdx];

    // Update state
    setMatrix((prev) => ({
      ...prev,
      [role]: { ...prev[role], [mod]: next },
    }));

    // Track change
    setPendingChanges((prev) => {
      const key = role + '|' + mod;
      const found = prev.some((c) => c.key === key);
      if (found) {
        return prev.map((c) => (c.key === key ? { ...c, level: next } : c));
      }
      return [...prev, { key, role, module: mod, level: next }];
    });
  }

  // ── Save ─────────────────────────────────────────────────────

  async function saveAllChanges() {
    if (pendingChanges.length === 0) {
      showToast('No changes to save', 'info');
      return;
    }

    setSaving(true);

    // Convert each change to API calls
    let errors = 0;
    for (let i = 0; i < pendingChanges.length; i++) {
      const c = pendingChanges[i];
      try {
        // Build the actions map for this module
        const actions = levelToActions(c.level);
        const res = await fetch('/api/permissions/role/bulk', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            role: c.role,
            permissions: Object.keys(actions).map((a) => ({
              module: c.module,
              action: a,
              enabled: actions[a],
            })),
          }),
        });
        if (!res.ok) throw new Error(`API returned ${res.status}`);
      } catch (e) {
        console.error('Failed to save:', c.role, c.module, e);
        errors++;
      }
    }

    setPendingChanges([]);

    if (errors > 0) {
      showToast('Saved with ' + errors + ' error(s)', 'error');
    } else {
      showToast('All permissions saved successfully!', 'success');
    }

    setSaving(false);
  }

  function discardChanges() {
    setPendingChanges([]);
    loadData();
  }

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
    <div className="super-admin-permissions-page">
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
            <button className="icon-btn" title="Logout" onClick={logout}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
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
            ) : !denied && error ? (
              <div className="empty-state">
                <div className="empty-state-icon">⚠️</div>
                <h3>Failed to load permissions</h3>
                <p>{error}</p>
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
                              return (
                                <td key={role} className="perm-cell">
                                  <div className="perm-dropdown-wrap">
                                    <button
                                      className="perm-badge"
                                      style={{ background: info.color, color: info.textColor }}
                                      onClick={() => cyclePerm(role, mod)}
                                      title="Click to change"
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

      {toast && (
        <div
          className={`toast toast-${toast.type}`}
          style={{
            position: 'fixed',
            bottom: 20,
            right: 20,
            padding: '12px 24px',
            borderRadius: 8,
            fontSize: 14,
            zIndex: 1000,
            background: toast.type === 'error' ? '#DC2626' : toast.type === 'success' ? '#059669' : '#3B82F6',
            color: 'white',
          }}
        >
          {toast.message}
        </div>
      )}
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
    MasterAdmin: 'Master Admin',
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

function extractAccessLevel(actions) {
  if (!actions || typeof actions !== 'object') return 'none';
  const has = {};
  Object.keys(actions).forEach((a) => {
    const v = actions[a];
    if (v && (v.enabled === true || v === true)) has[a.toLowerCase()] = true;
  });
  if (has.delete) return 'delete';
  if (has.edit) return 'edit';
  if (has.create) return 'create';
  if (has.view) return 'view';
  return 'none';
}

function levelToActions(level) {
  const base = {};
  ALL_ACTIONS.forEach((a) => { base[a] = false; });
  switch (level) {
    case 'none':
      break;
    case 'view':
      base.view = true;
      break;
    case 'create':
      base.view = true; base.create = true;
      break;
    case 'edit':
      base.view = true; base.edit = true;
      break;
    case 'delete':
      base.view = true; base.edit = true; base.delete = true;
      break;
    case 'full':
      ALL_ACTIONS.forEach((a) => { base[a] = true; });
      break;
    default:
      break;
  }
  return base;
}

function getAuthHeaders() {
  const token = localStorage.getItem('accessToken');
  const role = localStorage.getItem('userRole') || 'Superuser';
  const userId = localStorage.getItem('userId') || '1';
  const headers = {
    'Content-Type': 'application/json',
    'x-role': role,
    'x-user-id': String(userId),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

function unwrapData(json) {
  if (!json) return null;
  if (Array.isArray(json)) return json;
  if (typeof json === 'object' && 'data' in json) return json.data;
  return json;
}
