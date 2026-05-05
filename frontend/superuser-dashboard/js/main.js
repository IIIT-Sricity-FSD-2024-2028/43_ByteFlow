document.addEventListener('DOMContentLoaded', function() {
  initNavigationCards();
  initSystemControlCards();
  initLogoutModal();
  initHeaderUser();
  loadDashboardStats();
  loadPendingApprovals();
});

function initHeaderUser() {
  const userName = localStorage.getItem('userName') || 'Superuser';
  const userRole = localStorage.getItem('userRole') || 'Superuser';
  
  const avatarEl = document.getElementById('headerAvatar');
  const nameEl = document.getElementById('headerUserName');
  const roleEl = document.querySelector('.header-user-role');
  
  if (avatarEl && userName) {
    const initials = userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    avatarEl.textContent = initials || 'SU';
  }
  if (nameEl) {
    nameEl.textContent = userName;
  }
  if (roleEl) {
    roleEl.textContent = userRole || 'Administrator';
  }
}

async function loadDashboardStats() {
  try {
    const users = await api.getUsers();
    const workers = users.filter(u => u.role === 'Worker');
    const activeWorkers = workers.filter(u => u.status === 'active').length;

    const crops = await api.getCrops();
    const tasks = await api.getTasks();

    const totalUsers = users.length;
    document.getElementById('total-users').textContent = totalUsers.toLocaleString();
    document.getElementById('users-footer').textContent = `${activeWorkers} active workers`;

    const activeSystems = 24;
    const totalSystems = 26;
    document.getElementById('active-systems').textContent = `${activeSystems} / ${totalSystems}`;
    document.getElementById('systems-footer').textContent = `${Math.round((activeSystems / totalSystems) * 100)}% System Uptime`;

    const pendingActions = tasks.filter(t => t.status === 'Pending').length;
    document.getElementById('pending-actions').textContent = pendingActions;
    document.getElementById('pending-footer').textContent = pendingActions > 0 ? 'Requires attention' : 'All caught up';
  } catch (error) {
    console.error('Failed to load dashboard stats:', error);
    document.getElementById('total-users').textContent = '?';
    document.getElementById('active-systems').textContent = '?';
    document.getElementById('pending-actions').textContent = '?';
  }
}

function initNavigationCards() {
  document.querySelectorAll('.management-card').forEach(card => {
    card.addEventListener('click', function(e) {
      if (this.tagName === 'A') return;
      const title = this.querySelector('.management-card-title')?.textContent;
      console.log(`Navigate to: ${title}`);
    });
  });
}

function initSystemControlCards() {
  const cards = document.querySelectorAll('.section:last-child .management-card');
  cards.forEach(card => {
    card.style.cursor = 'pointer';
  });
}

function initLogoutModal() {
  const logoutModal = document.getElementById('logoutModal');
  const cancelLogout = document.getElementById('cancelLogout');
  const confirmLogout = document.getElementById('confirmLogout');

  if (logoutModal) {
    if (cancelLogout) {
      cancelLogout.addEventListener('click', function() {
        logoutModal.classList.remove('active');
        document.body.style.overflow = '';
      });
    }

    if (confirmLogout) {
      confirmLogout.addEventListener('click', function() {
        localStorage.clear();
        window.location.href = '../global/index.html';
      });
    }

    logoutModal.addEventListener('click', function(e) {
      if (e.target === logoutModal) {
        logoutModal.classList.remove('active');
        document.body.style.overflow = '';
      }
    });

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && logoutModal && logoutModal.classList.contains('active')) {
        logoutModal.classList.remove('active');
        document.body.style.overflow = '';
      }
    });
  }
}

// --- Pending Approvals Management ---

