/**
 * Worker Dashboard - Main Script
 * Handles all interactions, task state management, navigation, and UI updates
 */

document.addEventListener('DOMContentLoaded', async function() {
    let userTasks = [];
    let workerId = null;
    let isLoading = false;
    let currentAttendance = null;

    workerId = parseInt(localStorage.getItem('userId'));
    
    // Populate header with logged-in user's info
    const userName = localStorage.getItem('userName') || 'Worker';
    const userRole = localStorage.getItem('userRole') || 'Worker';
    const welcomeEl = document.getElementById('welcomeMessage');
    const avatarEl = document.getElementById('userAvatar');
    const roleEl = document.getElementById('userRole');
    
    if (welcomeEl) welcomeEl.textContent = `Welcome back, ${userName.split(' ')[0]}!`;
    if (avatarEl) {
        const nameParts = userName.split(' ');
        avatarEl.textContent = nameParts.map(p => p[0]).join('').toUpperCase().substring(0, 2);
    }
    if (roleEl) roleEl.textContent = userRole;
    
    // Attach handlers immediately so UI is responsive while data loads
    attachEventHandlers();

    // Check for pending farmer invitations - redirect if any
    await checkPendingInvitations();

    await loadCurrentAttendance();
    await loadTasks();
    await updateStats();

    async function checkPendingInvitations() {
        try {
            const invitations = await api.getWorkerInvitations();
            if (invitations && invitations.length > 0) {
                window.location.href = '../worker-requests/index.html';
                return;
            }
        } catch (error) {
            console.error('Failed to check invitations:', error);
        }
    }

    async function loadCurrentAttendance() {
        if (!workerId) return;
        
        try {
            const records = await api.getAttendance(workerId);
            const today = new Date().toISOString().split('T')[0];
            const todayRecords = records?.filter(r => r.date === today) || [];
            currentAttendance = todayRecords.length > 0 ? todayRecords[todayRecords.length - 1] : undefined;
            
            updateAttendanceButtons(currentAttendance);
            updateWeeklyAttendance(records);
        } catch (error) {
            console.error('Failed to load current attendance:', error);
        }
    }
    
    function updateAttendanceButtons(attendance) {
        const checkinBtn = document.getElementById('checkinBtn');
        const checkoutBtn = document.getElementById('checkoutBtn');
        
        if (!checkinBtn || !checkoutBtn) return;
        
        if (attendance?.status === 'pending_checkin') {
            checkinBtn.textContent = 'Pending';
            checkinBtn.style.background = '#f59e0b';
            checkinBtn.disabled = true;
            checkoutBtn.disabled = true;
            checkoutBtn.textContent = 'Check Out';
            checkoutBtn.style.background = '';
        } else if (attendance?.status === 'present' || (attendance?.checkIn && !attendance?.checkOut && attendance?.status !== 'pending_checkout')) {
            checkinBtn.textContent = 'Checked In';
            checkinBtn.style.background = '#10b981';
            checkinBtn.disabled = true;
            checkoutBtn.disabled = false;
            checkoutBtn.style.background = '';
            checkoutBtn.textContent = 'Check Out';
        } else if (attendance?.status === 'pending_checkout') {
            checkinBtn.textContent = 'Checked In';
            checkinBtn.style.background = '#10b981';
            checkinBtn.disabled = true;
            checkoutBtn.textContent = 'Pending';
            checkoutBtn.style.background = '#f59e0b';
            checkoutBtn.disabled = true;
        } else if (attendance?.status === 'approved' || (attendance?.checkOut && attendance?.status !== 'pending_checkout')) {
            checkinBtn.disabled = false;
            checkinBtn.textContent = 'Check In';
            checkinBtn.style.background = '';
            checkoutBtn.disabled = true;
            checkoutBtn.textContent = 'Check Out';
            checkoutBtn.style.background = '';
        } else {
            checkinBtn.disabled = false;
            checkinBtn.textContent = 'Check In';
            checkinBtn.style.background = '';
            checkoutBtn.disabled = true;
            checkoutBtn.textContent = 'Check Out';
            checkoutBtn.style.background = '';
        }
    }

    async function loadTodayStatus() {
        if (!workerId) return;
        try {
            const records = await api.getAttendance(workerId);
            const today = new Date().toISOString().split('T')[0];
            const todayRecord = records?.find(r => r.date === today);
            
            const checkinBtn = document.getElementById('checkinBtn');
            const checkoutBtn = document.getElementById('checkoutBtn');
            
            if (todayRecord?.status === 'pending_checkin') {
                if (checkinBtn) {
                    checkinBtn.textContent = 'Pending';
                    checkinBtn.style.background = '#f59e0b';
                    checkinBtn.disabled = true;
                }
                if (checkoutBtn) {
                    checkoutBtn.disabled = true;
                }
            } else if (todayRecord?.status === 'present' || (todayRecord?.checkIn && !todayRecord?.checkOut && todayRecord?.status !== 'pending_checkout')) {
                if (checkinBtn) {
                    checkinBtn.textContent = 'Checked In';
                    checkinBtn.style.background = '#10b981';
                    checkinBtn.disabled = true;
                }
                if (checkoutBtn) {
                    checkoutBtn.disabled = false;
                    checkoutBtn.textContent = 'Check Out';
                }
            } else if (todayRecord?.status === 'pending_checkout') {
                if (checkinBtn) {
                    checkinBtn.textContent = 'Checked In';
                    checkinBtn.style.background = '#10b981';
                    checkinBtn.disabled = true;
                }
                if (checkoutBtn) {
                    checkoutBtn.textContent = 'Pending';
                    checkoutBtn.style.background = '#f59e0b';
                    checkoutBtn.disabled = true;
                }
            } else if (todayRecord?.status === 'approved' || (todayRecord?.checkOut && todayRecord?.status !== 'pending_checkout')) {
                if (checkinBtn) {
                    checkinBtn.textContent = 'Completed';
                    checkinBtn.disabled = true;
                }
                if (checkoutBtn) {
                    checkoutBtn.textContent = 'Checked Out';
                    checkoutBtn.style.background = '#10b981';
                    checkoutBtn.disabled = true;
                }
            }
        } catch (error) {
            console.error('Failed to load today status:', error);
        }
    }

    async function loadTasks() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            let tasks;
            if (workerId) {
                console.log('Loading tasks for worker:', workerId);
                tasks = await api.getWorkerTasks(workerId);
                console.log('Tasks loaded:', tasks);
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
            console.log('User tasks after filtering:', userTasks);
            renderTasks(userTasks);
        } catch (error) {
            console.error('Failed to load tasks:', error);
            const taskCardsContainer = document.getElementById('tasksList');
            if (taskCardsContainer) {
                taskCardsContainer.innerHTML = '<div class="no-tasks">Failed to load tasks. <button onclick="loadTasks()">Retry</button></div>';
            }
            showToast('Failed to load tasks', 'error');
        } finally {
            isLoading = false;
        }
    }

    function updateWeeklyAttendance(records) {
        const dayNames = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
        const today = new Date();
        const currentDayOfWeek = today.getDay();
        const monday = new Date(today);
        monday.setDate(today.getDate() - ((currentDayOfWeek + 6) % 7));
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);

        dayNames.forEach(dayName => {
            const dayEl = document.querySelector(`.attendance-day[data-day="${dayName}"]`);
            if (!dayEl) return;
            const statusEl = dayEl.querySelector('.day-status');
            const hoursEl = dayEl.querySelector('.day-hours');
            const dayOfWeek = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(dayName);
            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

            if (isWeekend) {
                statusEl.className = 'day-status weekend';
                statusEl.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/></svg>';
                hoursEl.textContent = '--';
                return;
            }

            const dayDate = new Date(monday);
            const dayIndex = dayNames.indexOf(dayName);
            dayDate.setDate(monday.getDate() + dayIndex);
            const dateStr = dayDate.toISOString().split('T')[0];

            if (dayDate > today) {
                statusEl.className = 'day-status';
                statusEl.innerHTML = '';
                hoursEl.textContent = '--';
                return;
            }

            const record = records?.find(r => r.date === dateStr);

            if (!record) {
                statusEl.className = 'day-status';
                statusEl.innerHTML = '';
                hoursEl.textContent = '--';
                return;
            }

            if (record.checkIn) {
                statusEl.className = 'day-status present';
                statusEl.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>';

                if (record.checkOut) {
                    const checkInDate = new Date(record.checkIn);
                    const checkOutDate = new Date(record.checkOut);
                    const hours = ((checkOutDate - checkInDate) / (1000 * 60 * 60)).toFixed(1);
                    hoursEl.textContent = hours + 'h';
                } else {
                    hoursEl.textContent = '—';
                }
            } else {
                statusEl.className = 'day-status absent';
                statusEl.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
                hoursEl.textContent = '—';
            }
        });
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
            btn.addEventListener('click', function() {
                const taskId = this.getAttribute('data-task-id');
                window.location.href = `buttons/start-task/index.html?id=${taskId}`;
            });
        });

        document.querySelectorAll('.btn-action.btn-mark-complete').forEach(btn => {
            btn.addEventListener('click', function() {
                const taskId = this.getAttribute('data-task-id');
                window.location.href = `buttons/mark-complete/index.html?id=${taskId}`;
            });
        });

        document.querySelectorAll('.btn-update-progress').forEach(btn => {
            btn.addEventListener('click', function() {
                const taskId = this.getAttribute('data-task-id');
                window.location.href = `buttons/update-progress/index.html?id=${taskId}`;
            });
        });

        document.querySelectorAll('.btn-view-details').forEach(btn => {
            btn.addEventListener('click', function() {
                const taskId = this.getAttribute('data-task-id');
                window.location.href = `buttons/view-details/index.html?id=${taskId}`;
            });
        });
    }

    function attachEventHandlers() {
        const checkinBtn = document.getElementById('checkinBtn');
        if (checkinBtn) {
            checkinBtn.addEventListener('click', async function() {
                try {
                    if (workerId) {
                        await api.checkIn(workerId);
                    }
                    addPendingNotification('checkin');
                    this.textContent = 'Pending';
                    this.style.background = '#f59e0b';
                    this.disabled = true;
                    
                    const checkoutBtn = document.getElementById('checkoutBtn');
                    if (checkoutBtn) {
                        checkoutBtn.disabled = true;
                        checkoutBtn.textContent = 'Check Out';
                    }
                } catch (error) {
                    console.error('Check-in failed:', error);
                    showToast('Check-in failed', 'error');
                }
            });
        }

        const checkoutBtn = document.getElementById('checkoutBtn');
        if (checkoutBtn) {
            checkoutBtn.addEventListener('click', async function() {
                try {
                    await api.checkOut();
                    addPendingNotification('checkout');
                    this.textContent = 'Pending';
                    this.style.background = '#f59e0b';
                    this.disabled = true;
                    
                    const checkinBtn = document.getElementById('checkinBtn');
                    if (checkinBtn) {
                        checkinBtn.disabled = true;
                        checkinBtn.textContent = 'Checked In';
                    }
                } catch (error) {
                    console.error('Checkout failed:', error);
                    showToast('Checkout failed', 'error');
                }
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
                window.location.href = '../worker-attendance/attendance.html';
            });
        }

        const reportIssueBtn = document.getElementById('reportIssueBtn');
        if (reportIssueBtn) {
            reportIssueBtn.addEventListener('click', function() {
                window.location.href = '../report-new-issue-worker/index.html';
            });
        }

        const wagesBtn = document.getElementById('wagesBtn');
        if (wagesBtn) {
            wagesBtn.addEventListener('click', function() {
                window.location.href = '../worker-wages/index.html';
            });
        }

        const logoutModal = document.getElementById('logoutModal');
        const cancelLogout = document.getElementById('cancelLogout');
        const confirmLogout = document.getElementById('confirmLogout');
        const logoutBtn = document.getElementById('logoutBtn');

        function performLogout() {
            localStorage.clear();
            window.location.href = '../global/index.html';
        }

        function openLogoutModal() {
            if (logoutModal) {
                logoutModal.classList.add('active');
            } else if (typeof dialog !== 'undefined' && dialog.confirm) {
                dialog.confirm('Are you sure you want to logout?', {
                    title: 'Logout',
                    confirmText: 'Logout',
                    onConfirm: performLogout
                });
            } else {
                performLogout();
            }
        }

        function closeLogoutModal() {
            if (logoutModal) {
                logoutModal.classList.remove('active');
            }
        }

        if (logoutBtn) {
            logoutBtn.addEventListener('click', openLogoutModal);
        }

        if (cancelLogout) {
            cancelLogout.addEventListener('click', closeLogoutModal);
        }

        if (confirmLogout) {
            confirmLogout.addEventListener('click', performLogout);
        }

        if (logoutModal) {
            logoutModal.addEventListener('click', function(e) {
                if (e.target === logoutModal) {
                    closeLogoutModal();
                }
            });
        }

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && logoutModal && logoutModal.classList.contains('active')) {
                closeLogoutModal();
            }
        });
    }

    async function updateStats() {
        // Tasks Completed
        const tasksCompletedEl = document.getElementById('tasksCompleted');
        if (tasksCompletedEl) {
            const completedTasks = userTasks.filter(t => t.status === 'completed').length;
            tasksCompletedEl.textContent = completedTasks;
        }

        // Attendance & Hours This Week
        if (workerId) {
            try {
                const records = await api.getAttendance(workerId);
                const today = new Date();
                
                // Attendance: Last 30 days
                const last30Days = new Date(today);
                last30Days.setDate(today.getDate() - 30);
                const recentRecords = records.filter(r => new Date(r.date) >= last30Days);
                const presentDays = recentRecords.filter(r => r.checkIn).length;
                const attendancePercentage = recentRecords.length > 0 ? Math.round((presentDays / recentRecords.length) * 100) : 0;
                const attendanceEl = document.getElementById('attendancePercentage');
                if (attendanceEl) attendanceEl.textContent = `${attendancePercentage}%`;

                // Hours This Week
                const startOfWeek = new Date(today);
                startOfWeek.setDate(today.getDate() - ((today.getDay() + 6) % 7));
                const weekRecords = records.filter(r => new Date(r.date) >= startOfWeek && new Date(r.date) <= today);
                let totalHours = 0;
                weekRecords.forEach(r => {
                    if (r.checkIn && r.checkOut) {
                        const checkIn = new Date(r.checkIn);
                        const checkOut = new Date(r.checkOut);
                        totalHours += (checkOut - checkIn) / (1000 * 60 * 60);
                    }
                });
                const hoursEl = document.getElementById('hoursThisWeek');
                const hoursProgress = document.getElementById('hoursProgressBar');
                if (hoursEl) hoursEl.innerHTML = `${totalHours.toFixed(0)}<span class="stat-total">/40</span>`;
                if (hoursProgress) hoursProgress.style.width = `${Math.min((totalHours / 40) * 100, 100)}%`;
            } catch (error) {
                console.error('Failed to load attendance stats:', error);
            }
        }

        // Notifications
        await loadNotifications();
    }

    async function loadNotifications() {
        if (!workerId) return;
        try {
            const notifications = await api.getNotifications(workerId) || [];
            const notifCountEl = document.querySelector('.notif-count');
            const notifListEl = document.querySelector('.notifications-list');
            
            if (notifCountEl) {
                const unreadCount = notifications.filter(n => !n.read).length;
                notifCountEl.textContent = `${unreadCount} new`;
            }
            
            if (notifListEl) {
                notifListEl.innerHTML = notifications.map(notif => `
                    <div class="notif-item ${notif.read ? '' : 'unread'}">
                        <div class="notif-icon notif-icon-${notif.type || 'blue'}">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                ${notif.icon || '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'}
                            </svg>
                        </div>
                        <div class="notif-content">
                            <p class="notif-title">${notif.title}</p>
                            <p class="notif-desc">${notif.description}</p>
                            <span class="notif-time">${notif.time}</span>
                        </div>
                    </div>
                `).join('');
            }
        } catch (error) {
            console.error('Failed to load notifications:', error);
        }
    }

    function showToast(message, type = 'success') {
        // Use global showToast from toast.js if available, fallback to local toast element
        if (window.showToast && window.showToast !== showToast) {
            window.showToast(message, type);
            return;
        }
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

    function addPendingNotification(type) {
        const notificationsList = document.querySelector('.notifications-list');
        if (!notificationsList) return;
        
        const title = type === 'checkin' ? 'Check-in Pending' : 'Check-out Pending';
        const desc = type === 'checkin' 
            ? 'Your check-in request is pending approval' 
            : 'Your check-out request is pending approval';
        
        const notifItem = document.createElement('div');
        notifItem.className = 'notif-item unread';
        notifItem.innerHTML = `
            <div class="notif-icon notif-icon-blue">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
            </div>
            <div class="notif-content">
                <p class="notif-title">${title}</p>
                <p class="notif-desc">${desc}</p>
                <span class="notif-time">Just now</span>
            </div>
        `;
        
        notificationsList.prepend(notifItem);
        
        const notifCount = document.querySelector('.notif-count');
        if (notifCount) {
            const currentText = notifCount.textContent;
            const match = currentText.match(/(\d+)/);
            const currentCount = match ? parseInt(match[1]) : 0;
            notifCount.textContent = `${currentCount + 1} new`;
        }
    }

    api.registerSocket('Worker', workerId);
    
    api.on('tasks:change', ({ action, data }) => {
        console.log('Task change received:', action, data);
        showToast('New tasks assigned or schedule updated!', 'success');
        loadTasks();
    });
    
    api.on('attendance:change', () => {
        loadCurrentAttendance();
        updateStats();
    });

    // Listen for farmer approval of check-in/out
    api.on('checkin:approved', () => {
        const today = new Date().toISOString().split('T')[0];
        localStorage.removeItem(`pendingCheckin_${workerId}_${today}`);
        showToast('Check-in approved by farmer!');
        loadCurrentAttendance();
        updateStats();
    });

    api.on('checkout:approved', () => {
        const today = new Date().toISOString().split('T')[0];
        localStorage.removeItem(`pendingCheckout_${workerId}_${today}`);
        showToast('Check-out approved by farmer!');
        loadCurrentAttendance();
        updateStats();
    });

    // Listen for leave approval
    api.on('leave:approved', (data) => {
        showToast(`Your ${data.leaveType || 'leave'} request has been approved!`, 'success');
        loadNotifications();
    });

    api.on('leave:rejected', (data) => {
        showToast(`Your ${data.leaveType || 'leave'} request has been rejected`, 'error');
        loadNotifications();
    });

    setInterval(async () => {
        // Only poll tasks, attendance is handled via Socket.io
        await loadTasks();
    }, 10000);
});