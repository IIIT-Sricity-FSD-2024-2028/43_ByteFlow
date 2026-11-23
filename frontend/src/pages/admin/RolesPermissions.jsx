import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './RolesPermissions.css';
import { clearSession, getSession } from '../../services/storage';

// Mirrors legacy api-client.js _doRequest() header set
async function fetchJson(url, options = {}) {
  const token = getSession().token;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-role': getSession().role || 'Worker',
      'x-user-id': getSession().userId || '',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

function unwrap(data) {
  if (!data) return null;
  if (Array.isArray(data)) return data;
  if (typeof data === 'object' && 'data' in data) return data.data;
  return data;
}

// ---- static permission matrix, verbatim from legacy index.html ----
const ROLE_KEYS = ['Admin', 'Supervisor', 'Farmer Worker'];

const MATRIX = [
  {
    module: 'User Management',
    labels: ['View', 'Edit', 'Create', 'Delete'],
    Admin: [true, true, true, true],
    Supervisor: [true, false, false, false],
    'Farmer Worker': [false, false, false, false],
  },
  {
    module: 'Task Management',
    labels: ['View', 'Edit', 'Create', 'Delete'],
    Admin: [true, true, true, true],
    Supervisor: [true, true, true, false],
    'Farmer Worker': [true, false, false, false],
  },
  {
    module: 'Reports & Analytics',
    labels: ['View', 'Edit', 'Create', 'Export'],
    Admin: [true, true, true, true],
    Supervisor: [true, true, true, true],
    'Farmer Worker': [true, false, false, false],
  },
  {
    module: 'System Settings',
    labels: ['View', 'Edit', 'Configure', 'Reset'],
    Admin: [true, true, true, true],
    Supervisor: [true, false, false, false],
    'Farmer Worker': [false, false, false, false],
  },
  {
    module: 'Audit Logs',
    labels: ['View', 'Export', 'Filter', 'Delete'],
    Admin: [true, true, true, true],
    Supervisor: [true, true, false, false],
    'Farmer Worker': [false, false, false, false],
  },
];

const ROLE_CARDS = [
  {
    key: 'admin',
    defaultBadge: '3 users',
    desc: 'Full system access with ability to manage users, roles, and system configurations.',
  },
  {
    key: 'supervisor',
    defaultBadge: '12 users',
    desc: 'Manage field operations, assign tasks, review reports, and oversee farmer activities.',
  },
  {
    key: 'farmer',
    defaultBadge: '1,233 users',
    desc: 'Access assigned tasks, submit reports, view personal dashboard, and track progress.',
  },
];

const CHECK_SVG = <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>;

function initialPermissionState() {
  const state = {};
  MATRIX.forEach((row) => {
    state[row.module] = {};
    ROLE_KEYS.forEach((role) => {
      state[row.module][role] = row[role].map((checked) => ({ checked }));
    });
  });
  return state;
}

export default function RolesPermissions() {
  const navigate = useNavigate();

  // roleData mirrors legacy: name/desc editable, users loaded from API
  const [roleData, setRoleData] = useState(() => {
    const data = {};
    ROLE_CARDS.forEach((card) => {
      data[card.key] = {
        name: card.key === 'farmer' ? 'Farmer Worker' : card.key === 'admin' ? 'Admin' : 'Supervisor',
        desc: card.desc,
        users: [],
      };
    });
    return data;
  });
  const [badgeCounts, setBadgeCounts] = useState(null); // null = API not loaded (static badges)

  const [permissions, setPermissions] = useState(initialPermissionState);
  const [hasChanges, setHasChanges] = useState(false);

  const [editRoleKey, setEditRoleKey] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', desc: '' });
  const [viewUsersKey, setViewUsersKey] = useState(null);
  const [viewUsersSearch, setViewUsersSearch] = useState('');

  const [toast, setToast] = useState(null);

  // ---- legacy: load users for badge counts + view-users lists ----
  useEffect(() => {
    async function loadUsers() {
      try {
        const json = await fetchJson('/api/users');
        const allUsers = unwrap(json) || [];
        if (allUsers.length > 0) {
          // Legacy filters verbatim (incl. its case-sensitive role values)
          const mapUser = (u) => ({
            name: u.name || 'Unknown',
            email: u.email || '',
            status: u.isActive !== false ? 'Active' : 'Inactive',
            lastLogin: u.lastLogin || 'Never',
          });
          setRoleData((data) => ({
            ...data,
            admin: { ...data.admin, users: allUsers.filter((u) => u.role === 'Admin').map(mapUser) },
            supervisor: { ...data.supervisor, users: allUsers.filter((u) => u.role === 'SUPERVISOR').map(mapUser) },
            farmer: {
              ...data.farmer,
              users: allUsers.filter((u) => u.role === 'FARMER' || u.role === 'Worker').map(mapUser),
            },
          }));
        }
      } catch (error) {
        console.error('Failed to load users from API:', error);
      }
    }
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!roleData.admin.users.length && !roleData.supervisor.users.length && !roleData.farmer.users.length) return;
    setBadgeCounts({
      admin: `${roleData.admin.users.length} users`,
      supervisor: `${roleData.supervisor.users.length} users`,
      farmer: `${roleData.farmer.users.length} users`,
    });
  }, [roleData]);

  // ---- legacy showToast() ----
  function showToast(message, type = 'success') {
    setToast({ message, type, show: false });
  }

  useEffect(() => {
    if (!toast) return undefined;
    const t1 = setTimeout(() => setToast((t) => (t ? { ...t, show: true } : t)), 10);
    const t2 = setTimeout(() => setToast((t) => (t ? { ...t, show: false } : t)), 3000);
    const t3 = setTimeout(() => setToast(null), 3300);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [toast && toast.message, toast && toast.type]);

  // ---- legacy body overflow + Escape handling ----
  const anyModalOpen = editRoleKey !== null || viewUsersKey !== null;
  useEffect(() => {
    if (anyModalOpen) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [anyModalOpen]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') {
        setEditRoleKey(null);
        setViewUsersKey(null);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // ---- legacy togglePermission() ----
  function togglePermission(moduleName, roleName, permIndex) {
    setPermissions((prev) => {
      const next = { ...prev };
      next[moduleName] = { ...next[moduleName] };
      next[moduleName][roleName] = next[moduleName][roleName].map((perm, i) =>
        i === permIndex ? { ...perm, checked: !perm.checked } : perm,
      );
      return next;
    });
    setHasChanges(true);
  }

  // ---- legacy edit-role save ----
  function saveRole() {
    const newName = editForm.name.trim();
    const newDesc = editForm.desc.trim();
    if (!newName) {
      showToast('Role name is required', 'error');
      return;
    }
    if (!newDesc) {
      showToast('Description is required', 'error');
      return;
    }
    setRoleData((data) => ({ ...data, [editRoleKey]: { ...data[editRoleKey], name: newName, desc: newDesc } }));
    setEditRoleKey(null);
    showToast('Role updated successfully', 'success');
  }

  // ---- legacy savePermissions ----
  function savePermissions() {
    if (!hasChanges) {
      showToast('No changes to save', 'error');
      return;
    }
    const snapshot = {};
    Object.keys(permissions).forEach((module) => {
      snapshot[module] = {};
      ROLE_KEYS.forEach((role) => {
        snapshot[module][role] = permissions[module][role].map((p) => ({ ...p }));
      });
    });
    console.log('Saving permissions:', snapshot);
    setHasChanges(false);
    showToast('Permissions saved successfully', 'success');
  }

  function handleLogout() {
    if (window.confirm('Logout?')) {
      clearSession();
      window.location.assign('/login');
    }
  }

  const viewUsers = viewUsersKey ? roleData[viewUsersKey].users : [];

  return (
    <div className="roles-permissions-page">
      {/* ==================== HEADER ==================== */}
      <header className="header">
        <div className="header-title">
          <h1>Admin Dashboard</h1>
          <p>System Control &amp; Management</p>
        </div>
        <div className="header-actions">
          <button className="btn-icon" title="Logout" onClick={handleLogout}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </button>
        </div>
      </header>

      {/* ==================== PAGE HEADER ==================== */}
      <div className="page-header">
        <div className="page-header-icon" onClick={() => navigate('/admin/super')} style={{ cursor: 'pointer' }}>
          <svg viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </div>
        <div className="page-header-content">
          <h1>Roles &amp; Permissions</h1>
          <p>Configure access control matrices and define module-level permissions.</p>
        </div>
      </div>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="main-content">
        <div className="role-cards-grid">
          {ROLE_CARDS.map((card) => (
            <div className="role-card" key={card.key}>
              <div className="role-card-content">
                <div className="role-card-header">
                  <h3 className="role-card-title">{roleData[card.key].name}</h3>
                  <span className="role-card-badge">
                    {badgeCounts ? badgeCounts[card.key] : card.defaultBadge}
                  </span>
                </div>
                <p className="role-card-desc">{roleData[card.key].desc}</p>
              </div>
              <div className="role-card-actions">
                <a
                  className="edit-role"
                  onClick={(e) => {
                    e.preventDefault();
                    setEditForm({ name: roleData[card.key].name, desc: roleData[card.key].desc });
                    setEditRoleKey(card.key);
                  }}
                >
                  Edit role
                </a>
                <span className="separator">|</span>
                <a
                  className="view-users"
                  onClick={(e) => {
                    e.preventDefault();
                    setViewUsersSearch('');
                    setViewUsersKey(card.key);
                  }}
                >
                  View users
                </a>
              </div>
            </div>
          ))}
        </div>

        <div className="permission-matrix">
          <div className="permission-matrix-header">
            <h2>Permission Matrix</h2>
          </div>
          <table className="permission-table">
            <thead>
              <tr>
                <th>Module</th>
                <th>Admin</th>
                <th>Supervisor</th>
                <th>Farmer Worker</th>
              </tr>
            </thead>
            <tbody>
              {MATRIX.map((row) => (
                <tr key={row.module}>
                  <td>{row.module}</td>
                  {ROLE_KEYS.map((role) => (
                    <td key={role}>
                      <div className="permission-group">
                        {row.labels.map((label, i) => {
                          const checked = permissions[row.module][role][i].checked;
                          return (
                            <div
                              className="permission-item"
                              key={label}
                              style={{ cursor: 'pointer' }}
                              onClick={() => togglePermission(row.module, role, i)}
                            >
                              <div className={`permission-checkbox ${checked ? 'checked' : 'unchecked'}`}>
                                {checked ? CHECK_SVG : null}
                              </div>
                              <span className={`permission-label ${checked ? 'enabled' : 'disabled'}`}>{label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="table-footer" style={{ marginTop: 24 }}>
          <div className="table-footer-info">{MATRIX.length} modules configured</div>
          <div className="pagination">
            <button className="btn-save-permissions" onClick={savePermissions}>
              Save Changes
            </button>
          </div>
        </div>
      </main>

      {/* ==================== EDIT ROLE MODAL ==================== */}
      {editRoleKey && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setEditRoleKey(null)}>
          <div className="modal-content">
            <div className="modal-header">
              <h2>Edit Role</h2>
              <button className="modal-close" onClick={() => setEditRoleKey(null)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="editRoleName">Role Name</label>
                <input
                  type="text"
                  id="editRoleName"
                  className="form-input"
                  placeholder="Enter role name"
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label htmlFor="editRoleDesc">Description</label>
                <textarea
                  id="editRoleDesc"
                  className="form-textarea"
                  placeholder="Enter role description"
                  value={editForm.desc}
                  onChange={(e) => setEditForm((f) => ({ ...f, desc: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Assigned Users</label>
                <span className="form-input" style={{ background: 'var(--color-bg-subtle)', cursor: 'default' }}>
                  {roleData[editRoleKey].users.length} users assigned
                </span>
              </div>
              <div className="modal-actions">
                <button className="btn-secondary" onClick={() => setEditRoleKey(null)}>
                  Cancel
                </button>
                <button className="btn-primary" onClick={saveRole}>
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== VIEW USERS MODAL ==================== */}
      {viewUsersKey && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setViewUsersKey(null)}>
          <div className="modal-content" style={{ maxWidth: 700 }}>
            <div className="modal-header">
              <h2>{roleData[viewUsersKey].name} - Users</h2>
              <button className="modal-close" onClick={() => setViewUsersKey(null)}>
                &times;
              </button>
            </div>
            <div className="modal-body" style={{ padding: 0 }}>
              <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--color-border)' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search users..."
                  style={{ width: '100%' }}
                  value={viewUsersSearch}
                  onChange={(e) => setViewUsersSearch(e.target.value)}
                />
              </div>
              <div style={{ maxHeight: 400, overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: 'var(--color-bg-subtle)' }}>
                      <th style={thStyle}>User</th>
                      <th style={thStyle}>Status</th>
                      <th style={thStyle}>Last Login</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewUsers
                      .filter(
                        (u) =>
                          !viewUsersSearch ||
                          u.name.toLowerCase().includes(viewUsersSearch.toLowerCase()) ||
                          u.email.toLowerCase().includes(viewUsersSearch.toLowerCase()),
                      )
                      .map((user, i) => {
                        const initials = user.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('');
                        let badgeClass = 'badge-active';
                        if (user.status === 'Pending') badgeClass = 'badge-pending';
                        if (user.status === 'Blocked') badgeClass = 'badge-blocked';
                        return (
                          <tr key={i}>
                            <td>
                              <div className="user-cell">
                                <div className="user-avatar">{initials}</div>
                                <div className="user-info">
                                  <div className="user-name">{user.name}</div>
                                  <div className="user-email">{user.email}</div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className={`badge ${badgeClass}`}>{user.status}</span>
                            </td>
                            <td>
                              <span className="timestamp">{user.lastLogin}</span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TOAST ==================== */}
      {toast && (
        <div className={`toast toast-${toast.type}${toast.show ? ' show' : ''}`}>
          <span>{toast.message}</span>
          <button className="toast-close" onClick={() => setToast(null)}>
            &times;
          </button>
        </div>
      )}
    </div>
  );
}

const thStyle = {
  padding: '12px 24px',
  textAlign: 'left',
  fontSize: 12,
  fontWeight: 500,
  color: 'var(--color-text-muted)',
  textTransform: 'uppercase',
};
