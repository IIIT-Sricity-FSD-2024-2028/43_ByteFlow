import { useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { withSecrets } from '../../features/auth/secrets';
import { modalClosed } from '../../features/superAdmin/lifecycle';
import { Toast, useLogout, useModalKeys, usePage, useWrite } from '../../features/superAdmin/pages';
import { selectUi, selectUsers } from '../../features/superAdmin/selectors';
import { fetchUserDirectory, removeUser, saveUser, submitNewUser } from '../../features/superAdmin/slices/usersSlice';
import { openModal, setFilter, setFormError, setFormField, showToast } from '../../features/superAdmin/slices/uiSlice';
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

const reload = (dispatch) => dispatch(fetchUserDirectory());

// All data on this page is read with useSelector and changed by thunks.
export default function SuperAdminUsers() {
  const dispatch = useDispatch();
  const logout = useLogout();
  const write = useWrite();
  const { user: me } = useAuth();
  const createPasswordRef = useRef(null); // passwords must not be readable from the store
  const editPasswordRef = useRef(null);
  const { items: users, status, error } = useSelector(selectUsers);
  const { filters, modal: openForm, form, saving: submitting, formError: createError } = useSelector(selectUi);
  const { search, role: roleFilter, status: statusFilter } = filters.users;
  usePage('users', reload);
  useModalKeys();

  const userName = me?.name || 'Super Admin';
  const loading = status === 'idle' || status === 'loading';
  const loadError = status === 'error' ? error : null;
  const modal = openForm?.type || null;
  const selectedUser = modal === 'view' ? openForm.record : null;
  const editingUser = modal === 'edit' ? openForm.record : null;
  // The Super Admin and the signed-in user's own account cannot be deleted or have
  // their role/status changed (the API enforces this too).
  const isProtectedUser = (u) => Boolean(u) && (u.role === 'Superuser' || String(u.id) === String(me?.id));
  const setFilterValue = (name) => (e) => dispatch(setFilter({ page: 'users', name, value: e.target.value }));
  const field = (name) => ({
    value: form[name],
    onChange: (e) => dispatch(setFormField({ name, value: e.target.value })),
  });
  const setModal = () => dispatch(modalClosed());
  const loadUsers = () => reload(dispatch);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchQ = !q || (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q) || String(u.phone || '').includes(q);
      return matchQ && (!roleFilter || u.role === roleFilter) && (!statusFilter || u.status === statusFilter);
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

  const openCreateModal = () => dispatch(openModal({ type: 'create' }));
  const viewUser = (u) => dispatch(openModal({ type: 'view', record: u }));
  const editUser = (u) =>
    dispatch(openModal({
      type: 'edit',
      record: u,
      form: { id: u.id, name: u.name || '', email: u.email || '', phone: u.phone || '', role: u.role || 'Farmer', status: u.status || 'active' },
    }));

  function handleCreateUser(e) {
    e.preventDefault();
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const password = createPasswordRef.current?.value || '';
    const { role } = form;

    // Validate here (noValidate on the form): the browser's own bubble was easy to miss.
    const problems = [];
    if (!firstName) problems.push('First name is required');
    if (!email) problems.push('Email is required');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.push('Enter a valid email address');
    if (!password) problems.push('Password is required');
    else if (password.length < 6) problems.push('Password must be at least 6 characters');
    if (!role) problems.push('Select a role');
    if (phone && !/^\d{10,15}$/.test(phone.replace(/[\s+-]/g, ''))) problems.push('Phone must be 10–15 digits');
    if (problems.length) {
      dispatch(setFormError(problems.join('. ')));
      return;
    }
    const user = { firstName, lastName, name: `${firstName} ${lastName}`.trim(), email, phone: phone || undefined, role, status: form.status || 'active' };
    write(submitNewUser(withSecrets(user, { password })), 'User created successfully!', reload);
  }

  function handleEditUser(e) {
    e.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const password = editPasswordRef.current?.value || '';
    if (!name || !email || !form.role) {
      dispatch(showToast({ message: 'Please fill required fields', type: 'error' }));
      return;
    }
    // Protected accounts keep their stored role and status.
    const changes = isProtectedUser(editingUser)
      ? { id: form.id, name, email }
      : { id: form.id, name, email, role: form.role, status: form.status };
    if (phone) changes.phone = phone;
    write(saveUser(password ? withSecrets(changes, { password }) : changes), 'User updated successfully!', reload);
  }

  function deleteUser(u) {
    if (isProtectedUser(u)) return;
    if (!window.confirm(`Are you sure you want to permanently delete the user "${u.name || u.email || ''}"?\n\nThis action cannot be undone.`)) return;
    write(removeUser(u.id), 'User deleted successfully', reload);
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
          ) : loadError ? (
            <div className="empty-state">
              <div className="empty-state-icon">⚠️</div>
              <h3>Failed to load users</h3>
              <p>{loadError}</p>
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
                    onChange={setFilterValue('search')}
                  />
                  <select
                    className="filter-select"
                    value={roleFilter}
                    onChange={setFilterValue('role')}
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
                    onChange={setFilterValue('status')}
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
        onClick={(e) => handleOverlayClick(e, setModal)}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h2>Create New User</h2>
            <button className="modal-close" onClick={setModal}>
              &times;
            </button>
          </div>
          <form id="createUserForm" className="modal-form" onSubmit={handleCreateUser} noValidate>
            <div className="form-row">
              <div className="form-group">
                <label>First Name *</label>
                <input type="text" name="firstName" placeholder="First name" required {...field('firstName')} />
              </div>
              <div className="form-group">
                <label>Last Name</label>
                <input type="text" name="lastName" placeholder="Last name" {...field('lastName')} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Email *</label>
                <input type="email" name="email" placeholder="user@example.com" required {...field('email')} />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input type="tel" name="phone" placeholder="10-digit phone" {...field('phone')} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Password *</label>
                <input type="password" name="password" placeholder="Min 6 characters" minLength={6} required ref={createPasswordRef} />
              </div>
              <div className="form-group">
                <label>Role *</label>
                <select name="role" required {...field('role')}>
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
                  <input type="radio" name="status" value="active" checked={form.status === 'active'} onChange={() => dispatch(setFormField({ name: 'status', value: 'active' }))} />
                  <span>Active</span>
                </label>
                <label className="radio-label">
                  <input type="radio" name="status" value="pending" checked={form.status === 'pending'} onChange={() => dispatch(setFormField({ name: 'status', value: 'pending' }))} />
                  <span>Pending</span>
                </label>
              </div>
            </div>
            {createError && (
              <div className="form-error" role="alert">
                {createError}
              </div>
            )}
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={setModal}>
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
        onClick={(e) => handleOverlayClick(e, setModal)}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h2>Edit User</h2>
            <button className="modal-close" onClick={setModal}>
              &times;
            </button>
          </div>
          <form
            id="editUserForm"
            className="modal-form"
            onSubmit={handleEditUser}
          >
            <input type="hidden" name="id" value={form.id} readOnly />
            <div className="form-row">
              <div className="form-group">
                <label>Full Name *</label>
                <input type="text" name="name" required {...field('name')} />
              </div>
              <div className="form-group">
                <label>Email *</label>
                <input type="email" name="email" required {...field('email')} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Phone</label>
                <input type="tel" name="phone" {...field('phone')} />
              </div>
              <div className="form-group">
                <label>Role *</label>
                <select
                  name="role"
                  {...field('role')}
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
                  {...field('status')}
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
                <input type="password" name="password" placeholder="Leave blank to keep current" ref={editPasswordRef} />
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={setModal}>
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
        onClick={(e) => handleOverlayClick(e, setModal)}
      >
        <div className="modal-content modal-narrow">
          <div className="modal-header">
            <h2>User Details</h2>
            <button className="modal-close" onClick={setModal}>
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
            <button className="btn btn-secondary" onClick={setModal}>
              Close
            </button>
          </div>
        </div>
      </div>

      <Toast />
    </div>
  );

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
