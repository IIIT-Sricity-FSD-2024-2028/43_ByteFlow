// User Management Page - Admin Dashboard
let users = [];
let filteredUsers = [];
let currentPage = 1;
const usersPerPage = 10;
let isLoading = false;
let selectedUser = null;

document.addEventListener('DOMContentLoaded', async function() {
  initHeaderUser();
  await loadUsers();
  setupEventListeners();
});

function initHeaderUser() {
  const userName = localStorage.getItem('userName') || 'Admin';
  const userRole = localStorage.getItem('userRole') || 'Admin1';
  const avatarEl = document.getElementById('headerAvatar');
  const nameEl = document.getElementById('headerUserName');
  const roleEl = document.getElementById('headerUserRole');

  if (avatarEl && userName) {
    const initials = userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    avatarEl.textContent = initials || 'AD';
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

function formatDate(dateStr) {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '-';
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return '-';
  }
}

function formatDateTime(dateStr) {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '-';
    return date.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '-';
  }
}

function getInitials(name) {
  if (!name) return 'U';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function getRoleBadgeClass(role) {
  return role.toLowerCase().replace(/_/g, '');
}

function getStatusBadgeClass(status) {
  return (status || '').toLowerCase().replace(/_/g, '');
}

function setupEventListeners() {
  // Logout modal
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutModal = document.getElementById('logoutModal');
  const cancelLogout = document.getElementById('cancelLogout');
  const confirmLogout = document.getElementById('confirmLogout');

  if (logoutBtn) logoutBtn.addEventListener('click', () => logoutModal.classList.add('active'));
  if (cancelLogout) cancelLogout.addEventListener('click', () => logoutModal.classList.remove('active'));
  if (confirmLogout) confirmLogout.addEventListener('click', doLogout);
  if (logoutModal) logoutModal.addEventListener('click', (e) => { if (e.target === logoutModal) logoutModal.classList.remove('active'); });

  // User Management Event Listeners
  const userSearch = document.getElementById('userSearch');
  const roleFilter = document.getElementById('roleFilter');
  const statusFilter = document.getElementById('statusFilter');
  const prevPage = document.getElementById('prevPage');
  const nextPage = document.getElementById('nextPage');

  if (userSearch) {
    userSearch.addEventListener('input', debounce(() => {
      currentPage = 1;
      applyFiltersAndRender();
    }, 300));
  }

  if (roleFilter) {
    roleFilter.addEventListener('change', () => {
      currentPage = 1;
      applyFiltersAndRender();
    });
  }

  if (statusFilter) {
    statusFilter.addEventListener('change', () => {
      currentPage = 1;
      applyFiltersAndRender();
    });
  }

  if (prevPage) {
    prevPage.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage--;
        renderUserTable();
      }
    });
  }

  if (nextPage) {
    nextPage.addEventListener('click', () => {
      const totalPages = Math.ceil(filteredUsers.length / usersPerPage);
      if (currentPage < totalPages) {
        currentPage++;
        renderUserTable();
      }
    });
  }

  // User Detail Modal
  const detailModal = document.getElementById('userDetailModal');
  const closeDetailModal = document.getElementById('closeDetailModal');
  const closeDetailModalBtn = document.getElementById('closeDetailModalBtn');
  const blockUserBtn = document.getElementById('blockUserBtn');
  const activateUserBtn = document.getElementById('activateUserBtn');

  if (closeDetailModal) closeDetailModal.addEventListener('click', () => detailModal.classList.remove('active'));
  if (closeDetailModalBtn) closeDetailModalBtn.addEventListener('click', () => detailModal.classList.remove('active'));
  if (detailModal) detailModal.addEventListener('click', (e) => { if (e.target === detailModal) detailModal.classList.remove('active'); });

  if (blockUserBtn) {
    blockUserBtn.addEventListener('click', async () => {
      if (selectedUser) {
        await updateUserStatus(selectedUser.id, 'blocked');
        detailModal.classList.remove('active');
        await loadUsers();
      }
    });
  }

  if (activateUserBtn) {
    activateUserBtn.addEventListener('click', async () => {
      if (selectedUser) {
        await updateUserStatus(selectedUser.id, 'active');
        detailModal.classList.remove('active');
        await loadUsers();
      }
    });
  }
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

