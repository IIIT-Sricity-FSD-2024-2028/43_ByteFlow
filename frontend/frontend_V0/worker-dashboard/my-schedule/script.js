/**
 * My Schedule - Task Management Script
 * Uses API for tasks - no localStorage
 */

document.addEventListener('DOMContentLoaded', async function() {
  const backBtn = document.getElementById('backBtn');
  if (backBtn) {
    backBtn.addEventListener('click', function() {
      window.location.href = '../index.html';
    });
  }

  const dateEl = document.getElementById('currentDate');
  if (dateEl) {
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    dateEl.textContent = now.toLocaleDateString('en-US', options);
  }

  const workerId = parseInt(localStorage.getItem('userId'));
  let userTasks = [];
  
  try {
    if (workerId) {
      userTasks = await api.getWorkerTasks(workerId);
    }
    if (!userTasks || userTasks.length === 0) {
      userTasks = await api.getTasks();
    }
  } catch (error) {
    console.error('Failed to load tasks:', error);
  }

  renderTasks(userTasks);
    
    // Update subtitle with actual count
    const subtitleEl = document.querySelector('.subtitle');
    if (subtitleEl) {
        subtitleEl.textContent = `${userTasks.length} Tasks Assigned`;
    }

  function renderTasks(tasks) {
    const container = document.getElementById('tasksContainer');
    if (!container) return;

    if (!tasks || tasks.length === 0) {
      container.innerHTML = '<div class="no-tasks">No tasks assigned yet.</div>';
      return;
    }

    container.innerHTML = tasks.map(task => {
      const status = task.status || 'pending';
      const isCompleted = status === 'completed';
      const isInProgress = status === 'in-progress';
      const priority = task.priority || 'medium';
      
      return `
        <div class="task-card ${isCompleted ? 'completed' : ''}" data-task-id="${task.id}" data-status="${status}">
          <div class="task-card-header">
            <h2 class="task-title">${task.title || task.taskName || 'Untitled Task'}</h2>
            <span class="status-badge ${status}" id="status-${task.id}">${getStatusLabel(status)}</span>
          </div>
          <p class="task-desc">${task.description || task.shortDesc || ''}</p>

          <div class="task-details">
            ${task.location ? `
            <div class="detail-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              <span>${task.location}</span>
            </div>
            ` : ''}
            ${task.distance ? `
            <div class="detail-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              <span>${task.distance}</span>
            </div>
            ` : ''}
            ${task.currentWorkers !== undefined ? `
            <div class="detail-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              <span>${task.currentWorkers || 0}/${task.totalWorkers || 1} workers</span>
            </div>
            ` : ''}
            ${task.deadlineTime ? `
            <div class="detail-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <span>${task.deadlineTime}</span>
            </div>
            ` : ''}
            ${task.deadline ? `
            <div class="detail-item">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <span>${task.deadline}</span>
            </div>
            ` : ''}
            <div class="detail-item priority-${priority}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>
              <span>${priority.charAt(0).toUpperCase() + priority.slice(1)} Priority</span>
            </div>
          </div>

          <div class="task-actions">
            <button class="btn-action btn-details">View Details</button>
            ${isCompleted ? 
              `<button class="btn-action btn-complete" disabled>Completed</button>` :
              `<button class="btn-action btn-complete btn-mark-complete" data-task-id="${task.id}">${isInProgress ? 'Mark Complete' : 'Start Task'}</button>`
            }
          </div>
        </div>
      `;
    }).join('');

    attachTaskEventListeners();
  }

  function getStatusLabel(status) {
    const labels = {
      'pending': 'Not Started',
      'in-progress': 'In Progress',
      'in_progress': 'In Progress',
      'completed': 'Completed'
    };
    return labels[status] || status;
  }

  function attachTaskEventListeners() {
    document.querySelectorAll('.btn-details').forEach(function(btn) {
      btn.addEventListener('click', function() {
        const card = this.closest('.task-card');
        const taskId = card.getAttribute('data-task-id');
        window.location.href = `../buttons/view-details/index.html?id=${taskId}`;
      });
    });

    document.querySelectorAll('.btn-mark-complete').forEach(function(btn) {
      btn.addEventListener('click', async function() {
        const taskId = this.getAttribute('data-task-id');
        
        try {
          await api.updateTaskStatus(parseInt(taskId), 'completed');
          showToast('Task marked as complete!');
          
          const card = document.querySelector(`.task-card[data-task-id="${taskId}"]`);
          if (card) {
            card.classList.add('completed');
            card.setAttribute('data-status', 'completed');
            const badge = document.getElementById(`status-${taskId}`);
            if (badge) {
              badge.className = 'status-badge completed';
              badge.textContent = 'Completed';
            }
            this.disabled = true;
            this.textContent = 'Completed';
          }
        } catch (error) {
          console.error('Failed to update task:', error);
          showToast('Failed to update task status', 'error');
        }
      });
    });
  }

  function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    
    if (toastMessage) toastMessage.textContent = message;
    if (toast) {
      toast.classList.add('show');
      setTimeout(function() {
        toast.classList.remove('show');
      }, 3000);
    }
  }

  api.on('tasks:change', async () => {
    const workerId = parseInt(localStorage.getItem('userId'));
    let tasks = [];
    try {
      if (workerId) {
        tasks = await api.getWorkerTasks(workerId);
      }
      if (!tasks || tasks.length === 0) {
        tasks = await api.getTasks();
      }
      renderTasks(tasks);
    } catch (error) {
      console.error('Failed to refresh tasks:', error);
    }
  });

  const userRole = localStorage.getItem('userRole') || 'Worker';
  api.registerSocket(userRole, workerId);

  setInterval(async () => {
    const workerId = parseInt(localStorage.getItem('userId'));
    let tasks = [];
    try {
      if (workerId) {
        tasks = await api.getWorkerTasks(workerId);
      }
      if (!tasks || tasks.length === 0) {
        tasks = await api.getTasks();
      }
      renderTasks(tasks);
    } catch (error) {
      console.error('Failed to refresh tasks:', error);
    }
  }, 10000);
});
