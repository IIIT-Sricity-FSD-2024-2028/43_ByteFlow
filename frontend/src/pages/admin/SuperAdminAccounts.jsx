import { useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { withSecrets } from '../../features/auth/secrets';
import { modalClosed } from '../../features/superAdmin/lifecycle';
import { Toast, useLogout, useModalKeys, usePage, useWrite } from '../../features/superAdmin/pages';
import { selectUi, selectUsers } from '../../features/superAdmin/selectors';
import {
  fetchAdminAccounts,
  removeAdmin,
  saveAdmin,
  setAdminStatus,
  submitNewAdmin,
} from '../../features/superAdmin/slices/usersSlice';
import { openModal, setFilter, setFormError, setFormField, showToast } from '../../features/superAdmin/slices/uiSlice';
import './SuperAdminAccounts.css';
import './superAdminShared.css';

const CREATE_ROLE_OPTIONS = [
  { value: '', label: 'Select role...' },
  { value: 'TechnicalAdmin', label: 'Technical Admin' },
  { value: 'SupervisorVerificationAdmin', label: 'Verification Admin' },
  { value: 'OperationsAdmin', label: 'Operations Admin' },
  { value: 'Admin', label: 'Admin' },
];

const EDIT_ROLE_OPTIONS = CREATE_ROLE_OPTIONS.filter((o) => o.value !== '');

const FILTER_ROLE_OPTIONS = [
  { value: '', label: 'All Roles' },
  { value: 'Superuser', label: 'Super Admin' },
  { value: 'Admin', label: 'Admin' },
  { value: 'TechnicalAdmin', label: 'Technical Admin' },
  { value: 'SupervisorVerificationAdmin', label: 'Verification Admin' },
  { value: 'OperationsAdmin', label: 'Operations Admin' },
];

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All Status' },
  { value: 'active', label: 'Active' },
  { value: 'disabled', label: 'Inactive' },
];

function formatRole(role) {
  const roleMap = {
    Superuser: 'Super Admin',
    TechnicalAdmin: 'Technical Admin',
    SupervisorVerificationAdmin: 'Verification Admin',
    OperationsAdmin: 'Operations Admin',
    Admin: 'Admin',
    Admin1: 'Admin 1',
    Admin2: 'Admin 2',
    Admin3: 'Admin 3',
  };
  return roleMap[role] || role;
}

