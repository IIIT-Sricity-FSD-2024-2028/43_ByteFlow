document.addEventListener('DOMContentLoaded', function() {
  initNavigationCards();
  initSystemControlCards();
  initLogoutModal();
  loadDashboardStats();
});

async function loadDashboardStats() {
  try {
    const users = await api.getUsers();
    const workers = users.filter(u => u.role === 'Worker');
    const activeWorkers = workers.filter(u => u.status === 'Active').length;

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