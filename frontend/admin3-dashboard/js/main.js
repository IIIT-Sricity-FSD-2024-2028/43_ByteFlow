let users = [];
let filteredUsers = [];
let currentPage = 1;
const perPage = 15;
let isLoading = false;
let deleteTargetId = null;
let editTargetId = null;

document.addEventListener('DOMContentLoaded', async function() {
  initHeaderUser();
  await loadUsers();
  setupEventListeners();

  if (typeof api !== 'undefined') {
    api.on('users:change', ({ action, data }) => {
      console.log('User change received:', action, data);
      loadUsers();
    });
    const role = localStorage.getItem('userRole') || 'Admin3';
    api.registerSocket(role);
  }
});

function initHeaderUser() {
  const userName = localStorage.getItem('userName') || 'Admin3';
  const userRole = localStorage.getItem('userRole') || 'Admin3';
  const avatarEl = document.getElementById('headerAvatar');
  const nameEl = document.getElementById('headerUserName');
  const roleEl = document.getElementById('headerUserRole');

  if (avatarEl && userName) {
    const initials = userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    avatarEl.textContent = initials || 'A3';
  }
  if (nameEl) nameEl.textContent = userName;
  if (roleEl) roleEl.textContent = formatRoleForDisplay(userRole);
}

function formatRoleForDisplay(role) {
  const roleMap = {
    'SUPERUSER': 'Superuser',
    'ADMIN1': 'Admin 1',
    'ADMIN2': 'Admin 2',
    'ADMIN3': 'Admin 3',
    'MASTER': 'Master Admin',
    'SUPERVISOR': 'Supervisor',
    'FARMER': 'Farmer',
    'WORKER': 'Worker'
  };
  return roleMap[role] || role;
}

function setupEventListeners() {
  const searchInput = document.getElementById('searchInput');
  const roleFilter = document.getElementById('roleFilter');
  const statusFilter = document.getElementById('statusFilter');
  const refreshBtn = document.getElementById('refreshBtn');

  if (searchInput) {
    searchInput.addEventListener('input', debounce(() => applyFilters(), 300));
  }
  if (roleFilter) {
    roleFilter.addEventListener('change', applyFilters);
  }
  if (statusFilter) {
    statusFilter.addEventListener('change', applyFilters);
  }
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => loadUsers());
  }

  // Logout modal
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutModal = document.getElementById('logoutModal');
  const cancelLogout = document.getElementById('cancelLogout');
  const confirmLogout = document.getElementById('confirmLogout');

  if (logoutBtn) logoutBtn.addEventListener('click', () => logoutModal.classList.add('active'));
  if (cancelLogout) cancelLogout.addEventListener('click', () => logoutModal.classList.remove('active'));
  if (confirmLogout) confirmLogout.addEventListener('click', doLogout);
  if (logoutModal) logoutModal.addEventListener('click', (e) => { if (e.target === logoutModal) logoutModal.classList.remove('active'); });

  // Delete confirmation modal
  const deleteModal = document.getElementById('deleteConfirmModal');
  const cancelDelete = document.getElementById('cancelDelete');
  const confirmDelete = document.getElementById('confirmDelete');

  if (cancelDelete) cancelDelete.addEventListener('click', () => deleteModal.classList.remove('active'));
  if (confirmDelete) confirmDelete.addEventListener('click', executeDelete);
  if (deleteModal) deleteModal.addEventListener('click', (e) => { if (e.target === deleteModal) deleteModal.classList.remove('active'); });

  // Edit user modal
  const editModal = document.getElementById('editUserModal');
  const closeEditModal = document.getElementById('closeEditModal');
  const cancelEditUser = document.getElementById('cancelEditUser');
  const saveEditUser = document.getElementById('saveEditUser');

  if (closeEditModal) closeEditModal.addEventListener('click', () => editModal.classList.remove('active'));
  if (cancelEditUser) cancelEditUser.addEventListener('click', () => editModal.classList.remove('active'));
  if (editModal) editModal.addEventListener('click', (e) => { if (e.target === editModal) editModal.classList.remove('active'); });
  if (saveEditUser) saveEditUser.addEventListener('click', executeEditUser);
}