async function loadUsers() {
  try {
    isLoading = true;
    showUserTableLoading(true);
    
    const allUsers = await api.getUsers() || [];
    users = allUsers;
    filteredUsers = [...users];
    
    currentPage = 1;
    renderUserTable();
    updateHeaderStats();
    
    showUserTableLoading(false);
    isLoading = false;
  } catch (error) {
    console.error('Failed to load users:', error);
    showToast('Failed to load users: ' + error.message, 'error');
    showUserTableLoading(false);
    isLoading = false;
  }
}

function updateHeaderStats() {
  const total = users.length;
  const active = users.filter(u => u.status === 'active' || u.status === 'VERIFIED').length;
  const blocked = users.filter(u => u.status === 'blocked').length;
  const pending = users.filter(u => u.status === 'pending' || u.status === 'PENDING_VERIFICATION').length;

  const totalEl = document.getElementById('statTotal');
  const activeEl = document.getElementById('statActive');
  const blockedEl = document.getElementById('statBlocked');
  const pendingEl = document.getElementById('statPending');

  if (totalEl) totalEl.textContent = total;
  if (activeEl) activeEl.textContent = active;
  if (blockedEl) blockedEl.textContent = blocked;
  if (pendingEl) pendingEl.textContent = pending;
}

function showUserTableLoading(show) {
  const tbody = document.getElementById('userTableBody');
  if (!tbody) return;
  
  if (show) {
    tbody.innerHTML = '<tr class="loading-row"><td colspan="8" class="loading-cell">Loading users...</td></tr>';
  }
}

function applyFiltersAndRender() {
  const searchTerm = document.getElementById('userSearch')?.value.toLowerCase() || '';
  const roleFilter = document.getElementById('roleFilter')?.value || '';
  const statusFilter = document.getElementById('statusFilter')?.value || '';

  filteredUsers = users.filter(user => {
    const matchesSearch = !searchTerm || 
      (user.name && user.name.toLowerCase().includes(searchTerm)) ||
      (user.email && user.email.toLowerCase().includes(searchTerm)) ||
      (user.phone && user.phone.toLowerCase().includes(searchTerm)) ||
      (user.firstName && user.firstName.toLowerCase().includes(searchTerm)) ||
      (user.lastName && user.lastName.toLowerCase().includes(searchTerm));
    
    const matchesRole = !roleFilter || user.role === roleFilter;
    const matchesStatus = !statusFilter || user.status === statusFilter;
    
    return matchesSearch && matchesRole && matchesStatus;
  });

  currentPage = 1;
  renderUserTable();
}