async function loadPendingApprovals() {
  const section = document.getElementById('approvalsSection');
  const tbody = document.getElementById('approvalsTableBody');
  const badge = document.getElementById('approvalsBadge');
  const emptyState = document.getElementById('approvalsEmpty');

  if (!section) return;

  try {
    const pendingUsers = await api.getPendingApprovals();

    if (pendingUsers && pendingUsers.length > 0) {
      section.style.display = 'block';
      badge.textContent = `${pendingUsers.length} pending`;

      // Update the Pending Actions stat card too
      const pendingEl = document.getElementById('pending-actions');
      if (pendingEl) {
        const currentVal = parseInt(pendingEl.textContent) || 0;
        pendingEl.textContent = currentVal + pendingUsers.length;
        document.getElementById('pending-footer').textContent = 'Requires attention';
      }

      tbody.innerHTML = pendingUsers.map(user => `
        <tr data-user-id="${user.id}">
          <td>
            <div class="user-cell">
              <div class="user-avatar">${getInitials(user.name || user.firstName + ' ' + user.lastName)}</div>
              <div class="user-info">
                <span class="user-name">${user.name || user.firstName + ' ' + user.lastName}</span>
                <span class="user-email">${user.email || user.phone || '—'}</span>
              </div>
            </div>
          </td>
          <td><span class="badge badge-supervisor">${user.role}</span></td>
          <td><span class="timestamp">${formatDate(user.createdAt || user.joinedDate)}</span></td>
          <td><span class="badge badge-pending">Pending</span></td>
          <td>
            <div class="approval-actions">
              <button class="btn-approve" onclick="approveAccount(${user.id}, this)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                Approve
              </button>
              <button class="btn-reject" onclick="rejectAccount(${user.id}, this)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                Reject
              </button>
            </div>
          </td>
        </tr>
      `).join('');

      emptyState.style.display = 'none';
    } else {
      section.style.display = 'block';
      badge.textContent = '0 pending';
      tbody.closest('.table-container').style.display = 'none';
      emptyState.style.display = 'block';
    }
  } catch (error) {
    console.error('Failed to load pending approvals:', error);
    // Don't show section if API fails
    section.style.display = 'none';
  }
}

function getInitials(name) {
  if (!name) return '??';
  return name.split(' ').map(p => p[0]).join('').toUpperCase().substring(0, 2);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

async function approveAccount(userId, btnElement) {
  const row = btnElement.closest('tr');
  const buttons = row.querySelectorAll('button');
  buttons.forEach(b => b.disabled = true);
  btnElement.textContent = 'Approving...';

  try {
    await api.approveUser(userId);

    // Update the row to show approved
    const statusCell = row.querySelector('.badge-pending');
    if (statusCell) {
      statusCell.className = 'badge badge-active';
      statusCell.textContent = 'Approved';
    }

    const actionsCell = row.querySelector('.approval-actions');
    if (actionsCell) {
      actionsCell.innerHTML = '<span style="color:var(--color-success-text);font-weight:500;font-size:13px;">✓ Account activated</span>';
    }

    showToast('Account approved successfully! User can now log in.', 'success');

    // Update badge count
    updateApprovalBadge();
  } catch (error) {
    console.error('Failed to approve user:', error);
    showToast(error.message || 'Failed to approve account', 'error');
    buttons.forEach(b => b.disabled = false);
    btnElement.textContent = 'Approve';
  }
}

async function rejectAccount(userId, btnElement) {
  const row = btnElement.closest('tr');
  const userName = row.querySelector('.user-name')?.textContent || 'this user';

  if (!confirm(`Are you sure you want to reject ${userName}'s account? This will permanently delete their registration.`)) {
    return;
  }

  const buttons = row.querySelectorAll('button');
  buttons.forEach(b => b.disabled = true);
  btnElement.textContent = 'Rejecting...';

  try {
    await api.rejectUser(userId);

    row.style.transition = 'opacity 0.3s, transform 0.3s';
    row.style.opacity = '0';
    row.style.transform = 'translateX(20px)';

    setTimeout(() => {
      row.remove();
      updateApprovalBadge();
    }, 300);

    showToast('Account rejected and removed.', 'success');
  } catch (error) {
    console.error('Failed to reject user:', error);
    showToast(error.message || 'Failed to reject account', 'error');
    buttons.forEach(b => b.disabled = false);
    btnElement.textContent = 'Reject';
  }
}

function updateApprovalBadge() {
  const tbody = document.getElementById('approvalsTableBody');
  const badge = document.getElementById('approvalsBadge');
  const emptyState = document.getElementById('approvalsEmpty');

  if (!tbody || !badge) return;

  const pendingRows = tbody.querySelectorAll('.badge-pending');
  const count = pendingRows.length;
  badge.textContent = `${count} pending`;

  if (count === 0) {
    tbody.closest('.table-container').style.display = 'none';
    if (emptyState) emptyState.style.display = 'block';
  }
}