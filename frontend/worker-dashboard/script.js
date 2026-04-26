/**
 * Worker Dashboard - Main Script
 * Handles all interactions, task state management, navigation, and UI updates
 */

document.addEventListener('DOMContentLoaded', async function() {
    let userTasks = [];
    let workerId = null;
    let isLoading = false;

    workerId = parseInt(localStorage.getItem('userId'));
    
    await loadTasks();
    attachEventHandlers();

    async function loadTasks() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            let tasks;
            if (workerId) {
                tasks = await api.getWorkerTasks(workerId);
            } else {
                tasks = await api.getTasks();
                if (workerId) {
                    tasks = tasks.filter(t => 
                        t.assignedWorkers?.includes(workerId) || 
                        t.workerId === workerId
                    );
                }
            }
            userTasks = tasks || [];
            renderTasks(userTasks);
        } catch (error) {
            console.error('Failed to load tasks:', error);
            showToast('Failed to load tasks', 'error');
        } finally {
            isLoading = false;
        }
    }

    function renderTasks(tasks) {
        const taskCardsContainer = document.getElementById('tasksList');
        if (!taskCardsContainer) return;

        if (tasks.length === 0) {
            taskCardsContainer.innerHTML = '<div class="no-tasks">No tasks assigned yet</div>';
            return;
        }

        taskCardsContainer.innerHTML = tasks.map(task => `
            <div class="task-card" data-task-id="${task.id}" data-status="${task.status}">
              <div class="task-card-top">
                <div class="task-info">
                  <div class="task-title-row">
                    <h3>${task.title || task.taskName}</h3>
                    <span class="priority-badge ${task.priority || 'medium'}">${(task.priority || 'medium').toUpperCase()}</span>
                    <span class="status-badge ${task.status}">${formatStatus(task.status)}</span>
                  </div>
                  <p class="task-desc">${task.description || task.detailedDescription || task.shortDesc || 'No description available.'}</p>
                </div>
                <div class="task-meta">
                  ${task.deadlineTime ? `
                  <div class="meta-item">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    <span>Deadline: ${task.deadlineTime}</span>
                  </div>
                  ` : ''}
                  ${task.deadline ? `
                  <div class="meta-item">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    <span class="time-remaining">${calculateTimeRemaining(task.deadline)}</span>
                  </div>
                  ` : ''}
                  ${task.location ? `
                  <div class="meta-item">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                    <span>${task.location}</span>
                  </div>
                  ` : ''}
                </div>
              </div>
              <div class="task-card-bottom">
                <div class="equipment-chips">
                  ${task.equipment && task.equipment.length > 0 ? task.equipment.map(eq => `<span class="chip">${eq}</span>`).join('') : '<span class="chip">Manual</span>'}
                </div>
                <div class="task-actions">
                  ${task.status === 'pending' ? `<button class="btn-action btn-start-task" data-task-id="${task.id}">Start Task</button>` : ''}
                  ${task.status === 'in-progress' ? `<button class="btn-action btn-update-progress" data-task-id="${task.id}">Update Progress</button>` : ''}
                  ${task.status !== 'completed' ? `<button class="btn-action btn-mark-complete" data-task-id="${task.id}">Mark Complete</button>` : ''}
                  <button class="btn-action btn-view-details" data-task-id="${task.id}">View Details</button>
                </div>
              </div>
            </div>
        `).join('');

        attachTaskEventHandlers();

        const activeCount = tasks.filter(t => t.status === 'in-progress').length;
        const totalCount = tasks.length;
        const taskCountBadge = document.getElementById('taskCountBadge');
        if (taskCountBadge) {
            taskCountBadge.textContent = `${activeCount} Active | ${totalCount} Total`;
        }
    }

    function formatStatus(status) {
        const map = { 'pending': 'Pending', 'in-progress': 'In Progress', 'completed': 'Completed' };
        return map[status] || 'Pending';
    }

    function calculateTimeRemaining(deadline) {
        if (!deadline) return 'No deadline';
        try {
            const deadlineDate = new Date(deadline);
            const now = new Date();
            const diff = deadlineDate - now;
            if (diff < 0) return 'Overdue';
            const hours = Math.floor(diff / (1000 * 60 * 60));
            const days = Math.floor(hours / 24);
            const remainingHours = hours % 24;
            if (days > 0) return `${days}d ${remainingHours}h remaining`;
            if (hours > 0) return `${hours}h ${remainingHours}m remaining`;
            return 'Due soon';
        } catch (e) {
            return deadline;
        }
    }

    function attachTaskEventHandlers() {
        document.querySelectorAll('.btn-action.btn-start-task').forEach(btn => {
            btn.addEventListener('click', async function() {
                const taskId = this.getAttribute('data-task-id');
                try {
                    await api.updateTaskStatus(parseInt(taskId), 'in-progress');
                    showToast('Task started!');
                    await loadTasks();
                } catch (error) {
                    console.error('Failed to start task:', error);
                    showToast('Failed to start task', 'error');
                }
            });
        });

        document.querySelectorAll('.btn-action.btn-mark-complete').forEach(btn => {
            btn.addEventListener('click', async function() {
                const taskId = this.getAttribute('data-task-id');
                try {
                    await api.updateTaskStatus(parseInt(taskId), 'completed');
                    showToast('Task marked as complete!');
                    await loadTasks();
                } catch (error) {
                    console.error('Failed to complete task:', error);
                    showToast('Failed to complete task', 'error');
                }
            });
        });

        document.querySelectorAll('.btn-update-progress').forEach(btn => {
            btn.addEventListener('click', async function() {
                const taskId = this.getAttribute('data-task-id');
                try {
                    await api.updateTaskStatus(parseInt(taskId), 'in-progress');
                    showToast('Progress updated!');
                    await loadTasks();
                } catch (error) {
                    console.error('Failed to update progress:', error);
                    showToast('Failed to update progress', 'error');
                }
            });
        });
    }

    function attachEventHandlers() {
        const checkoutBtn = document.getElementById('checkoutBtn');
        if (checkoutBtn) {
            checkoutBtn.addEventListener('click', async function() {
                try {
                    if (workerId) {
                        await api.checkOut(workerId);
                    }
                    showToast('You have checked out successfully!');
                    this.textContent = 'Checked Out';
                    this.style.background = '#10b981';
                    this.disabled = true;
                } catch (error) {
                    console.error('Checkout failed:', error);
                    showToast('Checkout failed', 'error');
                }
            });
        }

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

        const scheduleBtn = document.getElementById('scheduleBtn');
        if (scheduleBtn) {
            scheduleBtn.addEventListener('click', function() {
                window.location.href = 'my-schedule/index.html';
            });
        }

        const attendanceBtn = document.getElementById('attendanceBtn');
        if (attendanceBtn) {
            attendanceBtn.addEventListener('click', function() {
                window.location.href = 'attendance/index.html';
            });
        }

        const reportIssueBtn = document.getElementById('reportIssueBtn');
        if (reportIssueBtn) {
            reportIssueBtn.addEventListener('click', function() {
                window.location.href = 'my-reported-issues/index.html';
            });
        }

        const wagesBtn = document.getElementById('wagesBtn');
        if (wagesBtn) {
            wagesBtn.addEventListener('click', function() {
                window.location.href = 'my-wages/index.html';
            });
        }

        document.querySelectorAll('.btn-view-details').forEach(function(btn) {
            btn.addEventListener('click', function() {
                const taskId = this.getAttribute('data-task-id');
                window.location.href = 'buttons/view-details/index.html?id=' + taskId;
            });
        });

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
    }

    function showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        const toastMessage = document.getElementById('toastMessage');
        
        if (toastMessage) {
            toastMessage.textContent = message;
        }
        
        if (toast) {
            toast.classList.add('show');
            setTimeout(function() {
                toast.classList.remove('show');
            }, 3000);
        }
    }

    api.registerSocket('Worker', workerId);
    
    api.on('tasks:change', ({ action, data }) => {
        console.log('Task change received:', action, data);
        loadTasks();
    });

    setInterval(loadTasks, 30000);
});