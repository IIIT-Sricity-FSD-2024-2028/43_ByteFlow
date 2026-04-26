/**
 * Farmer Dashboard - Dynamic Statistics & Overview
 * Loads real data from backend API
 */

let dashboardData = { crops: [], tasks: [], users: [], issues: [] };
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const headerButtons = document.querySelectorAll('.header-button');
    const actionButtons = document.querySelectorAll('.action-button');
    const quickActionBtns = document.querySelectorAll('.quick-action-btn');
    const newCropBtn = document.querySelector('.new-crop-btn');
    const reminderItems = document.querySelectorAll('.reminder-item');
    const warningItems = document.querySelectorAll('.warning-item');

    await loadDashboardData();
    attachEventHandlers();

    async function loadDashboardData() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            const [crops, tasks, users, issues] = await Promise.all([
                api.getCrops(),
                api.getTasks(),
                api.getUsers(),
                api.getIssues()
            ]);
            
            dashboardData = {
                crops: crops || [],
                tasks: tasks || [],
                users: users || [],
                issues: issues || []
            };
            
            renderDashboard();
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
        } finally {
            isLoading = false;
        }
    }

    function renderDashboard() {
        const activeTasks = dashboardData.tasks.filter(t => t.status === 'in-progress' || t.status === 'pending').length;
        const activeWorkers = dashboardData.users.filter(u => u.role === 'WORKER' && u.status === 'active').length;
        const highAlerts = dashboardData.issues.filter(i => (i.priority === 'high' || i.priority === 'medium') && i.status !== 'resolved').length;
        
        const statTasks = document.getElementById('stat-active-tasks');
        const statWorkers = document.getElementById('stat-active-workers');
        const statAlerts = document.getElementById('stat-high-alerts');
        
        if (statTasks) statTasks.textContent = activeTasks;
        if (statWorkers) statWorkers.textContent = activeWorkers;
        if (statAlerts) statAlerts.textContent = highAlerts;

        renderReminders();
        renderWarnings();
        renderCrops();
    }

    function renderReminders() {
        const container = document.getElementById('reminders-list');
        if (!container) return;
        
        const pendingTasks = dashboardData.tasks.filter(t => t.status === 'pending').slice(0, 4);
        
        if (pendingTasks.length === 0) {
            container.innerHTML = '<div class="no-data">No pending reminders</div>';
            return;
        }
        
        container.innerHTML = pendingTasks.map(task => `
            <div class="reminder-item">
                <img src="calendar.png">
                <div class="reminder-content">
                    <span class="reminder-title">${task.title || 'Task'}</span>
                    <span class="reminder-time">Due: ${task.deadline || 'Not set'}</span>
                </div>
                <span class="priority-badge ${task.priority || 'medium'}">${task.priority || 'medium'}</span>
            </div>
        `).join('');
    }

    function renderWarnings() {
        const container = document.getElementById('warnings-list');
        if (!container) return;
        
        const openIssues = dashboardData.issues.filter(i => i.status !== 'resolved' && i.status !== 'closed').slice(0, 4);
        
        if (openIssues.length === 0) {
            container.innerHTML = '<div class="no-data">No warnings</div>';
            return;
        }
        
        container.innerHTML = openIssues.map(issue => `
            <div class="warning-item">
                <img src="warnings.png">
                <div class="warning-content">
                    <span class="warning-title">${issue.title || 'Issue'}</span>
                    <span class="warning-desc">${issue.description || ''}</span>
                </div>
            </div>
        `).join('');
    }

    function renderCrops() {
        const container = document.getElementById('crops-list');
        if (!container) return;
        
        const crops = dashboardData.crops.filter(c => c.status === 'growing' || c.status === 'planned').slice(0, 4);
        
        if (crops.length === 0) {
            container.innerHTML = '<div class="no-data">No crops found. Add a crop to get started.</div>';
            return;
        }
        
        container.innerHTML = crops.map(crop => `
            <div class="crop-item">
                <div class="crop-icon"><img src="plant.png"></div>
                <div class="crop-details">
                    <span class="crop-name">${crop.name || crop.cropName || 'Unnamed Crop'}</span>
                    <span class="crop-info">Status: ${crop.status || 'Unknown'}</span>
                    <span class="crop-info">Sowing Date: ${crop.sowingDate || 'Not set'}</span>
                </div>
            </div>
        `).join('');
    }

    function renderList(selector, html) {
        const el = document.querySelector(selector);
        if (el) el.innerHTML = html || '<div class="no-data">No data</div>';
    }

    function attachEventHandlers() {
        headerButtons.forEach(btn => {
            btn.addEventListener('click', function() {
                const btnText = this.textContent.trim();
                if (btnText === 'Alerts') {
                    window.location.href = '../warnings-alerts/index.html';
                } else if (btnText.includes('Add Crop')) {
                    window.location.href = '../crop-planning/index.html';
                }
            });
        });

        actionButtons.forEach(btn => {
            btn.addEventListener('click', function() {
                const btnText = this.textContent;
                if (btnText === 'Manage Crops') {
                    window.location.href = '../crop-planning/index.html';
                } else if (btnText === 'Manage Workers') {
                    window.location.href = '../worker-management-farmer/index.html';
                } else if (btnText === 'View Timeline') {
                } else if (btnText === 'Manage Resources') {
                    window.location.href = '../resource-management/index.html';
                } else if (btnText === 'View Finances') {
                    window.location.href = '../farmer-wages-management/index.html';
                } else if (btnText === 'View Reports') {
                    window.location.href = '../report-analytics/index.html';
                }
            });
        });

        quickActionBtns.forEach(btn => {
            btn.addEventListener('click', function() {
                const btnText = this.textContent.trim();
                if (btnText === 'Tasks') {
                    window.location.href = '../tasks-allotment/index.html';
                } else if (btnText === 'Attendance') {
                    window.location.href = '../attendance-management/index.html';
                } else if (btnText === 'Issues') {
                    window.location.href = '../farmer-issue-dashboard/index.html';
                }
            });
        });

        if (newCropBtn) {
            newCropBtn.addEventListener('click', function() {
                window.location.href = '../crop-planning/index.html';
            });
        }

        reminderItems.forEach(item => {
            item.addEventListener('click', function() {
                const title = this.querySelector('.reminder-title');
                console.log('Reminder clicked:', title?.textContent);
            });
        });

        warningItems.forEach(item => {
            item.addEventListener('click', function() {
                window.location.href = '../warnings-alerts/index.html';
            });
        });

        const userAvatar = document.querySelector('.user-avatar');
        if (userAvatar) {
            userAvatar.addEventListener('click', function() {
                if (confirm('Logout?')) {
                    localStorage.clear();
                    window.location.href = '../global/index.html';
                }
            });
        }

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
        }

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && logoutModal && logoutModal.classList.contains('active')) {
                logoutModal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function() {
            const logoutModal = document.getElementById('logoutModal');
            if (logoutModal) {
                logoutModal.classList.add('active');
                document.body.style.overflow = 'hidden';
            }
        });
    }

    api.on('crops:change', () => loadDashboardData());
    api.on('tasks:change', () => loadDashboardData());
    api.on('users:change', () => loadDashboardData());
    api.on('issues:change', () => loadDashboardData());
    api.registerSocket('Farmer');

    setInterval(loadDashboardData, 30000);
});