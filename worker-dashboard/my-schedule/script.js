/**
 * My Schedule - Task Management Script
 * Handles task completion toggling, state persistence, and UI updates
 */

document.addEventListener('DOMContentLoaded', function() {

  // ========================================
  // BACK BUTTON NAVIGATION
  // ========================================
  const backBtn = document.getElementById('backBtn');
  backBtn.addEventListener('click', function() {
    window.location.href = '../index.html';
  });

  // ========================================
  // SET CURRENT DATE
  // ========================================
  const dateEl = document.getElementById('currentDate');
  const now = new Date();
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  dateEl.textContent = now.toLocaleDateString('en-US', options);

  // ========================================
  // LOCAL STORAGE STATE MANAGEMENT
  // ========================================
  const STORAGE_KEY = 'scheduleTaskStates';

  function loadTaskStates() {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : {};
  }

  function saveTaskStates(states) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(states));
  }

  // ========================================
  // TOAST NOTIFICATION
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
  // MARK COMPLETE HANDLERS
  // ========================================
  const taskStates = loadTaskStates();

  // Apply saved states on page load
  Object.keys(taskStates).forEach(function(taskId) {
    if (taskStates[taskId] === 'completed') {
      markTaskComplete(taskId, false);
    }
  });

  document.querySelectorAll('.btn-mark-complete').forEach(function(btn) {
    btn.addEventListener('click', function() {
      const taskId = this.getAttribute('data-task-id');
      const card = document.querySelector('.task-card[data-task-id="' + taskId + '"]');
      if (card.classList.contains('completed')) return;

      markTaskComplete(taskId, true);
      taskStates[taskId] = 'completed';
      saveTaskStates(taskStates);
      showToast('Task marked as complete!');
    });
  });

  function markTaskComplete(taskId) {
    const card = document.querySelector('.task-card[data-task-id="' + taskId + '"]');
    const badge = document.getElementById('status-' + taskId);
    const btn = card.querySelector('.btn-mark-complete');

    if (!card || !badge) return;

    card.classList.add('completed');
    card.setAttribute('data-status', 'completed');
    badge.className = 'status-badge completed';
    badge.textContent = 'Completed';
    btn.disabled = true;
  }

});