async function loadUsers() {
  if (isLoading) return;
  isLoading = true;
  showLoading(true);

  try {
    const allUsers = await api.getUsers() || [];
    users = allUsers.map(user => ({
      ...user,
      initials: getInitials(user.name || user.firstName || ''),
      joinedDate: formatJoinedDate(user.createdAt || user.joinedDate)
    }));
    filteredUsers = [...users];
    currentPage = 1;
    renderTable();
    updateStats();
  } catch (error) {
    console.error('Failed to load users:', error);
    showToast('Failed to load users. Please try again.', 'error');
  } finally {
    isLoading = false;
    showLoading(false);
  }
}

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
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

function showLoading(show) {
  const tableBody = document.getElementById('userTableBody');
  if (!tableBody) return;
  if (show) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="loading-row">
          <div class="loading-spinner"></div>
          <span>Loading users...</span>
        </td>
      </tr>
    `;
  }
}

function updateStats() {
  const total = users.length;
  const active = users.filter(u => u.status === 'active' || u.status === 'VERIFIED').length;
  const blocked = users.filter(u => u.status === 'blocked').length;
  const pending = users.filter(u => u.status === 'pending' || u.status === 'PENDING_VERIFICATION').length;

  const totalEl = document.getElementById('total-users');
  const activeEl = document.getElementById('active-users');
  const blockedEl = document.getElementById('blocked-users');
  const pendingEl = document.getElementById('pending-approvals');

  if (totalEl) totalEl.textContent = total;
  if (activeEl) activeEl.textContent = active;
  if (blockedEl) blockedEl.textContent = blocked;
  if (pendingEl) pendingEl.textContent = pending;
}

function applyFilters() {
  const searchInput = document.getElementById('searchInput');
  const roleFilter = document.getElementById('roleFilter');
  const statusFilter = document.getElementById('statusFilter');

  const searchTerm = searchInput?.value.toLowerCase() || '';
  const roleTerm = roleFilter?.value || '';
  const statusTerm = statusFilter?.value || '';

  filteredUsers = users.filter(user => {
    const name = (user.name || user.firstName + ' ' + user.lastName || '').toLowerCase();
    const email = (user.email || '').toLowerCase();
    const phone = (user.phone || '').toLowerCase();
    const role = (user.role || '').toLowerCase();
    const status = (user.status || '').toLowerCase();

    const matchesSearch = !searchTerm || name.includes(searchTerm) || email.includes(searchTerm) || phone.includes(searchTerm);
    const matchesRole = !roleTerm || role === roleTerm.toLowerCase();
    const matchesStatus = !statusTerm || status === statusTerm.toLowerCase();

    return matchesSearch && matchesRole && matchesStatus;
  });

  currentPage = 1;
  renderTable();
}

function renderTable() {
  const tableBody = document.getElementById('userTableBody');
  if (!tableBody) return;

  const start = (currentPage - 1) * perPage;
  const end = start + perPage;
  const pageUsers = filteredUsers.slice(start, end);

  if (pageUsers.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 40px; color: var(--text-secondary);">
          No users found
        </td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = '';

  pageUsers.forEach(user => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <div class="user-cell">
          <div class="user-avatar">${user.initials}</div>
          <div class="user-info">
            <span class="user-name">${user.name || user.firstName + ' ' + (user.lastName || '')}</span>
            <span class="user-email">${user.email || 'No email'}</span>
          </div>
        </div>
      </td>
      <td class="contact-cell">
        <span class="contact-main">${user.email || 'No email'}</span>
        ${user.phone ? `<span class="contact-secondary">${user.phone}</span>` : ''}
      </td>
      <td><span class="badge ${getRoleBadgeClass(user.role)}">${formatRole(user.role)}</span></td>
      <td><span class="badge ${getStatusBadgeClass(user.status)}">${formatStatus(user.status)}</span></td>
      <td>${user.joinedDate}</td>
      <td style="text-align: right;">
        <div class="action-buttons">
          <button class="btn-action ${user.status === 'blocked' ? 'btn-action-enable' : 'btn-action-disable'}"
                  title="${user.status === 'blocked' ? 'Enable User' : 'Disable User'}"
                  data-id="${user.id}"
                  data-action="toggle">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              ${user.status === 'blocked'
                ? '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>'
                : '<circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line>'
              }
            </svg>
          </button>
          <button class="btn-action" title="Edit User" data-id="${user.id}" data-action="edit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
          </button>
          <button class="btn-action btn-action-delete" title="Delete User" data-id="${user.id}" data-action="delete">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              <line x1="10" y1="11" x2="10" y2="17"></line>
              <line x1="14" y1="11" x2="14" y2="17"></line>
            </svg>
          </button>
        </div>
      </td>
    `;
    tableBody.appendChild(tr);
  });

  bindActionButtons();
}