function formatDate(dateString) {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getDepartment(role) {
  const d = {
    TechnicalAdmin: 'Technical',
    SupervisorVerificationAdmin: 'Verification',
    OperationsAdmin: 'Operations',
    Admin: 'Administration',
    Superuser: 'System',
  };
  return d[role] || 'General';
}

const reload = (dispatch) => dispatch(fetchAdminAccounts());

// All data on this page is read with useSelector and changed by thunks.
export default function SuperAdminAccounts() {
  const dispatch = useDispatch();
  const logout = useLogout();
  const write = useWrite();
  const passwordRef = useRef(null); // a password must not be readable from the store
  const { items: admins, status, error } = useSelector(selectUsers);
  const { filters, modal, form, saving, formError } = useSelector(selectUi);
  const { search, role: roleFilter, status: statusFilter } = filters.accounts;
  usePage('accounts', reload);
  useModalKeys();

  const loading = status === 'idle' || status === 'loading';
  const loadError = status === 'error' ? error : null;
  const activeModal = modal?.type || null;
  const viewAdmin = activeModal === 'view' ? modal.record : null;
  const setFilterValue = (name) => (e) => dispatch(setFilter({ page: 'accounts', name, value: e.target.value }));
  const field = (name) => ({
    value: form[name],
    onChange: (e) => dispatch(setFormField({ name, value: e.target.value })),
  });
  const close = () => dispatch(modalClosed());
  const loadData = () => reload(dispatch);

  const query = search.trim().toLowerCase();
  const filteredAdmins = admins.filter(
    (a) =>
      (!query || (a.name || '').toLowerCase().includes(query) || (a.email || '').toLowerCase().includes(query)) &&
      (!roleFilter || a.role === roleFilter) &&
      (!statusFilter || a.status === statusFilter),
  );
  const activeCount = admins.filter((a) => a.status === 'active').length;
  const inactiveCount = admins.filter((a) => a.status !== 'active').length;

  const openCreateModal = () => dispatch(openModal({ type: 'create' }));
  const openViewModal = (admin) => dispatch(openModal({ type: 'view', record: admin }));
  const openEditModal = (admin) =>
    dispatch(openModal({
      type: 'edit',
      record: admin,
      form: { id: admin.id, name: admin.name || '', email: admin.email || '', role: admin.role || '', status: admin.status || 'active' },
    }));

  function handleCreateAdmin(e) {
    e.preventDefault();
    const password = passwordRef.current?.value || '';
    const admin = { name: form.name.trim(), email: form.email.trim(), role: form.role, status: form.status || 'active' };
    if (!admin.name || !admin.email || !password || !admin.role) {
      dispatch(setFormError('Please fill in all required fields'));
      dispatch(showToast({ message: 'Please fill in all required fields', type: 'error' }));
      return;
    }
    write(submitNewAdmin(withSecrets(admin, { password })), 'Admin account created successfully!', reload);
  }

  function handleEditAdmin(e) {
    e.preventDefault();
    const changes = { id: form.id, name: form.name.trim(), email: form.email.trim(), role: form.role, status: form.status };
    if (!changes.name || !changes.email || !changes.role) {
      dispatch(showToast({ message: 'Please fill in all required fields', type: 'error' }));
      return;
    }
    write(saveAdmin(changes), 'Admin account updated successfully!', reload);
  }

  function toggleAdminStatus(adminId, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'disabled' : 'active';
    const action = newStatus === 'disabled' ? 'deactivate' : 'activate';
    if (!window.confirm(`Are you sure you want to ${action} this admin account?`)) return;
    write(setAdminStatus({ id: adminId, status: newStatus }), `Admin account ${action}d successfully`, reload);
  }

  function deleteAdmin(id, name) {
    if (!window.confirm(`Are you sure you want to permanently delete the admin account "${name}"?\n\nThis action cannot be undone.`)) return;
    write(removeAdmin(id), 'Admin account deleted successfully', reload);
  }

  function renderAdminTable(list) {
    if (!list || list.length === 0) {
      return (
        <div className="empty-state">
          <div className="empty-state-icon">👤</div>
          <h3>No admin accounts found</h3>
          <p>Create the first admin account to get started.</p>
        </div>
      );
    }

    return (
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Department</th>
            <th>Status</th>
            <th>Created</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {list.map((admin) => (
            <tr key={admin.id} data-admin-id={admin.id}>
              <td>
                <strong>{admin.name || 'N/A'}</strong>
              </td>
              <td>{admin.email || 'N/A'}</td>
              <td>
                <span className="badge role-badge">{formatRole(admin.role)}</span>
              </td>
              <td>{getDepartment(admin.role)}</td>
              <td>
                <span className={`badge ${admin.status === 'active' ? 'active' : 'disabled'}`}>
                  {admin.status === 'active' ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td>{admin.createdAt ? formatDate(admin.createdAt) : 'N/A'}</td>
              <td className="actions-cell">
                <button
                  className="btn btn-sm btn-info"
                  onClick={() => openViewModal(admin)}
                  title="View Details"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
                {admin.role !== 'Superuser' ? (
                  <>
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() => openEditModal(admin)}
                      title="Edit"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button
                      className={`btn btn-sm ${admin.status === 'active' ? 'btn-warning' : 'btn-success'}`}
                      onClick={() => toggleAdminStatus(admin.id, admin.status)}
                      title={admin.status === 'active' ? 'Deactivate' : 'Activate'}
                    >
                      {admin.status === 'active' ? (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                        </svg>
                      ) : (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                          <polyline points="22 4 12 14.01 9 11.01" />
                        </svg>
                      )}
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => deleteAdmin(admin.id, admin.name || admin.email)}
                      title="Delete"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  </>
                ) : (
                  <span className="protected-label">Protected</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <div className="super-admin-accounts-page sa-page">
      <div className="dashboard-wrapper">
        <header className="main-header">
          <div className="header-left">
            <div className="logo">
              <svg viewBox="0 0 32 32" fill="none" width="40" height="40">
                <rect width="32" height="32" rx="6" fill="#266210" />
                <path
                  d="M16 6L18.5 11L24 12L20 16L21 22L16 19L11 22L12 16L8 12L13.5 11L16 6Z"
                  fill="white"
                />
              </svg>
            </div>
            <div className="header-title-group">
              <h1>Admin Accounts</h1>
              <p>Super Admin</p>
            </div>
          </div>
          <div className="header-actions">
            <button className="sa-logout-btn" onClick={logout}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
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
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back to Dashboard
          </Link>

          <div id="contentArea" className="content-area">
            {loading ? (
              <div className="loading">Loading admin accounts...</div>
            ) : loadError ? (
              <div className="empty-state">
                <div className="empty-state-icon">⚠️</div>
                <h3>Failed to load admin accounts</h3>
                <p>{loadError}</p>
                <button
                  className="btn btn-primary"
                  onClick={() => loadData()}
                  style={{ marginTop: 12 }}
                >
                  Retry
                </button>
              </div>
            ) : (
              <>
                <div className="top-bar">
                  <button className="btn btn-primary" onClick={openCreateModal}>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    Create New Admin
                  </button>
                  <div className="search-filter-group">
                    <input
                      type="text"
                      className="search-input"
                      id="adminSearch"
                      placeholder="Search by name or email..."
                      value={search}
                      onChange={setFilterValue('search')}
                    />
                    <select
                      className="filter-select"
                      id="roleFilter"
                      value={roleFilter}
                      onChange={setFilterValue('role')}
                    >
                      {FILTER_ROLE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <select
                      className="filter-select"
                      id="statusFilter"
                      value={statusFilter}
                      onChange={setFilterValue('status')}
                    >
                      {STATUS_FILTER_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="stats-grid">
                  <div className="stat-card" style={{ borderLeft: '4px solid #266210' }}>
                    <div className="stat-value" style={{ color: '#266210' }}>
                      {admins.length}
                    </div>
                    <div className="stat-label">Total Admins</div>
                  </div>
                  <div className="stat-card" style={{ borderLeft: '4px solid #059669' }}>
                    <div className="stat-value" style={{ color: '#059669' }}>
                      {activeCount}
                    </div>
                    <div className="stat-label">Active</div>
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
                    <h2 className="card-title">Admin Accounts</h2>
                    <span className="admin-count-badge">{admins.length} accounts</span>
                  </div>
                  <div className="table-container" id="adminTableContainer">
                    {renderAdminTable(filteredAdmins)}
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>

      {/* Create Admin Modal */}
      <div
        id="createAdminModal"
        className={`modal ${activeModal === 'create' ? 'active' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h2>Create Admin Account</h2>
            <button className="modal-close" onClick={close}>
              &times;
            </button>
          </div>
          <form id="createAdminForm" className="modal-form" onSubmit={handleCreateAdmin}>
            <div className="form-row">
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  name="name"
                  placeholder="Enter full name"
                  required
                  {...field('name')}
                />
              </div>
              <div className="form-group">
                <label>Email Address *</label>
                <input
                  type="email"
                  name="email"
                  placeholder="admin@example.com"
                  required
                  {...field('email')}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Password *</label>
                <input
                  type="password"
                  name="password"
                  placeholder="Min 6 characters"
                  minLength="6"
                  required
                  ref={passwordRef}
                />
              </div>
              <div className="form-group">
                <label>Admin Role *</label>
                <select
                  name="role"
                  required
                  {...field('role')}
                >
                  {CREATE_ROLE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Account Status</label>
              <div className="radio-group">
                <label className="radio-label">
                  <input
                    type="radio"
                    name="status"
                    value="active"
                    checked={form.status === 'active'}
                    onChange={() => dispatch(setFormField({ name: 'status', value: 'active' }))}
                  />
                  <span>Active</span>
                </label>
                <label className="radio-label">
                  <input
                    type="radio"
                    name="status"
                    value="disabled"
                    checked={form.status === 'disabled'}
                    onChange={() => dispatch(setFormField({ name: 'status', value: 'disabled' }))}
                  />
                  <span>Inactive</span>
                </label>
              </div>
            </div>
            {formError && <div className="form-error" role="alert">{formError}</div>}
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={close}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Edit Admin Modal */}
      <div
        id="editAdminModal"
        className={`modal ${activeModal === 'edit' ? 'active' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h2>Edit Admin Account</h2>
            <button className="modal-close" onClick={close}>
              &times;
            </button>
          </div>
          <form id="editAdminForm" className="modal-form" onSubmit={handleEditAdmin}>
            <input type="hidden" name="id" id="editAdminId" value={form.id} readOnly />
            <div className="form-row">
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  name="name"
                  id="editAdminName"
                  required
                  {...field('name')}
                />
              </div>
              <div className="form-group">
                <label>Email Address *</label>
                <input
                  type="email"
                  name="email"
                  id="editAdminEmail"
                  required
                  {...field('email')}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Admin Role *</label>
                <select
                  name="role"
                  id="editAdminRole"
                  required
                  {...field('role')}
                >
                  {EDIT_ROLE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Status</label>
                <select
                  name="status"
                  id="editAdminStatus"
                  {...field('status')}
                >
                  <option value="active">Active</option>
                  <option value="disabled">Inactive</option>
                </select>
              </div>
            </div>
            {formError && <div className="form-error" role="alert">{formError}</div>}
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={close}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* View Admin Modal */}
      <div
        id="viewAdminModal"
        className={`modal ${activeModal === 'view' ? 'active' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="modal-content modal-narrow">
          <div className="modal-header">
            <h2>Admin Details</h2>
            <button className="modal-close" onClick={close}>
              &times;
            </button>
          </div>
          <div id="viewAdminContent">
            {viewAdmin && (
              <div className="detail-grid">
                <div className="detail-item">
                  <div className="detail-label">Full Name</div>
                  <div className="detail-value">{viewAdmin.name || 'N/A'}</div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Email</div>
                  <div className="detail-value">{viewAdmin.email || 'N/A'}</div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Phone</div>
                  <div className="detail-value">{viewAdmin.phone || 'N/A'}</div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Role</div>
                  <div className="detail-value">
                    <span className="badge role-badge">{formatRole(viewAdmin.role)}</span>
                  </div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Department</div>
                  <div className="detail-value">{getDepartment(viewAdmin.role)}</div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Status</div>
                  <div className="detail-value">
                    <span
                      className={`badge ${viewAdmin.status === 'active' ? 'active' : 'disabled'}`}
                    >
                      {viewAdmin.status === 'active' ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Created</div>
                  <div className="detail-value">
                    {viewAdmin.createdAt ? formatDate(viewAdmin.createdAt) : 'N/A'}
                  </div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">Last Updated</div>
                  <div className="detail-value">
                    {viewAdmin.updatedAt ? formatDate(viewAdmin.updatedAt) : 'N/A'}
                  </div>
                </div>
                <div className="detail-item">
                  <div className="detail-label">User ID</div>
                  <div className="detail-value">{viewAdmin.id}</div>
                </div>
              </div>
            )}
          </div>
          <div className="modal-actions" style={{ padding: '0 20px 20px' }}>
            <button className="btn btn-secondary" onClick={close}>
              Close
            </button>
          </div>
        </div>
      </div>

      <Toast />
    </div>
  );
}
