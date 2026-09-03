/**
 * Worker Dashboard - Main Script
 * Handles check-in/out, tasks, attendance, and UI updates
 */

document.addEventListener('DOMContentLoaded', async function() {
    let userTasks = [];
    let workerId = null;
    let isLoading = false;
    let currentAttendance = null;

    workerId = parseInt(localStorage.getItem('userId'));
    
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
    
    attachEventHandlers();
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
            
            updateAttendanceUI(currentAttendance);
            updateWeeklyAttendance(records);
        } catch (error) {
            console.error('Failed to load current attendance:', error);
        }
    }
    
    function updateAttendanceUI(attendance) {
        const checkinBtn = document.getElementById('checkinBtn');
        const checkoutBtn = document.getElementById('checkoutBtn');
        const statusArea = document.getElementById('attendanceStatusArea');
        
        if (!checkinBtn || !checkoutBtn) return;

        const status = attendance?.status;
        const hasCheckIn = !!attendance?.checkIn;
        const hasCheckOut = !!attendance?.checkOut;

        // Clear status area
        if (statusArea) statusArea.innerHTML = '';

        if (!attendance || status === 'approved' || status === 'rejected') {
            // STATE: Not Checked In (or previous session completed/rejected)
            // Show Check In button available
            checkinBtn.textContent = 'Check In';
            checkinBtn.style.background = '';
            checkinBtn.disabled = false;
            checkoutBtn.disabled = true;
            checkoutBtn.textContent = 'Check Out';
            checkoutBtn.style.background = '';

            if (status === 'rejected' && statusArea) {
                statusArea.innerHTML = '<div class="status-info status-rejected">Today\'s check-in was rejected by farmer</div>';
            }
        } else if (status === 'pending_checkin') {
            // STATE: Checked In, waiting for farmer approval
            checkinBtn.textContent = 'Checked In';
            checkinBtn.style.background = '#10b981';
            checkinBtn.disabled = true;
            checkoutBtn.disabled = true;
            checkoutBtn.textContent = 'Check Out';
            checkoutBtn.style.background = '';

            if (statusArea) {
                const farmerName = getFarmerName(attendance.farmerId);
                const checkInTime = formatTime(attendance.checkIn);
                statusArea.innerHTML = `
                    <div class="status-info status-pending">
                        <div class="status-title">Checked In</div>
                        <div class="status-detail">Farmer: ${farmerName}</div>
                        <div class="status-detail">Check-in Time: ${checkInTime}</div>
                        <div class="status-detail">Status: <span class="status-badge-text pending">Pending</span></div>
                    </div>
                `;
            }
        } else if (status === 'present') {
            // STATE: Check-in accepted by farmer, can now check out
            checkinBtn.textContent = 'Checked In';
            checkinBtn.style.background = '#10b981';
            checkinBtn.disabled = true;
            checkoutBtn.disabled = false;
            checkoutBtn.textContent = 'Check Out';
            checkoutBtn.style.background = '';

            if (statusArea) {
                const farmerName = getFarmerName(attendance.farmerId);
                const checkInTime = formatTime(attendance.checkIn);
                statusArea.innerHTML = `
                    <div class="status-info status-accepted">
                        <div class="status-title">Checked In</div>
                        <div class="status-detail">Farmer: ${farmerName}</div>
                        <div class="status-detail">Check-in Time: ${checkInTime}</div>
                        <div class="status-detail">Status: <span class="status-badge-text accepted">Accepted</span></div>
                    </div>
                `;
            }
        } else if (status === 'pending_checkout') {
            // STATE: Checked out, waiting for farmer approval
            checkinBtn.textContent = 'Checked In';
            checkinBtn.style.background = '#10b981';
            checkinBtn.disabled = true;
            checkoutBtn.textContent = 'Checked Out';
            checkoutBtn.style.background = '#f59e0b';
            checkoutBtn.disabled = true;

            if (statusArea) {
                const farmerName = getFarmerName(attendance.farmerId);
                const checkInTime = formatTime(attendance.checkIn);
                const checkOutTime = formatTime(attendance.checkOut);
                statusArea.innerHTML = `
                    <div class="status-info status-pending">
                        <div class="status-title">Checked Out</div>
                        <div class="status-detail">Farmer: ${farmerName}</div>
                        <div class="status-detail">Check-in: ${checkInTime} | Check-out: ${checkOutTime}</div>
                        <div class="status-detail">Status: <span class="status-badge-text pending">Checkout Pending</span></div>
                    </div>
                `;
            }
        }
    }

    function getFarmerName(farmerId) {
        if (!farmerId) return 'Unknown Farmer';
        // Try to find from cached users or just return ID
        try {
            const users = JSON.parse(localStorage.getItem('cachedUsers') || '[]');
            const farmer = users.find(u => u.id === farmerId);
            if (farmer) return farmer.name || `Farmer #${farmerId}`;
        } catch(e) {}
        return `Farmer #${farmerId}`;
    }

    function formatTime(timeStr) {
        if (!timeStr) return '--:--';
        try {
            const parts = timeStr.split(':');
            let hours = parseInt(parts[0]);
            const minutes = parts[1] || '00';
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12 || 12;
            return `${hours}:${minutes} ${ampm}`;
        } catch(e) {
            return timeStr;
        }
    }

    async function loadTasks() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            let tasks;
            if (workerId) {
                tasks = await api.getWorkerTasks(workerId);
            } else {
                tasks = await api.getTasks();
            }
            userTasks = tasks || [];
            renderTasks(userTasks);
        } catch (error) {
            console.error('Failed to load tasks:', error);
            const taskCardsContainer = document.getElementById('tasksList');
            if (taskCardsContainer) {
                taskCardsContainer.innerHTML = '<div class="no-tasks">Failed to load tasks. <button onclick="loadTasks()">Retry</button></div>';
            }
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

            const dayIndex = dayNames.indexOf(dayName);
            const dayDate = new Date(monday);
            dayDate.setDate(monday.getDate() + dayIndex);
            const dateStr = dayDate.toISOString().split('T')[0];

            if (dayDate > today) {
                statusEl.className = 'day-status';
                statusEl.innerHTML = '';
                hoursEl.textContent = '--';
                return;
            }

            const record = records?.find(r => r.date === dateStr);

            if (!record || record.status === 'rejected') {
                statusEl.className = 'day-status absent';
                statusEl.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
                hoursEl.textContent = '—';
                return;
            }

            // Show present for accepted (present/approved) or pending_checkin
            if (record.status === 'present' || record.status === 'approved' || record.status === 'pending_checkin' || record.status === 'pending_checkout') {
                statusEl.className = 'day-status present';
                statusEl.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>';
                // Show 8 hours if accepted, otherwise show --
                if (record.status === 'present' || record.status === 'approved') {
                    hoursEl.textContent = '8h';
                } else {
                    hoursEl.textContent = '—';
                }
            } else {
                statusEl.className = 'day-status';
                statusEl.innerHTML = '';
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
            if (hours > 0) return `${hours}h remaining`;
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
                if (this.disabled) return;
                try {
                    this.disabled = true;
                    this.textContent = 'Checking In...';
                    
                    await api.checkIn(workerId);
                    
                    showToast('Check-in request sent! Waiting for farmer approval.', 'success');
                    await loadCurrentAttendance();
                    await updateStats();
                } catch (error) {
                    console.error('Check-in failed:', error);
                    showToast(error.message || 'Check-in failed. Please try again.', 'error');
                    this.disabled = false;
                    this.textContent = 'Check In';
                }
            });
        }

        const checkoutBtn = document.getElementById('checkoutBtn');
        if (checkoutBtn) {
            checkoutBtn.addEventListener('click', async function() {
                if (this.disabled) return;
                try {
                    this.disabled = true;
                    this.textContent = 'Checking Out...';
                    
                    await api.checkOut();
                    
                    showToast('Check-out request sent! Waiting for farmer approval.', 'success');
                    await loadCurrentAttendance();
                    await updateStats();
                } catch (error) {
                    console.error('Checkout failed:', error);
                    showToast(error.message || 'Checkout failed. Please try again.', 'error');
                    this.disabled = false;
                    this.textContent = 'Check Out';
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
            } else {
                performLogout();
            }
        }

        function closeLogoutModal() {
            if (logoutModal) {
                logoutModal.classList.remove('active');
            }
        }

        if (logoutBtn) logoutBtn.addEventListener('click', openLogoutModal);
        if (cancelLogout) cancelLogout.addEventListener('click', closeLogoutModal);
        if (confirmLogout) confirmLogout.addEventListener('click', performLogout);
        if (logoutModal) {
            logoutModal.addEventListener('click', function(e) {
                if (e.target === logoutModal) closeLogoutModal();
            });
        }

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && logoutModal && logoutModal.classList.contains('active')) {
                closeLogoutModal();
            }
        });
    }

    async function updateStats() {
        const tasksCompletedEl = document.getElementById('tasksCompleted');
        if (tasksCompletedEl) {
            const completedTasks = userTasks.filter(t => t.status === 'completed').length;
            tasksCompletedEl.textContent = completedTasks;
        }

        if (workerId) {
            try {
                const records = await api.getAttendance(workerId);
                const today = new Date();
                
                // Attendance: Last 30 days - only count accepted (present/approved)
                const last30Days = new Date(today);
                last30Days.setDate(today.getDate() - 30);
                const recentRecords = records.filter(r => new Date(r.date) >= last30Days);
                const acceptedDays = recentRecords.filter(r => r.status === 'present' || r.status === 'approved').length;
                const totalDays = recentRecords.length;
                const attendancePercentage = totalDays > 0 ? Math.round((acceptedDays / totalDays) * 100) : 0;
                const attendanceEl = document.getElementById('attendancePercentage');
                if (attendanceEl) attendanceEl.textContent = `${attendancePercentage}%`;

                // Hours This Week - only count accepted attendance (8 hrs each)
                const startOfWeek = new Date(today);
                startOfWeek.setDate(today.getDate() - ((today.getDay() + 6) % 7));
                const weekRecords = records.filter(r => new Date(r.date) >= startOfWeek && new Date(r.date) <= today);
                const acceptedWeekDays = weekRecords.filter(r => r.status === 'present' || r.status === 'approved').length;
                const totalHours = acceptedWeekDays * 8;
                const hoursEl = document.getElementById('hoursThisWeek');
                const hoursProgress = document.getElementById('hoursProgressBar');
                if (hoursEl) hoursEl.innerHTML = `${totalHours}<span class="stat-total">/40</span>`;
                if (hoursProgress) hoursProgress.style.width = `${Math.min((totalHours / 40) * 100, 100)}%`;
            } catch (error) {
                console.error('Failed to load attendance stats:', error);
            }
        }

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
        if (window.showToast && window.showToast !== showToast) {
            window.showToast(message, type);
            return;
        }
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

    // Socket listeners for real-time updates
    api.registerSocket('Worker', workerId);
    
    api.on('tasks:change', ({ action, data }) => {
        loadTasks();
    });
    
    api.on('attendance:change', () => {
        loadCurrentAttendance();
        updateStats();
    });

    api.on('checkin:approved', (data) => {
        showToast('Check-in approved by farmer! +8 hours added.', 'success');
        loadCurrentAttendance();
        updateStats();
    });

    api.on('checkout:approved', (data) => {
        showToast('Check-out approved by farmer!', 'success');
        loadCurrentAttendance();
        updateStats();
    });

    api.on('attendance:rejected', (data) => {
        showToast('Your attendance was rejected by farmer.', 'error');
        loadCurrentAttendance();
        updateStats();
    });

    api.on('leave:approved', (data) => {
        showToast(`Your ${data.leaveType || 'leave'} request has been approved!`, 'success');
        loadNotifications();
    });

    api.on('leave:rejected', (data) => {
        showToast(`Your ${data.leaveType || 'leave'} request has been rejected`, 'error');
        loadNotifications();
    });

    // Poll for updates
    setInterval(async () => {
        await loadTasks();
    }, 10000);

    setInterval(async () => {
        await loadCurrentAttendance();
    }, 15000);
});