function renderUserTable() {
  const tbody = document.getElementById('userTableBody');
  const prevPage = document.getElementById('prevPage');
  const nextPage = document.getElementById('nextPage');
  const paginationInfo = document.getElementById('paginationInfo');
  
  if (!tbody) return;

  const totalPages = Math.ceil(filteredUsers.length / usersPerPage);
  const startIdx = (currentPage - 1) * usersPerPage;
  const endIdx = Math.min(startIdx + usersPerPage, filteredUsers.length);
  const pageUsers = filteredUsers.slice(startIdx, endIdx);

  if (pageUsers.length === 0) {
    tbody.innerHTML = '<tr class="loading-row"><td colspan="8" class="loading-cell">No users found</td></tr>';
  } else {
    tbody.innerHTML = pageUsers.map(user => `
      <tr>
        <td>
          <div class="user-cell">
            <div class="user-avatar">${getInitials(user.name || user.firstName + ' ' + user.lastName)}</div>
            <div class="user-info">
              <div class="user-name">${user.name || (user.firstName + ' ' + user.lastName) || 'Unknown'}</div>
              <div class="user-email">${user.email || '-'}</div>
            </div>
          </div>
        </td>
        <td>
          <span class="role-badge ${getRoleBadgeClass(user.role)}">${formatRoleForDisplay(user.role)}</span>
        </td>
        <td>
          <span class="status-badge ${getStatusBadgeClass(user.status)}">${formatRoleForDisplay(user.status)}</span>
        </td>
        <td>
          <span class="user-phone">${user.phone || '-'}</span>
        </td>
        <td>
          <span class="verified-indicator ${user.emailVerified ? 'verified' : ''}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            ${user.emailVerified ? 'Yes' : 'No'}
          </span>
        </td>
        <td>
          <span class="user-date">${formatDate(user.createdAt)}</span>
        </td>
        <td>
          <span class="user-date">${formatDateTime(user.lastLoginAt || user.updatedAt)}</span>
        </td>
        <td>
          <div class="action-btns">
            <button class="action-btn view" data-user-id="${user.id}" title="View Details">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            </button>
            ${user.status !== 'blocked' ? `
              <button class="action-btn block" data-user-id="${user.id}" title="Block User">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="15" y1="9" x2="9" y2="15"></line>
                  <line x1="9" y1="9" x2="15" y2="15"></line>
                </svg>
              </button>
            ` : `
              <button class="action-btn activate" data-user-id="${user.id}" title="Activate User">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              </button>
            `}
          </div>
        </td>
      </tr>
    `).join('');

    // Add event listeners for action buttons
    tbody.querySelectorAll('.action-btn.view').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const userId = btn.dataset.userId;
        openUserDetailModal(userId);
      });
    });

    tbody.querySelectorAll('.action-btn.block').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const userId = btn.dataset.userId;
        const confirmed = await dialog.confirm('Are you sure you want to block this user?', {
          title: 'Block User',
          confirmText: 'Block',
          cancelText: 'Cancel',
          destructive: true
        });
        if (confirmed) {
          await updateUserStatus(userId, 'blocked');
          await loadUsers();
        }
      });
    });

    tbody.querySelectorAll('.action-btn.activate').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const userId = btn.dataset.userId;
        const confirmed = await dialog.confirm('Are you sure you want to activate this user?', {
          title: 'Activate User',
          confirmText: 'Activate',
          cancelText: 'Cancel'
        });
        if (confirmed) {
          await updateUserStatus(userId, 'active');
          await loadUsers();
        }
      });
    });
  }

  // Update pagination
  if (prevPage) prevPage.disabled = currentPage <= 1;
  if (nextPage) nextPage.disabled = currentPage >= totalPages;
  if (paginationInfo) paginationInfo.textContent = `Page ${currentPage} of ${totalPages || 1}`;
}

async function updateUserStatus(userId, status) {
  try {
    const result = await api.updateUser(userId, { status });
    if (result) {
      showToast(`User ${status === 'blocked' ? 'blocked' : 'activated'} successfully`, 'success');
    }
  } catch (error) {
    console.error('Failed to update user status:', error);
    showToast('Failed to update user status: ' + error.message, 'error');
  }
}

