import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './SuperAdminUsers.css';
import './superAdminShared.css';

const ROLE_OPTIONS = [
  { value: 'Farmer', label: 'Farmer' },
  { value: 'Worker', label: 'Worker' },
  { value: 'Supervisor', label: 'Supervisor' },
  { value: 'Admin', label: 'Admin' },
  { value: 'TechnicalAdmin', label: 'Technical Admin' },
  { value: 'OperationsAdmin', label: 'Operations Admin' },
  { value: 'SupervisorVerificationAdmin', label: 'Verification Admin' },
  { value: 'Superuser', label: 'Super Admin' },
];

const CREATE_ROLE_OPTIONS = ROLE_OPTIONS.filter((r) => r.value !== 'Superuser');
const STATUS_OPTIONS = ['active', 'pending', 'disabled', 'blocked'];

export default function SuperAdminUsers() {
  const navigate = useNavigate();

  const [userName, setUserName] = useState('Super Admin');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modal, setModal] = useState(null); // 'create' | 'edit' | 'view'
  const [selectedUser, setSelectedUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [createError, setCreateError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const [createFormKey, setCreateFormKey] = useState(0);

  useEffect(() => {
    const role = localStorage.getItem('userRole');
    if (role !== 'Superuser' && role !== 'Admin') {
      showToast('Access denied.', 'error');
      setTimeout(() => navigate('/admin-role-select'), 1500);
      return;
    }
    setUserName(localStorage.getItem('userName') || 'Super Admin');
    loadUsers();
  }, [navigate]);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') setModal(null);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    document.body.style.overflow = modal ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [modal]);

  function showToast(message, type = 'info') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }

  async function loadUsers() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/users/search?limit=1000', {
        headers: getAuthHeaders(),
      });
      if (!response.ok) throw new Error(`API returned ${response.status}`);
      const json = await response.json();
      const data = unwrapData(json);
      const list = data && data.users ? data.users : [];
      setUsers(Array.isArray(list) ? list : []);
    } catch (e) {
      setError(e.message || 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchQ =
        !q ||
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        String(u.phone || '').includes(q);
      const matchR = !roleFilter || u.role === roleFilter;
      const matchS = !statusFilter || u.status === statusFilter;
      return matchQ && matchR && matchS;
    });
  }, [users, search, roleFilter, statusFilter]);

  const roleCounts = useMemo(() => {
    const counts = {};
    users.forEach((u) => {
      counts[u.role] = (counts[u.role] || 0) + 1;
    });
    return counts;
  }, [users]);

  const inactiveCount = users.filter((u) => u.status !== 'active').length;

  function openCreateModal() {
    setCreateFormKey((k) => k + 1);
    setCreateError('');
    setModal('create');
  }

  function viewUser(user) {
    if (!user) {
      showToast('User not found', 'error');
      return;
    }
    setSelectedUser(user);
    setModal('view');
  }

  function editUser(user) {
    if (!user) {
      showToast('User not found', 'error');
      return;
    }
    setEditingUser(user);
    setModal('edit');
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const firstName = String(fd.get('firstName') || '').trim();
    const lastName = String(fd.get('lastName') || '').trim();
    const email = String(fd.get('email') || '').trim();
    const phone = String(fd.get('phone') || '').trim();
    const password = fd.get('password');
    const role = fd.get('role');
    const status = fd.get('status') || 'active';

    // Validate here (noValidate on the form): the browser's own "Please fill
    // in this field" bubble was easy to miss, so Create User looked dead.
    const problems = [];
    if (!firstName) problems.push('First name is required');
    if (!email) problems.push('Email is required');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push('Enter a valid email address');
    if (!password) problems.push('Password is required');
    else if (String(password).length < 6) problems.push('Password must be at least 6 characters');
    if (!role) problems.push('Select a role');
    if (phone && !/^\d{10,15}$/.test(phone.replace(/[\s+-]/g, ''))) problems.push('Phone must be 10–15 digits');
    if (problems.length) {
      setCreateError(problems.join('. '));
      return;
    }
    setCreateError('');

    setSubmitting(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          firstName,
          lastName,
          name: `${firstName} ${lastName}`.trim(),
          email,
          phone: phone || undefined,
          password,
          role,
          status,
        }),
      });
      if (!res.ok) throw new Error(await readError(res));
      setCreateError('');
      showToast('User created successfully!', 'success');
      setModal(null);
      form.reset();
      await loadUsers();
    } catch (err) {
      // Shown inside the popup (e.g. "Email already exists"), not just a corner toast.
      setCreateError(err.message || 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEditUser(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const id = fd.get('id');
    const name = String(fd.get('name') || '').trim();
    const email = String(fd.get('email') || '').trim();
    const phone = String(fd.get('phone') || '').trim();
    const role = fd.get('role');
    const status = fd.get('status');
    const password = fd.get('password');

    if (!name || !email || !role) {
      showToast('Please fill required fields', 'error');
      return;
    }

    // Disabled selects aren't submitted; keep the stored values for protected accounts.
    const body = isProtectedUser(editingUser)
      ? { name, email }
      : { name, email, role, status };
    if (phone) body.phone = phone;
    if (password) body.password = password;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await readError(res));
      showToast('User updated successfully!', 'success');
      setModal(null);
      await loadUsers();
    } catch (err) {
      showToast(err.message || 'Failed to update user', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteUser(user) {
    if (isProtectedUser(user)) return;
    if (
      !window.confirm(
        `Are you sure you want to permanently delete the user "${user.name || user.email || ''}"?\n\nThis action cannot be undone.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error(await readError(res));
      showToast('User deleted successfully', 'success');
      await loadUsers();
    } catch (err) {
      showToast(err.message || 'Failed to delete user', 'error');
    }
  }

  function handleOverlayClick(e, closeFn) {
    if (e.target === e.currentTarget) closeFn();
  }

  const tableRows = filteredUsers.length
    ? filteredUsers.map((u) => {
        const sc = u.status === 'active' ? 'active' : u.status === 'pending' ? 'pending' : 'disabled';
        return (
          <tr key={u.id}>
            <td>{u.id}</td>
            <td>
              <strong>{u.name || '-'}</strong>
            </td>
            <td>{u.email || u.phone || '-'}</td>
            <td>
              <span className={`badge ${roleBadgeClass(u.role)}`}>{formatRole(u.role)}</span>
            </td>
            <td>
              <span className={`badge ${sc}`}>{u.status || 'N/A'}</span>
            </td>
            <td>{u.createdAt ? formatDate(u.createdAt) : 'N/A'}</td>
            <td className="actions-cell">
              <button className="btn btn-sm btn-info" onClick={() => viewUser(u)} title="View">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
              <button className="btn btn-sm btn-secondary" onClick={() => editUser(u)} title="Edit">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
              </button>
              <button
                className="btn btn-sm btn-danger"
                onClick={() => deleteUser(u)}
                title={isProtectedUser(u) ? 'The Super Admin and your own account cannot be deleted' : 'Delete'}
                disabled={isProtectedUser(u)}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            </td>
          </tr>
        );
      })
    : null;

  return (
    <div className="super-admin-users-page sa-page">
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
              <h1>All Users</h1>
              <p id="welcomeMsg">{userName}</p>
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
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back to Dashboard
          </Link>

          {loading ? (
            <div className="loading">Loading users...</div>
          ) : error ? (
            <div className="empty-state">
              <div className="empty-state-icon">⚠️</div>
              <h3>Failed to load users</h3>
              <p>{error}</p>
              <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={loadUsers}>
                Retry
              </button>
            </div>
          ) : (
            <div className="content-area">
              <div className="top-bar">
                <button className="btn btn-primary" onClick={openCreateModal}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Create New User
                </button>
                <div className="search-filter-group">
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search by name, email or phone..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <select
                    className="filter-select"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                  >
                    <option value="">All Roles</option>
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <select
                    className="filter-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="">All Status</option>
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-card" style={{ borderLeft: '4px solid #266210' }}>
                  <div className="stat-value" style={{ color: '#266210' }}>
                    {users.length}
                  </div>
                  <div className="stat-label">Total Users</div>
                </div>
                <div className="stat-card" style={{ borderLeft: '4px solid #059669' }}>
                  <div className="stat-value" style={{ color: '#059669' }}>
                    {roleCounts['Farmer'] || 0}
                  </div>
                  <div className="stat-label">Farmers</div>
                </div>
                <div className="stat-card" style={{ borderLeft: '4px solid #7C3AED' }}>
                  <div className="stat-value" style={{ color: '#7C3AED' }}>
                    {roleCounts['Supervisor'] || 0}
                  </div>
                  <div className="stat-label">Supervisors</div>
                </div>
                <div className="stat-card" style={{ borderLeft: '4px solid #DC2626' }}>
                  <div className="stat-value" style={{ color: '#DC2626' }}>
                    {inactiveCount}
                  </div>
                  <div className="stat-label">Inactive</div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">All Users</h2>
                  <span className="count-badge">{users.length} users</span>
                </div>
                <div className="table-container">
                  {tableRows ? (
                    <table>
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Name</th>
                          <th>Email / Phone</th>
                          <th>Role</th>
                          <th>Status</th>
                          <th>Joined</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>{tableRows}</tbody>
                    </table>
                  ) : (
                    <div className="empty-state">
                      <div className="empty-state-icon">👥</div>
                      <h3>No users found</h3>
                      <p>Try adjusting your search or filters.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Create User Modal */}
      <div
        className={`modal ${modal === 'create' ? 'active' : ''}`}
        onClick={(e) => handleOverlayClick(e, () => setModal(null))}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h2>Create New User</h2>
            <button className="modal-close" onClick={() => setModal(null)}>
              &times;
            </button>
          </div>
          <form id="createUserForm" key={`create-${createFormKey}`} className="modal-form" onSubmit={handleCreateUser} noValidate>
            <div className="form-row">
              <div className="form-group">
                <label>First Name *</label>
                <input type="text" name="firstName" placeholder="First name" required />
              </div>
              <div className="form-group">
                <label>Last Name</label>
                <input type="text" name="lastName" placeholder="Last name" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Email *</label>
                <input type="email" name="email" placeholder="user@example.com" required />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input type="tel" name="phone" placeholder="10-digit phone" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Password *</label>
                <input type="password" name="password" placeholder="Min 6 characters" minLength={6} required />
              </div>
              <div className="form-group">
                <label>Role *</label>
                <select name="role" required defaultValue="">
                  <option value="">Select role...</option>
                  {CREATE_ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Status</label>
              <div className="radio-group">
                <label className="radio-label">
                  <input type="radio" name="status" value="active" defaultChecked />
                  <span>Active</span>
                </label>
                <label className="radio-label">
                  <input type="radio" name="status" value="pending" />
                  <span>Pending</span>
                </label>
              </div>
            </div>
            {createError && (
              <div className="form-error" role="alert" style={{ margin: '0 0 12px', padding: '10px 12px', borderRadius: 8, background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: 13 }}>
                {createError}
              </div>
            )}
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Edit User Modal */}
      <div
        className={`modal ${modal === 'edit' ? 'active' : ''}`}
        onClick={(e) => handleOverlayClick(e, () => setModal(null))}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h2>Edit User</h2>
            <button className="modal-close" onClick={() => setModal(null)}>
              &times;
            </button>
          </div>
          <form
            id="editUserForm"
            key={`edit-${editingUser ? editingUser.id : 'none'}`}
            className="modal-form"
            onSubmit={handleEditUser}
          >
            <input type="hidden" name="id" value={editingUser ? editingUser.id : ''} readOnly />
            <div className="form-row">
              <div className="form-group">
                <label>Full Name *</label>
                <input type="text" name="name" defaultValue={editingUser ? editingUser.name || '' : ''} required />
              </div>
              <div className="form-group">
                <label>Email *</label>
                <input type="email" name="email" defaultValue={editingUser ? editingUser.email || '' : ''} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Phone</label>
                <input type="tel" name="phone" defaultValue={editingUser ? editingUser.phone || '' : ''} />
              </div>
              <div className="form-group">
                <label>Role *</label>
                <select
                  name="role"
                  defaultValue={editingUser ? editingUser.role || 'Farmer' : 'Farmer'}
                  disabled={isProtectedUser(editingUser)}
                  required
                >
                  {(editingUser && editingUser.role === 'Superuser' ? ROLE_OPTIONS : CREATE_ROLE_OPTIONS).map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Status</label>
                <select
                  name="status"
                  defaultValue={editingUser ? editingUser.status || 'active' : 'active'}
                  disabled={isProtectedUser(editingUser)}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>New Password</label>
                <input type="password" name="password" placeholder="Leave blank to keep current" />
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* View User Modal */}
      <div
        className={`modal ${modal === 'view' ? 'active' : ''}`}
        onClick={(e) => handleOverlayClick(e, () => setModal(null))}
      >
        <div className="modal-content modal-narrow">
          <div className="modal-header">
            <h2>User Details</h2>
            <button className="modal-close" onClick={() => setModal(null)}>
              &times;
            </button>
          </div>
          {selectedUser && (
            <div className="detail-grid">
              <div className="detail-item">
                <div className="detail-label">User ID</div>
                <div className="detail-value">{selectedUser.id}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Full Name</div>
                <div className="detail-value">{selectedUser.name || 'N/A'}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Email</div>
                <div className="detail-value">{selectedUser.email || 'N/A'}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Phone</div>
                <div className="detail-value">{selectedUser.phone || 'N/A'}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Role</div>
                <div className="detail-value">
                  <span className={`badge ${roleBadgeClass(selectedUser.role)}`}>
                    {formatRole(selectedUser.role)}
                  </span>
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Status</div>
                <div className="detail-value">
                  <span className={`badge ${selectedUser.status === 'active' ? 'active' : 'disabled'}`}>
                    {selectedUser.status || 'N/A'}
                  </span>
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Created</div>
                <div className="detail-value">{formatDate(selectedUser.createdAt)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Last Updated</div>
                <div className="detail-value">{formatDate(selectedUser.updatedAt)}</div>
              </div>
            </div>
          )}
          <div className="modal-actions" style={{ padding: '0 20px 20px' }}>
            <button className="btn btn-secondary" onClick={() => setModal(null)}>
              Close
            </button>
          </div>
        </div>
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

  function logout() {
    localStorage.clear();
    window.location.assign('/select-role');
  }
}

function formatRole(role) {
  const map = {
    Superuser: 'Super Admin',
    TechnicalAdmin: 'Technical Admin',
    SupervisorVerificationAdmin: 'Verification Admin',
    OperationsAdmin: 'Operations Admin',
    Admin: 'Admin',
    Supervisor: 'Supervisor',
    Farmer: 'Farmer',
    Worker: 'Worker',
  };
  return map[role] || role;
}

function roleBadgeClass(role) {
  if (role === 'Farmer') return 'badge-farmer';
  if (role === 'Worker') return 'badge-worker';
  if (role === 'Supervisor') return 'badge-supervisor';
  if (['Admin', 'Superuser'].includes(role)) return 'badge-admin';
  if (['TechnicalAdmin', 'OperationsAdmin', 'SupervisorVerificationAdmin'].includes(role)) return 'badge-admin';
  return '';
}

function formatDate(d) {
  if (!d) return 'N/A';
  return new Date(d).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getAuthHeaders() {
  const token = localStorage.getItem('accessToken');
  const headers = { 'Content-Type': 'application/json' };
  const role = localStorage.getItem('userRole');
  const userId = localStorage.getItem('userId');
  if (role) headers['x-role'] = role;
  if (userId) headers['x-user-id'] = userId;
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

function unwrapData(json) {
  if (json && typeof json === 'object' && 'data' in json) return json.data;
  return json;
}

async function readError(res) {
  try {
    const json = await res.json();
    return (json && (json.message || json.error)) || `API returned ${res.status}`;
  } catch (e) {
    return `API returned ${res.status}`;
  }
}

// The Super Admin account and the signed-in user's own account can't be
// deleted or have their role/status changed (the API enforces this too).
function isProtectedUser(user) {
  if (!user) return false;
  return user.role === 'Superuser' || String(user.id) === localStorage.getItem('userId');
}