function bindActionButtons() {
  document.querySelectorAll('#userTableBody .btn-action[data-action="toggle"]').forEach(btn => {
    btn.addEventListener('click', function() {
      const userId = parseInt(this.dataset.id);
      const user = users.find(u => u.id === userId);
      if (user) toggleUserStatus(userId, user.status);
    });
  });

  document.querySelectorAll('#userTableBody .btn-action[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', function() {
      const userId = parseInt(this.dataset.id);
      const user = users.find(u => u.id === userId);
      if (user) showEditModal(user);
    });
  });

  document.querySelectorAll('#userTableBody .btn-action[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', function() {
      const userId = parseInt(this.dataset.id);
      const user = users.find(u => u.id === userId);
      if (user) showDeleteConfirm(userId, user);
    });
  });
}

async function toggleUserStatus(userId, currentStatus) {
  const newStatus = currentStatus === 'blocked' ? 'active' : 'blocked';
  const actionText = newStatus === 'active' ? 'enable' : 'disable';

  try {
    await api.updateUser(userId, { status: newStatus });
    showToast(`User ${actionText}d successfully!`, 'success');
    await loadUsers();
  } catch (error) {
    console.error(`Failed to ${actionText} user:`, error);
    showToast(`Failed to ${actionText} user. Please try again.`, 'error');
  }
}

function showEditModal(user) {
  editTargetId = user.id;
  const modal = document.getElementById('editUserModal');

  document.getElementById('editUserName').value = user.name || user.firstName + ' ' + (user.lastName || '');
  document.getElementById('editUserEmail').value = user.email || '';
  document.getElementById('editUserPhone').value = user.phone || '';
  document.getElementById('editUserRole').value = user.role || '';
  document.getElementById('editUserStatus').value = user.status || 'active';

  modal.classList.add('active');
}