function openUserDetailModal(userId) {
  const user = users.find(u => u.id === userId);
  if (!user) {
    showToast('User not found', 'error');
    return;
  }

  selectedUser = user;
  const modal = document.getElementById('userDetailModal');
  if (!modal) return;

  // Set header info
  const avatar = document.getElementById('detailAvatar');
  const name = document.getElementById('detailName');
  const email = document.getElementById('detailEmail');
  const phone = document.getElementById('detailPhone');
  const roleBadge = document.getElementById('detailRoleBadge');
  const statusBadge = document.getElementById('detailStatusBadge');

  if (avatar) avatar.textContent = getInitials(user.name || user.firstName + ' ' + user.lastName);
  if (name) name.textContent = user.name || (user.firstName + ' ' + user.lastName) || 'Unknown';
  if (email) email.textContent = user.email || '-';
  if (phone) phone.textContent = user.phone || '-';
  if (roleBadge) {
    roleBadge.textContent = formatRoleForDisplay(user.role);
    roleBadge.className = 'badge ' + getRoleBadgeClass(user.role);
  }
  if (statusBadge) {
    statusBadge.textContent = formatRoleForDisplay(user.status);
    statusBadge.className = 'badge ' + getStatusBadgeClass(user.status);
  }

  // Set detail grid values
  setDetailValue('detailUserId', user.id);
  setDetailValue('detailEmailValue', user.email);
  setDetailValue('detailPhoneValue', user.phone);
  setDetailValue('detailRoleValue', formatRoleForDisplay(user.role));
  setDetailValue('detailStatusValue', formatRoleForDisplay(user.status));
  setDetailValue('detailEmailVerified', user.emailVerified ? 'Yes' : 'No');
  setDetailValue('detailPhoneVerified', user.phoneVerified ? 'Yes' : 'No');
  setDetailValue('detailCreatedAt', formatDateTime(user.createdAt));
  setDetailValue('detailUpdatedAt', formatDateTime(user.updatedAt));
  setDetailValue('detailLastLogin', formatDateTime(user.lastLoginAt));
  setDetailValue('detailFirstName', user.firstName);
  setDetailValue('detailLastName', user.lastName);
  setDetailValue('detailAddress', user.address);
  setDetailValue('detailDob', formatDate(user.dateOfBirth));
  setDetailValue('detailGender', user.gender);

  // Show/hide role-specific sections
  const farmerSection = document.getElementById('farmerProfileSection');
  const supervisorSection = document.getElementById('supervisorProfileSection');
  const workerSection = document.getElementById('workerProfileSection');

  if (farmerSection) farmerSection.style.display = user.role === 'FARMER' ? 'block' : 'none';
  if (supervisorSection) supervisorSection.style.display = user.role === 'SUPERVISOR' ? 'block' : 'none';
  if (workerSection) workerSection.style.display = user.role === 'WORKER' ? 'block' : 'none';

  // Farmer profile fields
  setDetailValue('detailFarmName', user.farmName);
  setDetailValue('detailFarmSize', user.farmSize);
  setDetailValue('detailPrimaryCrop', user.primaryCrop);
  setDetailValue('detailFarmLocation', user.farmLocation);
  setDetailValue('detailBankAccount', user.bankAccount);
  setDetailValue('detailProfileComplete', user.farmerProfileCompleted ? 'Yes' : 'No');

  // Supervisor profile fields
  setDetailValue('detailSpecialization', user.specialization);
  setDetailValue('detailExperience', user.experienceYears);
  setDetailValue('detailHourlyRate', user.hourlyRate ? `₹${user.hourlyRate}/hr` : '-');
  setDetailValue('detailRating', user.rating ? `${user.rating}/5` : '-');
  setDetailValue('detailBio', user.bio);
  setDetailValue('detailVerificationStatus', formatRoleForDisplay(user.verificationStatus || user.status));

  // Worker profile fields
  setDetailValue('detailWorkerId', user.workerId);
  setDetailValue('detailAssignedFarmer', user.assignedFarmerName || user.assignedFarmer);
  setDetailValue('detailSkills', Array.isArray(user.skills) ? user.skills.join(', ') : (user.skills || '-'));
  setDetailValue('detailDailyWage', user.dailyWage ? `₹${user.dailyWage}/day` : '-');
  setDetailValue('detailEmergencyContact', user.emergencyContact);

  // Update action buttons based on status
  const blockBtn = document.getElementById('blockUserBtn');
  const activateBtn = document.getElementById('activateUserBtn');
  
  if (blockBtn) blockBtn.style.display = user.status === 'blocked' ? 'none' : 'inline-flex';
  if (activateBtn) activateBtn.style.display = user.status === 'blocked' ? 'inline-flex' : 'none';

  modal.classList.add('active');
}

function setDetailValue(elementId, value) {
  const el = document.getElementById(elementId);
  if (el) {
    el.textContent = value || '-';
  }
}

async function doLogout() {
  localStorage.clear();
  window.location.href = '../../global/index.html';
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