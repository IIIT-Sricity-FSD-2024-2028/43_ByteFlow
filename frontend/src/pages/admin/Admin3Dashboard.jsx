import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Admin3Dashboard.css';

// Mirrors legacy api-client.js _doRequest() header set
async function fetchJson(url, options = {}) {
  const token = localStorage.getItem('accessToken');
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-role': localStorage.getItem('userRole') || 'Worker',
      'x-user-id': localStorage.getItem('userId') || '',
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

// ---- legacy admin3-dashboard/js/main.js helpers (verbatim) ----
function getInitials(name) {
  if (!name) return '?';
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function formatJoinedDate(dateStr) {
  if (!dateStr) return 'N/A';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 'N/A';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return 'N/A';
  }
}

const ROLE_DISPLAY = {
  SUPERUSER: 'Superuser',
  ADMIN1: 'Admin 1',
  ADMIN2: 'Admin 2',
  ADMIN3: 'Admin 3',
  MASTER: 'Master Admin',
  SUPERVISOR: 'Supervisor',
  FARMER: 'Farmer',
  WORKER: 'Worker',
};

function formatRoleForDisplay(role) {
  return ROLE_DISPLAY[role] || role;
}

function getRoleBadgeClass(role) {
  const r = (role || '').toUpperCase();
  const map = {
    SUPERUSER: 'badge-superuser',
    ADMIN1: 'badge-admin',
    ADMIN2: 'badge-admin',
    ADMIN3: 'badge-admin',
    MASTER: 'badge-admin',
    SUPERVISOR: 'badge-supervisor',
    FARMER: 'badge-farmer',
    WORKER: 'badge-worker',
  };
  return map[r] || 'badge-worker';
}

function getStatusBadgeClass(status) {
  const s = (status || '').toLowerCase();
  const map = {
    active: 'badge-active',
    verified: 'badge-verified',
    pending: 'badge-pending',
    pending_verification: 'badge-pending_verification',
    blocked: 'badge-blocked',
    rejected: 'badge-rejected',
  };
  return map[s] || 'badge-active';
}

function formatRole(role) {
  return ROLE_DISPLAY[(role || '').toUpperCase()] || role;
}

function formatStatus(status) {
  const s = (status || '').toLowerCase();
  const map = {
    active: 'Active',
    verified: 'Verified',
    pending: 'Pending',
    pending_verification: 'Pending Verification',
    blocked: 'Blocked',
    rejected: 'Rejected',
  };
  return map[s] || status;
}

const ROLE_OPTIONS = ['Superuser', 'Admin1', 'Admin2', 'Admin3', 'MasterAdmin', 'Supervisor', 'Farmer', 'Worker'];
const STATUS_OPTIONS = ['active', 'pending', 'blocked', 'PENDING_VERIFICATION', 'VERIFIED', 'REJECTED'];
const STATUS_LABELS = {
  active: 'Active',
  pending: 'Pending',
  blocked: 'Blocked',
  PENDING_VERIFICATION: 'Pending Verification',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
};
const PER_PAGE = 15;

export default function Admin3Dashboard() {
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', email: '', phone: '', role: '', status: 'active' });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState(null);

  const headerName = localStorage.getItem('userName') || 'Admin3';
  const headerRole = formatRoleForDisplay(localStorage.getItem('userRole') || 'Admin3');

  // ---- legacy loadUsers() ----
  async function loadUsers() {
    setLoading(true);
    try {
      const json = await fetchJson('/api/users');
      const allUsers = unwrap(json) || [];
      setUsers(
        allUsers.map((user) => ({
          ...user,
          initials: getInitials(user.name || user.firstName || ''),
          joinedDate: formatJoinedDate(user.createdAt || user.joinedDate),
        })),
      );
    } catch (error) {
      console.error('Failed to load users:', error);
      showToast('Failed to load users. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
    // Legacy also registers a socket "users:change" listener here; sockets are
    // intentionally not reproduced anywhere in the React conversion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- legacy showToast() with .toast-notification markup ----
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

  // ---- legacy updateStats() ----
  const stats = {
    total: users.length,
    active: users.filter((u) => u.status === 'active' || u.status === 'VERIFIED').length,
    blocked: users.filter((u) => u.status === 'blocked').length,
    pending: users.filter((u) => u.status === 'pending' || u.status === 'PENDING_VERIFICATION').length,
  };

  // ---- legacy applyFilters() ----
  const term = search.toLowerCase();
  const filteredUsers = users.filter((user) => {
    const name = (user.name || `${user.firstName} ${user.lastName}` || '').toLowerCase();
    const email = (user.email || '').toLowerCase();
    const phone = (user.phone || '').toLowerCase();
    const role = (user.role || '').toLowerCase();
    const status = (user.status || '').toLowerCase();
    const matchesSearch = !term || name.includes(term) || email.includes(term) || phone.includes(term);
    const matchesRole = !roleFilter || role === roleFilter.toLowerCase();
    const matchesStatus = !statusFilter || status === statusFilter.toLowerCase();
    return matchesSearch && matchesRole && matchesStatus;
  });
  const pageUsers = filteredUsers.slice(0, PER_PAGE);

  // ---- legacy toggleUserStatus() ----
  async function toggleUserStatus(userId, currentStatus) {
    const newStatus = currentStatus === 'blocked' ? 'active' : 'blocked';
    const actionText = newStatus === 'active' ? 'enable' : 'disable';
    try {
      await fetchJson(`/api/users/${userId}`, { method: 'PUT', body: JSON.stringify({ status: newStatus }) });
      showToast(`User ${actionText}d successfully!`, 'success');
      await loadUsers();
    } catch (error) {
      console.error(`Failed to ${actionText} user:`, error);
      showToast(`Failed to ${actionText} user. Please try again.`, 'error');
    }
  }

  // ---- legacy executeEditUser() ----
  async function saveEdit() {
    if (!editTarget) return;
    const name = editForm.name.trim();
    const email = editForm.email.trim();
    if (!name || !email) {
      showToast('Please fill in required fields', 'error');
      return;
    }
    setSaving(true);
    const nameParts = name.split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ');
    try {
      await fetchJson(`/api/users/${editTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          phone: editForm.phone.trim(),
          role: editForm.role,
          status: editForm.status,
        }),
      });
      showToast('User updated successfully!', 'success');
      setEditTarget(null);
      await loadUsers();
    } catch (error) {
      console.error('Failed to update user:', error);
      showToast('Failed to update user. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  }

  // ---- legacy executeDelete() ----
  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await fetchJson(`/api/users/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('User deleted successfully!', 'success');
      setDeleteTarget(null);
      await loadUsers();
    } catch (error) {
      console.error('Failed to delete user:', error);
      showToast('Failed to delete user. Please try again.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  // ---- legacy doLogout() ----
  function doLogout() {
    localStorage.clear();
    window.location.assign('/select-role'); // full reload so no stale auth context survives
  }

  return (
    <div className="admin3-dashboard-page">
      {/* ==================== HEADER ==================== */}
      <header className="header">
        <div className="header-container">
          <div className="header-left">
            <div className="header-logo">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 2L2 7l10 5 10-5-10-5z"></path>
                <path d="M2 17l10 5 10-5"></path>
                <path d="M2 12l10 5 10-5"></path>
              </svg>
            </div>
            <div className="header-title">
              <h1>Admin3 Dashboard</h1>
              <p>User Management — Enable, Disable, Remove Users</p>
            </div>
          </div>
          <div className="header-right">
            <div className="header-user">
              <div className="header-user-avatar">{getInitials(headerName) || 'A3'}</div>
              <div className="header-user-info">
                <span className="header-user-name">{headerName}</span>
                <span className="header-user-role">{headerRole}</span>
              </div>
            </div>
            <div className="header-divider"></div>
            <button className="btn-icon" title="Logout" onClick={() => setLogoutOpen(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* ==================== LOGOUT MODAL ==================== */}
      <div className={`modal-overlay${logoutOpen ? ' active' : ''}`}>
        <div className="modal">
          <div className="modal-icon">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="1.5">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </div>
          <h3 className="modal-title">Logout</h3>
          <p className="modal-desc">Are you sure you want to logout from your account?</p>
          <div className="modal-actions">
            <button className="modal-btn cancel" onClick={() => setLogoutOpen(false)}>
              Cancel
            </button>
            <button className="modal-btn confirm" onClick={doLogout}>
              Logout
            </button>
          </div>
        </div>
      </div>

      {/* ==================== DELETE CONFIRM MODAL ==================== */}
      <div className={`modal-overlay${deleteTarget ? ' active' : ''}`}>
        <div className="modal">
          <div className="modal-icon warning">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="1.5">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
              <line x1="12" y1="9" x2="12" y2="13"></line>
              <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
          </div>
          <h3 className="modal-title">Confirm Deletion</h3>
          <p className="modal-desc">
            {deleteTarget
              ? `Are you sure you want to delete "${deleteTarget.name || `${deleteTarget.firstName} ${deleteTarget.lastName || ''}`.trim() || 'User'}"? This action cannot be undone.`
              : 'Are you sure you want to delete this user? This action cannot be undone.'}
          </p>
          <div className="modal-actions">
            <button className="modal-btn cancel" onClick={() => setDeleteTarget(null)}>
              Cancel
            </button>
            <button className="modal-btn confirm danger" onClick={confirmDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete User'}
            </button>
          </div>
        </div>
      </div>

      {/* ==================== EDIT USER MODAL ==================== */}
      <div className={`modal-overlay${editTarget ? ' active' : ''}`}>
        <div className="modal" style={{ maxWidth: 500, textAlign: 'left' }}>
          <div className="modal-header">
            <h3 className="modal-title">Edit User</h3>
            <button className="modal-close" onClick={() => setEditTarget(null)}>
              &times;
            </button>
          </div>
          <div className="modal-body">
            <div className="form-group">
              <label htmlFor="editUserName">Full Name</label>
              <input
                type="text"
                id="editUserName"
                className="form-input"
                value={editForm.name}
                onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label htmlFor="editUserEmail">Email</label>
              <input
                type="email"
                id="editUserEmail"
                className="form-input"
                value={editForm.email}
                onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label htmlFor="editUserPhone">Phone</label>
              <input
                type="tel"
                id="editUserPhone"
                className="form-input"
                value={editForm.phone}
                onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label htmlFor="editUserRole">Role</label>
              <select
                id="editUserRole"
                className="form-input"
                value={editForm.role}
                onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))}
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="editUserStatus">Status</label>
              <select
                id="editUserStatus"
                className="form-input"
                value={editForm.status}
                onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-actions">
              <button className="modal-btn cancel" onClick={() => setEditTarget(null)}>
                Cancel
              </button>
              <button className="modal-btn confirm" onClick={saveEdit} disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="main-content">
        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-card-header">
              <div className="stat-card-info">
                <span className="stat-card-label">Total Users</span>
                <span className="stat-card-value">{users.length ? stats.total : '-'}</span>
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-card-header">
              <div className="stat-card-info">
                <span className="stat-card-label">Active Users</span>
                <span className="stat-card-value">{users.length ? stats.active : '-'}</span>
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-card-header">
              <div className="stat-card-info">
                <span className="stat-card-label">Blocked Users</span>
                <span className="stat-card-value">{users.length ? stats.blocked : '-'}</span>
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-card-header">
              <div className="stat-card-info">
                <span className="stat-card-label">Pending Approvals</span>
                <span className="stat-card-value">{users.length ? stats.pending : '-'}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="management-section">
          <div className="section-header">
            <div className="section-header-left">
              <h2>User Management</h2>
            </div>
            <div className="section-header-right">
              <div className="search-input-wrapper">
                <svg className="search-icon" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Search by name, email, phone, or role..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select className="filter-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                <option value="">All Roles</option>
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
              <button className="btn-primary" onClick={loadUsers}>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  style={{ marginRight: 8, verticalAlign: 'middle' }}
                >
                  <polyline points="23 4 23 10 17 10"></polyline>
                  <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
                </svg>
                Refresh
              </button>
            </div>
          </div>

          <div className="table-container">
            <table className="user-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Contact</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th style={{ width: 200, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="loading-row">
                      <div className="loading-spinner"></div>
                      <span>Loading users...</span>
                    </td>
                  </tr>
                ) : pageUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 40 }}>
                      No users found
                    </td>
                  </tr>
                ) : (
                  pageUsers.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="user-cell">
                          <div className="user-avatar">{user.initials}</div>
                          <div className="user-info">
                            <span className="user-name">{user.name || `${user.firstName} ${user.lastName || ''}`.trim()}</span>
                            <span className="user-email">{user.email || 'No email'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="contact-cell">
                        <span className="contact-main">{user.email || 'No email'}</span>
                        {user.phone ? <span className="contact-secondary">{user.phone}</span> : null}
                      </td>
                      <td>
                        <span className={`badge ${getRoleBadgeClass(user.role)}`}>{formatRole(user.role)}</span>
                      </td>
                      <td>
                        <span className={`badge ${getStatusBadgeClass(user.status)}`}>{formatStatus(user.status)}</span>
                      </td>
                      <td>{user.joinedDate}</td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="action-buttons">
                          <button
                            className={`btn-action ${user.status === 'blocked' ? 'btn-action-enable' : 'btn-action-disable'}`}
                            title={user.status === 'blocked' ? 'Enable User' : 'Disable User'}
                            onClick={() => toggleUserStatus(user.id, user.status)}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              {user.status === 'blocked' ? (
                                <>
                                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                                </>
                              ) : (
                                <>
                                  <circle cx="12" cy="12" r="10"></circle>
                                  <line x1="15" y1="9" x2="9" y2="15"></line>
                                  <line x1="9" y1="9" x2="15" y2="15"></line>
                                </>
                              )}
                            </svg>
                          </button>
                          <button
                            className="btn-action"
                            title="Edit User"
                            onClick={() => {
                              setEditTarget(user);
                              setEditForm({
                                name: user.name || `${user.firstName} ${user.lastName || ''}`.trim(),
                                email: user.email || '',
                                phone: user.phone || '',
                                role: user.role || '',
                                status: user.status || 'active',
                              });
                            }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                          </button>
                          <button
                            className="btn-action btn-action-delete"
                            title="Delete User"
                            onClick={() => setDeleteTarget(user)}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6"></polyline>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                              <line x1="10" y1="11" x2="10" y2="17"></line>
                              <line x1="14" y1="11" x2="14" y2="17"></line>
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* ==================== TOAST NOTIFICATION ==================== */}
      {toast && (
        <div className={`toast-notification toast-${toast.type}${toast.show ? ' show' : ''}`}>
          {toast.type === 'success' ? (
            <svg className="toast-icon success" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          ) : toast.type === 'error' ? (
            <svg className="toast-icon error" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="15" y1="9" x2="9" y2="15"></line>
              <line x1="9" y1="9" x2="15" y2="15"></line>
            </svg>
          ) : (
            <svg className="toast-icon warning" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
              <line x1="12" y1="9" x2="12" y2="13"></line>
              <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
          )}
          <div className="toast-content">
            <div className="toast-title">{toast.type === 'success' ? 'Success' : toast.type === 'error' ? 'Error' : 'Warning'}</div>
            <div className="toast-message">{toast.message}</div>
          </div>
          <button className="toast-close" onClick={() => setToast(null)}>
            &times;
          </button>
        </div>
      )}
    </div>
  );
}