async function executeEditUser() {
  if (!editTargetId) return;

  const saveBtn = document.getElementById('saveEditUser');
  const originalText = saveBtn.textContent;
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';

  const name = document.getElementById('editUserName').value.trim();
  const email = document.getElementById('editUserEmail').value.trim();
  const phone = document.getElementById('editUserPhone').value.trim();
  const role = document.getElementById('editUserRole').value;
  const status = document.getElementById('editUserStatus').value;

  if (!name || !email) {
    showToast('Please fill in required fields', 'error');
    saveBtn.disabled = false;
    saveBtn.textContent = originalText;
    return;
  }

  const nameParts = name.split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ');

  try {
    await api.updateUser(editTargetId, {
      firstName,
      lastName,
      email,
      phone,
      role,
      status
    });
    showToast('User updated successfully!', 'success');
    const modal = document.getElementById('editUserModal');
    modal.classList.remove('active');
    await loadUsers();
  } catch (error) {
    console.error('Failed to update user:', error);
    showToast('Failed to update user. Please try again.', 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = originalText;
  }
}

function showDeleteConfirm(userId, user) {
  deleteTargetId = userId;
  const name = user.name || user.firstName + ' ' + (user.lastName || '') || 'User';
  const messageEl = document.getElementById('deleteConfirmMessage');
  if (messageEl) {
    messageEl.textContent = `Are you sure you want to delete "${name}"? This action cannot be undone.`;
  }
  const modal = document.getElementById('deleteConfirmModal');
  if (modal) modal.classList.add('active');
}

async function executeDelete() {
  if (!deleteTargetId) return;

  const confirmBtn = document.getElementById('confirmDelete');
  const originalText = confirmBtn.textContent;
  confirmBtn.disabled = true;
  confirmBtn.textContent = 'Deleting...';

  try {
    await api.deleteUser(deleteTargetId);
    showToast('User deleted successfully!', 'success');
    await loadUsers();
  } catch (error) {
    console.error('Failed to delete user:', error);
    showToast('Failed to delete user. Please try again.', 'error');
  } finally {
    confirmBtn.disabled = false;
    confirmBtn.textContent = originalText;
    const modal = document.getElementById('deleteConfirmModal');
    if (modal) modal.classList.remove('active');
    deleteTargetId = null;
  }
}

async function doLogout() {
  localStorage.clear();
  window.location.href = '../global/index.html';
}

function getRoleBadgeClass(role) {
  const r = (role || '').toUpperCase();
  const map = {
    'SUPERUSER': 'badge-superuser',
    'ADMIN1': 'badge-admin',
    'ADMIN2': 'badge-admin',
    'ADMIN3': 'badge-admin',
    'MASTER': 'badge-admin',
    'SUPERVISOR': 'badge-supervisor',
    'FARMER': 'badge-farmer',
    'WORKER': 'badge-worker'
  };
  return map[r] || 'badge-worker';
}

function getStatusBadgeClass(status) {
  const s = (status || '').toLowerCase();
  const map = {
    'active': 'badge-active',
    'verified': 'badge-verified',
    'pending': 'badge-pending',
    'pending_verification': 'badge-pending_verification',
    'blocked': 'badge-blocked',
    'rejected': 'badge-rejected'
  };
  return map[s] || 'badge-active';
}

function formatRole(role) {
  const r = (role || '').toUpperCase();
  const map = {
    'SUPERUSER': 'Superuser',
    'ADMIN1': 'Admin 1',
    'ADMIN2': 'Admin 2',
    'ADMIN3': 'Admin 3',
    'MASTER': 'Master Admin',
    'SUPERVISOR': 'Supervisor',
    'FARMER': 'Farmer',
    'WORKER': 'Worker'
  };
  return map[r] || role;
}

function formatStatus(status) {
  const s = (status || '').toLowerCase();
  const map = {
    'active': 'Active',
    'verified': 'Verified',
    'pending': 'Pending',
    'pending_verification': 'Pending Verification',
    'blocked': 'Blocked',
    'rejected': 'Rejected'
  };
  return map[s] || status;
}

function showToast(message, type = 'success') {
  const existingToast = document.querySelector('.toast-notification');
  if (existingToast) existingToast.remove();

  const toast = document.createElement('div');
  toast.className = `toast-notification toast-${type}`;

  const icons = {
    success: `<svg class="toast-icon success" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
    error: `<svg class="toast-icon error" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`,
    warning: `<svg class="toast-icon warning" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`
  };

  toast.innerHTML = `
    ${icons[type] || icons.success}
    <div class="toast-content">
      <div class="toast-title">${type === 'success' ? 'Success' : type === 'error' ? 'Error' : 'Warning'}</div>
      <div class="toast-message">${message}</div>
    </div>
    <button class="toast-close">&times;</button>
  `;

  document.body.appendChild(toast);

  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);

  toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
}

function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}