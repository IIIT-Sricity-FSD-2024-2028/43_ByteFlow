// Admin Dashboard - Card-based Navigation with Permission Checks
let users = [];
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
  initHeaderUser();
  await checkPermissionsAndRender();
  setupEventListeners();
});

function initHeaderUser() {
  const userName = localStorage.getItem('userName') || 'Admin';
  const userRole = localStorage.getItem('userRole') || 'Admin1';
  const avatarEl = document.getElementById('headerAvatar');
  const nameEl = document.getElementById('headerUserName');
  const roleEl = document.getElementById('headerUserRole');
  const welcomeName = document.getElementById('welcomeName');

  if (avatarEl && userName) {
    const initials = userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    avatarEl.textContent = initials || 'AD';
  }
  if (nameEl) nameEl.textContent = userName;
  if (roleEl) roleEl.textContent = formatRoleForDisplay(userRole);
  if (welcomeName) welcomeName.textContent = userName.split(' ')[0];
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
  // Logout modal
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutModal = document.getElementById('logoutModal');
  const cancelLogout = document.getElementById('cancelLogout');
  const confirmLogout = document.getElementById('confirmLogout');

  if (logoutBtn) logoutBtn.addEventListener('click', () => logoutModal.classList.add('active'));
  if (cancelLogout) cancelLogout.addEventListener('click', () => logoutModal.classList.remove('active'));
  if (confirmLogout) confirmLogout.addEventListener('click', doLogout);
  if (logoutModal) logoutModal.addEventListener('click', (e) => { if (e.target === logoutModal) logoutModal.classList.remove('active'); });

  // Card clicks with permission check
  document.querySelectorAll('.admin-card').forEach(card => {
    card.addEventListener('click', async (e) => {
      const module = card.dataset.permissionModule;
      const action = card.dataset.permissionAction;
      
      if (module && action) {
        e.preventDefault();
        const hasAccess = await checkPermission(module, action);
        if (!hasAccess) {
          showToast('You do not have permission to access this page', 'error');
          return;
        }
        window.location.href = card.href;
      }
    });
  });
}

async function checkPermissionsAndRender() {
  try {
    // Load quick stats
    await loadQuickStats();
  } catch (error) {
    console.error('Failed to load stats:', error);
  }
}

async function loadQuickStats() {
  try {
    console.log('Loading quick stats...');
    const allUsers = await api.getUsers() || [];
    console.log('Users loaded:', allUsers.length);
    users = allUsers;
    
    const total = users.length;
    const active = users.filter(u => u.status === 'active' || u.status === 'VERIFIED').length;
    const blocked = users.filter(u => u.status === 'blocked').length;
    const pending = users.filter(u => u.status === 'pending' || u.status === 'PENDING_VERIFICATION').length;

    console.log('Stats:', { total, active, blocked, pending });

    const totalEl = document.getElementById('statTotalUsers');
    const activeEl = document.getElementById('statActiveUsers');
    const blockedEl = document.getElementById('statBlockedUsers');
    const pendingEl = document.getElementById('statPendingApprovals');

    if (totalEl) totalEl.textContent = total;
    if (activeEl) activeEl.textContent = active;
    if (blockedEl) blockedEl.textContent = blocked;
    if (pendingEl) pendingEl.textContent = pending;

    // Show stats section
    const statsSection = document.getElementById('quickStats');
    if (statsSection) statsSection.style.display = 'block';
  } catch (error) {
    console.error('Failed to load quick stats:', error);
    showToast('Failed to load system stats: ' + error.message, 'error');
  }
}

async function checkPermission(module, action) {
  try {
    const userId = localStorage.getItem('userId');
    if (!userId) return false;
    
    const result = await api.checkPermission(module, action);
    return result.hasPermission === true;
  } catch (error) {
    console.error('Permission check failed:', error);
    // Fallback: allow access if permission check fails
    return true;
  }
}

async function doLogout() {
  localStorage.clear();
  window.location.href = '../global/index.html';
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