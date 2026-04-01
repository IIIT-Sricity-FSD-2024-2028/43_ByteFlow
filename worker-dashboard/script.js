/**
 * Worker Dashboard - Main Script
 * Handles all interactions, task state management, navigation, and UI updates
 */

document.addEventListener('DOMContentLoaded', function() {

  // ========================================
  // TASK DATA STORE (localStorage backed)
  // ========================================
  const STORAGE_KEY = 'workerDashboardTasks';

  const defaultTasks = {
    '1': {
      id: '1',
      title: 'Plow Field A',
      priority: 'high',
      status: 'in-progress',
      deadline: '6:00 PM',
      location: 'Field A, West Section'
    },
    '2': {
      id: '2',
      title: 'Irrigate Field B',
      priority: 'medium',
      status: 'pending',
      deadline: '8:00 PM',
      location: 'Field B, North Section'
    }
  };

  function loadTasks() {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : defaultTasks;
  }

  function saveTasks(tasks) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  let tasks = loadTasks();

  // ========================================
  // TOAST NOTIFICATION SYSTEM
  // ========================================
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toastMessage');

  function showToast(message) {
    toastMessage.textContent = message;
    toast.classList.add('show');
    setTimeout(function() {
      toast.classList.remove('show');
    }, 3000);
  }

  // ========================================
  // CHECKOUT BUTTON
  // ========================================
  const checkoutBtn = document.getElementById('checkoutBtn');
  checkoutBtn.addEventListener('click', function() {
    showToast('You have checked out successfully!');
    this.textContent = 'Checked Out';
    this.style.background = '#10b981';
    this.disabled = true;
  });

  // ========================================
  // DARK MODE TOGGLE
  // ========================================
  const darkModeToggle = document.getElementById('darkModeToggle');
  const savedMode = localStorage.getItem('workerDarkMode');
  if (savedMode === 'true') {
    document.body.classList.add('dark-mode');
  }

  if (darkModeToggle) {
    darkModeToggle.addEventListener('click', function() {
      document.body.classList.toggle('dark-mode');
      const isDark = document.body.classList.contains('dark-mode');
      localStorage.setItem('workerDarkMode', isDark);
    });
  }

  // ========================================
  // QUICK ACTION NAVIGATION
  // ========================================
  document.getElementById('scheduleBtn').addEventListener('click', function() {
    window.location.href = 'my-schedule/index.html';
  });

  document.getElementById('attendanceBtn').addEventListener('click', function() {
    window.location.href = 'attendance/index.html';
  });

  document.getElementById('reportIssueBtn').addEventListener('click', function() {
    window.location.href = 'my-reported-issues/index.html';
  });

  document.getElementById('wagesBtn').addEventListener('click', function() {
    window.location.href = 'my-wages/index.html';
  });

  // ========================================
  // TASK BUTTON HANDLERS
  // ========================================
  function updateTaskBadge() {
    const cards = document.querySelectorAll('.task-card');
    let active = 0;
    let total = cards.length;
    cards.forEach(function(card) {
      const status = card.getAttribute('data-status');
      if (status === 'in-progress') active++;
    });
    document.getElementById('taskCountBadge').textContent = active + ' Active | ' + total + ' Total';
  }

  // Update Progress button
  document.querySelectorAll('.btn-update-progress').forEach(function(btn) {
    btn.addEventListener('click', function() {
      const taskId = this.getAttribute('data-task-id');
      window.location.href = 'buttons/update-progress/index.html?id=' + taskId;
    });
  });

  // Mark Complete button
  document.querySelectorAll('.btn-mark-complete').forEach(function(btn) {
    btn.addEventListener('click', function() {
      const taskId = this.getAttribute('data-task-id');
      const card = document.querySelector('.task-card[data-task-id="' + taskId + '"]');
      if (!card) return;

      card.setAttribute('data-status', 'completed');
      card.classList.add('completed');

      const statusBadge = card.querySelector('.status-badge');
      statusBadge.className = 'status-badge completed';
      statusBadge.textContent = 'Completed';

      if (tasks[taskId]) {
        tasks[taskId].status = 'completed';
        saveTasks(tasks);
      }

      const actionsDiv = card.querySelector('.task-actions');
      actionsDiv.innerHTML = '<span style="color: var(--color-success); font-weight: 600; font-size: 14px;">Task Completed!</span>';

      const completed = document.getElementById('tasksCompleted');
      if (completed) {
        completed.textContent = parseInt(completed.textContent) + 1;
      }

      updateTaskBadge();
      showToast('Task marked as complete!');
    });
  });

  // View Details button
  document.querySelectorAll('.btn-view-details').forEach(function(btn) {
    btn.addEventListener('click', function() {
      const taskId = this.getAttribute('data-task-id');
      window.location.href = 'buttons/view-details/index.html?id=' + taskId;
    });
  });

  // Start Task button
  document.querySelectorAll('.btn-start-task').forEach(function(btn) {
    btn.addEventListener('click', function() {
      const taskId = this.getAttribute('data-task-id');
      window.location.href = 'buttons/start-task/index.html?id=' + taskId;
    });
  });

  // ========================================
  // INITIALIZE
  // ========================================
  updateTaskBadge();

  // ========================================
  // LOGOUT MODAL
  // ========================================
  const logoutModal = document.getElementById('logoutModal');
  const cancelLogout = document.getElementById('cancelLogout');
  const confirmLogout = document.getElementById('confirmLogout');

  if (logoutModal) {
    if (cancelLogout) {
      cancelLogout.addEventListener('click', function() {
        logoutModal.classList.remove('active');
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
      }
    });

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && logoutModal && logoutModal.classList.contains('active')) {
        logoutModal.classList.remove('active');
      }
    });
  }
});
