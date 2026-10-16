import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './UserManagement.css';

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

// ---- legacy user-management/js/main.js helpers (verbatim) ----
function getInitials(name) {
  if (!name) return '?';
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function getRoleBadgeClass(role) {
  const r = (role || '').toLowerCase();
  const map = { admin: 'badge-admin', supervisor: 'badge-supervisor', farmer: 'badge-farmer', worker: 'badge-farmer' };
  return map[r] || 'badge-farmer';
}

function getStatusBadgeClass(status) {
  const map = { active: 'badge-active', pending: 'badge-pending', blocked: 'badge-blocked' };
  return map[status] || 'badge-active';
}

function formatRole(role) {
  const r = (role || '').toLowerCase();
  const map = { admin: 'Admin', supervisor: 'Supervisor', farmer: 'Farmer', worker: 'Worker' };
  return map[r] || role || 'Worker';
}

function formatStatus(status) {
  const map = { active: 'Active', pending: 'Pending', blocked: 'Blocked' };
  return map[status] || status || 'Active';
}

const PER_PAGE = 6;

const FILTER_ROLES = ['Supervisor', 'Farmer', 'Worker'];
const FILTER_STATUSES = ['active', 'pending', 'blocked'];

const VIEW_SVG = (
  <svg viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>
);

const EDIT_SVG = (
  <svg viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
  </svg>
);

const DELETE_SVG = (
  <svg viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"></polyline>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
    <line x1="10" y1="11" x2="10" y2="17"></line>
    <line x1="14" y1="11" x2="14" y2="17"></line>
  </svg>
);

export default function UserManagement() {
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilters, setActiveFilters] = useState({ role: '', status: '' });
  const [checkedIds, setCheckedIds] = useState([]);

  const [viewUser, setViewUser] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [deleteUser, setDeleteUser] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [newUserDetails, setNewUserDetails] = useState(null);

  const [editForm, setEditForm] = useState({ name: '', email: '', role: 'Supervisor', status: 'active' });
  const [editSaving, setEditSaving] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', email: '', status: 'active', password: '' });
  const [creating, setCreating] = useState(false);

  const [toast, setToast] = useState(null);
  const searchDebounce = useRef(null);

  // ---- legacy loadUsers() ----
  async function loadUsers() {
    setLoading(true);
    try {
      const json = await fetchJson('/api/users');
      let list = unwrap(json) || [];
      list = list.filter((user) => (user.role || '').toLowerCase() !== 'admin');
      list = list.map((user) => ({
        ...user,
        initials: getInitials(user.name || user.firstName || ''),
        lastLogin: user.createdAt ? 'Just now' : 'Never',
      }));
      setUsers(list);
    } catch (error) {
      console.error('Failed to load users:', error);
      showToast('Failed to load users. Please refresh.', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
    // Legacy also registers a socket "users:change" listener here; sockets are
    // intentionally not reproduced anywhere in the React conversion.
    const interval = setInterval(() => {
      console.log('Auto-refreshing users...');
      loadUsers();
    }, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  // ---- legacy body overflow handling for open modals ----
  const anyModalOpen = Boolean(viewUser || editUser || deleteUser || filterOpen || addOpen || newUserDetails);
  useEffect(() => {
    if (anyModalOpen) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [anyModalOpen]);

  // ---- legacy applyFilters() ----
  const filteredUsers = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return users.filter((user) => {
      const name = (user.name || `${user.firstName} ${user.lastName}` || '').toLowerCase();
      const email = (user.email || '').toLowerCase();
      const matchesSearch = !term || name.includes(term) || email.includes(term);
      const matchesRole = !activeFilters.role || user.role === activeFilters.role;
      const matchesStatus = !activeFilters.status || user.status === activeFilters.status;
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, searchTerm, activeFilters]);

  const totalPages = Math.ceil(filteredUsers.length / PER_PAGE);
  const start = (currentPage - 1) * PER_PAGE;
  const pageUsers = filteredUsers.slice(start, start + PER_PAGE);
  const totalEntries = filteredUsers.length;
  const footerInfo =
    totalEntries === 0
      ? 'Showing 0 to 0 of 0 entries'
      : `Showing ${start + 1} to ${Math.min(start + PER_PAGE, totalEntries)} of ${totalEntries} entries`;

  const allChecked = pageUsers.length > 0 && pageUsers.every((u) => checkedIds.includes(u.id));
  const someChecked = pageUsers.some((u) => checkedIds.includes(u.id));

  function handleSearchChange(value) {
    setSearchTerm(value);
    clearTimeout(searchDebounce.current);
    searchDebounce.current = setTimeout(() => setCurrentPage(1), 300);
  }

  function toggleAll(checked) {
    if (checked) {
      setCheckedIds(Array.from(new Set([...checkedIds, ...pageUsers.map((u) => u.id)])));
    } else {
      setCheckedIds(checkedIds.filter((id) => !pageUsers.some((u) => u.id === id)));
    }
  }

  function toggleRow(id, checked) {
    setCheckedIds(checked ? [...checkedIds, id] : checkedIds.filter((x) => x !== id));
  }

  // ---- legacy showEditModal save handler ----
  async function saveEdit() {
    if (!editUser) return;
    const name = editForm.name.trim();
    const email = editForm.email.trim();
    if (!name || !email) {
      showToast('Please fill in all fields', 'error');
      return;
    }
    setEditSaving(true);
    const nameParts = name.split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ');
    try {
      await fetchJson(`/api/users/${editUser.id}`, {
        method: 'PUT',
        body: JSON.stringify({ firstName, lastName, email, role: editForm.role, status: editForm.status }),
      });
      showToast('User updated successfully!');
      setEditUser(null);
      await loadUsers();
    } catch (error) {
      console.error('Failed to update user:', error);
      showToast(`Failed to update user: ${error.message || 'Please try again.'}`, 'error');
    } finally {
      setEditSaving(false);
    }
  }

  // ---- legacy showDeleteModal confirm handler ----
  async function confirmDelete() {
    if (!deleteUser) return;
    try {
      await fetchJson(`/api/users/${deleteUser.id}`, { method: 'DELETE' });
      showToast('User deleted successfully!');
      setDeleteUser(null);
      await loadUsers();
    } catch (error) {
      console.error('Failed to delete user:', error);
      showToast('Failed to delete user. Please try again.', 'error');
    }
  }

  // ---- legacy showAddUserModal create handler ----
  async function createUser() {
    const name = addForm.name.trim();
    const email = addForm.email.trim();
    const { status, password } = addForm;
    if (!name || !email || !password) {
      showToast('Please fill in all mandatory fields', 'error');
      return;
    }
    if (password.length < 6) {
      showToast('Password must be at least 6 characters', 'error');
      return;
    }
    const nameParts = name.split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ');
    setCreating(true);
    try {
      await fetchJson('/api/users', {
        method: 'POST',
        body: JSON.stringify({ firstName, lastName, name, email, role: 'Supervisor', status, password }),
      });
      setNewUserDetails({ name, email, initials: getInitials(name), status, password });
      setAddOpen(false);
      await loadUsers();
    } catch (error) {
      console.error('Failed to create user:', error);
      showToast(`Failed to create user: ${error.message || 'Unknown error'}`, 'error');
    } finally {
      setCreating(false);
    }
  }

  function handleLogout() {
    if (window.confirm('Logout?')) {
      localStorage.clear();
      window.location.assign('/select-role');
    }
  }

  return (
    <div className="user-management-page">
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
          <h1>User Management</h1>
          <p>Manage system access across all roles.</p>
        </div>
      </div>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="main-content">
        <div className="table-container">
          <div className="table-header">
            <div className="table-filters">
              <button className="btn-filter" onClick={() => setFilterOpen(true)}>
                <svg viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                </svg>
                Filter
              </button>
              <button className="btn-primary" onClick={() => setAddOpen(true)}>
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  stroke="currentColor"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ marginRight: 8, verticalAlign: 'middle' }}
                >
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                Add User
              </button>
            </div>
            <div className="search-input-wrapper">
              <svg className="search-icon" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                type="text"
                className="search-input"
                placeholder="Search users by name or email..."
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th className="col-checkbox">
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={allChecked}
                    ref={(el) => {
                      if (el) el.indeterminate = someChecked && !allChecked;
                    }}
                    onChange={(e) => toggleAll(e.target.checked)}
                  />
                </th>
                <th className="col-user">User</th>
                <th className="col-role">Role</th>
                <th className="col-status">Status</th>
                <th className="col-login">Last Login</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="loading">
                    Loading users...
                  </td>
                </tr>
              ) : pageUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="no-data">
                    No users found
                  </td>
                </tr>
              ) : (
                pageUsers.map((user) => (
                  <tr key={user.id}>
                    <td className="col-checkbox">
                      <input
                        type="checkbox"
                        className="checkbox"
                        checked={checkedIds.includes(user.id)}
                        onChange={(e) => toggleRow(user.id, e.target.checked)}
                      />
                    </td>
                    <td className="col-user">
                      <div className="user-cell">
                        <div className="user-avatar">{user.initials}</div>
                        <div className="user-info">
                          <span className="user-name">{user.name || `${user.firstName} ${user.lastName}`}</span>
                          <span className="user-email">{user.email || 'N/A'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="col-role">
                      <span className={`badge ${getRoleBadgeClass(user.role)}`}>{formatRole(user.role)}</span>
                    </td>
                    <td className="col-status">
                      <span className={`badge ${getStatusBadgeClass(user.status)}`}>{formatStatus(user.status)}</span>
                    </td>
                    <td className="col-login">{user.lastLogin}</td>
                    <td className="col-actions">
                      <div className="action-buttons">
                        <button
                          className="btn-action"
                          title="View"
                          onClick={() =>
                            setViewUser({
                              ...user,
                              name: user.name || `${user.firstName} ${user.lastName}`,
                            })
                          }
                        >
                          {VIEW_SVG}
                        </button>
                        <button
                          className="btn-action"
                          title="Edit"
                          onClick={() => {
                            setEditUser(user);
                            setEditForm({
                              name: user.name || `${user.firstName} ${user.lastName}` || '',
                              email: user.email || '',
                              role: FILTER_ROLES.includes(user.role) ? user.role : 'Supervisor',
                              status: user.status || 'active',
                            });
                          }}
                        >
                          {EDIT_SVG}
                        </button>
                        <button
                          className="btn-action"
                          title="Delete"
                          onClick={() =>
                            setDeleteUser({ ...user, name: user.name || `${user.firstName} ${user.lastName}` || '' })
                          }
                        >
                          {DELETE_SVG}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="table-footer">
            <div className="table-footer-info">{footerInfo}</div>
            <div className="pagination">
              <button
                className="btn-pagination"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => p - 1)}
              >
                Previous
              </button>
              <button
                className="btn-pagination"
                disabled={currentPage >= totalPages || totalPages === 0}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* ==================== VIEW USER MODAL ==================== */}
      {viewUser && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setViewUser(null)}>
          <div className="modal-content">
            <div className="modal-header">
              <h2>User Details</h2>
              <button className="modal-close" onClick={() => setViewUser(null)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="user-detail-header">
                <div className="user-detail-avatar">{viewUser.initials}</div>
                <div className="user-detail-info">
                  <h3>{viewUser.name}</h3>
                  <p>{viewUser.email || 'N/A'}</p>
                </div>
              </div>
              <div className="user-detail-grid">
                <div className="detail-item">
                  <span className="detail-label">Role</span>
                  <span className={`badge ${getRoleBadgeClass(viewUser.role)}`}>{formatRole(viewUser.role)}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Status</span>
                  <span className={`badge ${getStatusBadgeClass(viewUser.status)}`}>{formatStatus(viewUser.status)}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Last Login</span>
                  <span className="detail-value">{viewUser.lastLogin}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">User ID</span>
                  <span className="detail-value">USR-{String(viewUser.id).padStart(3, '0')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== EDIT USER MODAL ==================== */}
      {editUser && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setEditUser(null)}>
          <div className="modal-content">
            <div className="modal-header">
              <h2>Edit User</h2>
              <button className="modal-close" onClick={() => setEditUser(null)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="editName">Full Name</label>
                <input
                  type="text"
                  id="editName"
                  className="form-input"
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label htmlFor="editEmail">Email Address</label>
                <input
                  type="email"
                  id="editEmail"
                  className="form-input"
                  value={editForm.email}
                  onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label htmlFor="editRole">Role</label>
                <select
                  id="editRole"
                  className="form-input"
                  value={editForm.role}
                  onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))}
                >
                  <option value="Supervisor">Supervisor</option>
                  <option value="Farmer">Farmer</option>
                  <option value="Worker">Worker</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="editStatus">Status</label>
                <select
                  id="editStatus"
                  className="form-input"
                  value={editForm.status}
                  onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="blocked">Blocked</option>
                </select>
              </div>
              <div className="modal-actions">
                <button className="btn-secondary" onClick={() => setEditUser(null)}>
                  Cancel
                </button>
                <button className="btn-primary" onClick={saveEdit} disabled={editSaving}>
                  {editSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== DELETE CONFIRM MODAL ==================== */}
      {deleteUser && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setDeleteUser(null)}>
          <div className="modal-content modal-sm">
            <div className="modal-header">
              <h2>Confirm Delete</h2>
              <button className="modal-close" onClick={() => setDeleteUser(null)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <p className="delete-message">
                Are you sure you want to delete <strong>{deleteUser.name}</strong>? This action cannot be undone.
              </p>
              <div className="modal-actions">
                <button className="btn-secondary" onClick={() => setDeleteUser(null)}>
                  Cancel
                </button>
                <button className="btn-danger" onClick={confirmDelete}>
                  Delete User
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== FILTER MODAL ==================== */}
      {filterOpen && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setFilterOpen(false)}>
          <div className="modal-content">
            <div className="modal-header">
              <h2>Filter Users</h2>
              <button className="modal-close" onClick={() => setFilterOpen(false)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="filterRole">Role</label>
                <select
                  id="filterRole"
                  className="form-input"
                  defaultValue={activeFilters.role}
                  ref={(el) => {
                    if (el) el.value = activeFilters.role;
                  }}
                >
                  <option value="">All Roles</option>
                  {FILTER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="filterStatus">Status</label>
                <select
                  id="filterStatus"
                  className="form-input"
                  defaultValue={activeFilters.status}
                  ref={(el) => {
                    if (el) el.value = activeFilters.status;
                  }}
                >
                  <option value="">All Statuses</option>
                  {FILTER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatStatus(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="modal-actions">
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setActiveFilters({ role: '', status: '' });
                    setCurrentPage(1);
                    setFilterOpen(false);
                    showToast('Filters cleared');
                  }}
                >
                  Clear Filters
                </button>
                <button
                  className="btn-primary"
                  onClick={() => {
                    setActiveFilters({
                      role: document.getElementById('filterRole').value,
                      status: document.getElementById('filterStatus').value,
                    });
                    setCurrentPage(1);
                    setFilterOpen(false);
                    showToast('Filters applied');
                  }}
                >
                  Apply Filters
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ADD USER MODAL ==================== */}
      {addOpen && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setAddOpen(false)}>
          <div className="modal-content">
            <div className="modal-header">
              <h2>Add New User</h2>
              <button className="modal-close" onClick={() => setAddOpen(false)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="addName">Full Name</label>
                <input
                  type="text"
                  id="addName"
                  className="form-input"
                  placeholder="e.g. John Doe"
                  value={addForm.name}
                  onChange={(e) => setAddForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label htmlFor="addEmail">Email Address</label>
                <input
                  type="email"
                  id="addEmail"
                  className="form-input"
                  placeholder="e.g. john@example.com"
                  value={addForm.email}
                  onChange={(e) => setAddForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label htmlFor="addRole">Role</label>
                <select id="addRole" className="form-input" defaultValue="Supervisor">
                  <option value="Supervisor" selected>
                    Supervisor
                  </option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="addStatus">Status</label>
                <select
                  id="addStatus"
                  className="form-input"
                  value={addForm.status}
                  onChange={(e) => setAddForm((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="blocked">Blocked</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="addPassword">Temporary Password</label>
                <input
                  type="password"
                  id="addPassword"
                  className="form-input"
                  placeholder="Minimum 6 characters"
                  value={addForm.password}
                  onChange={(e) => setAddForm((f) => ({ ...f, password: e.target.value }))}
                />
              </div>
              <div className="modal-actions">
                <button className="btn-secondary" onClick={() => setAddOpen(false)}>
                  Cancel
                </button>
                <button className="btn-primary" onClick={createUser} disabled={creating}>
                  {creating ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== NEW USER DETAILS MODAL ==================== */}
      {newUserDetails && (
        <div
          className="modal-overlay active"
          onClick={(e) => e.target === e.currentTarget && setNewUserDetails(null)}
        >
          <div className="modal-content">
            <div className="modal-header">
              <h2>New Supervisor Created</h2>
              <button className="modal-close" onClick={() => setNewUserDetails(null)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="user-detail-header">
                <div className="user-detail-avatar">{newUserDetails.initials}</div>
                <div className="user-detail-info">
                  <h3>{newUserDetails.name}</h3>
                  <p>{newUserDetails.email}</p>
                </div>
              </div>
              <div className="user-detail-grid">
                <div className="detail-item">
                  <span className="detail-label">Role</span>
                  <span className="badge badge-supervisor">Supervisor</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Temporary Password</span>
                  <span className="detail-value">{newUserDetails.password}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Status</span>
                  <span className={`badge ${getStatusBadgeClass(newUserDetails.status)}`}>
                    {formatStatus(newUserDetails.status)}
                  </span>
                </div>
              </div>
              <div className="modal-actions">
                <button className="btn-primary" onClick={() => setNewUserDetails(null)}>
                  Done
                </button>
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
