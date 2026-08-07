/**
 * Farmer Dashboard - Dynamic Statistics & Overview
 * Loads real data from backend API
 */

let dashboardData = { crops: [], tasks: [], users: [], issues: [] };
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const headerButtons = document.querySelectorAll('.action-btn');
    const actionButtons = document.querySelectorAll('.action-button');
    const quickActionBtns = document.querySelectorAll('.quick-action-btn');
    const newCropBtn = document.querySelector('.add-crop-btn');
    const remindersList = document.getElementById('reminders-list');
    const warningsList = document.getElementById('warnings-list');

    await loadDashboardData();
    await loadSuggestions();
    attachEventHandlers();
    setupChatButton();
    loadInspectionRequests();

    async function setupChatButton() {
        const chatBtn = document.getElementById('chatWithSupervisorBtn');
        if (!chatBtn) return;

        chatBtn.addEventListener('click', async () => {
            try {
                const currentUserId = localStorage.getItem('userId');
                if (!currentUserId) return;
                
                const currentUser = await api.getUser(currentUserId);
                const supervisorId = currentUser.assignedSupervisorId;
                
                if (supervisorId) {
                    const supervisor = await api.getUser(supervisorId);
                    localStorage.setItem('chatWithUserId', supervisor.id.toString());
                    localStorage.setItem('chatWithUserName', supervisor.name);
                    window.location.href = '../chat-with-supervisor/index.html';
                } else {
                    showToast('No supervisor assigned to your account.', 'error');
                }
            } catch (error) {
                console.error('Failed to setup chat:', error);
                showToast('Failed to open chat.', 'error');
            }
        });
    }

    async function loadInspectionRequests() {
        try {
            const requests = await api.getInspectionRequests();
            renderRequestStatus(requests);
        } catch (error) {
            console.error('Failed to load inspection requests:', error);
        }
    }

    async function loadSuggestions() {
        const userId = localStorage.getItem('userId');
        if (!userId) return;

        try {
            const suggestions = await api.getSuggestionsByFarmer(parseInt(userId, 10));
            const pendingSuggestions = suggestions.filter(s => s.status === 'pending');
            renderSuggestions(pendingSuggestions);
        } catch (error) {
            console.error('Failed to load suggestions:', error);
        }
    }

    function renderSuggestions(suggestions) {
        const container = document.getElementById('suggestions-list');
        if (!container) return;

        if (!suggestions || suggestions.length === 0) {
            container.innerHTML = '<div class="no-data">No suggestions yet</div>';
            return;
        }

        container.innerHTML = suggestions.map(s => `
            <div class="suggestion-item ${s.status === 'pending' ? 'pending' : 'addressed'}">
                <div class="suggestion-header">
                    <span class="suggestion-subject">${s.subject || 'Suggestion'}</span>
                    <span class="suggestion-status ${s.status}">${s.status}</span>
                </div>
                <p class="suggestion-message">${s.message}</p>
                <div class="suggestion-footer">
                    <span class="suggestion-from">From: ${s.supervisorName || 'Supervisor'}</span>
                    <span class="suggestion-date">${new Date(s.createdAt).toLocaleDateString()}</span>
                    ${s.status === 'pending' ? `<button class="done-btn" onclick="markSuggestionDone(${s.id})">Mark Done</button>` : ''}
                </div>
            </div>
        `).join('');
    }

    window.markSuggestionDone = async function(suggestionId) {
        const container = document.getElementById('suggestions-list');
        const allItems = container?.querySelectorAll('.suggestion-item') || [];
        let targetItem = null;
        
        allItems.forEach(item => {
            const btn = item.querySelector('button[onclick*="markSuggestionDone"]');
            if (btn && btn.getAttribute('onclick').includes(String(suggestionId))) {
                targetItem = item;
            }
        });
        
        if (targetItem) {
            targetItem.style.transition = 'all 0.3s ease';
            targetItem.style.opacity = '0';
            targetItem.style.transform = 'translateX(20px)';
        }
        
        try {
            await api.updateSuggestion(suggestionId, { status: 'addressed' });
            console.log('Suggestion marked as done, ID:', suggestionId);
            
            setTimeout(() => {
                if (targetItem) {
                    targetItem.remove();
                }
                if (container && container.children.length === 0) {
                    container.innerHTML = '<div class="no-data">No suggestions yet</div>';
                }
            }, 300);
            
            showToast('Suggestion marked as done!');
        } catch (error) {
            console.error('Failed to update suggestion:', error);
            if (targetItem) {
                targetItem.style.opacity = '1';
                targetItem.style.transform = 'none';
            }
            showToast('Failed to mark suggestion as done', 'error');
        }
    }

    function renderRequestStatus(requests) {
        if (!requests || requests.length === 0) return;
        
        const pendingCount = requests.filter(r => r.status === 'pending').length;
        if (pendingCount > 0) {
            showToast(`You have ${pendingCount} pending request(s)`);
        }
    }

    const requestBtn = document.getElementById('requestInspectionBtn');
    const requestModal = document.getElementById('requestModal');
    const closeRequestModal = document.getElementById('closeRequestModal');
    const cancelRequest = document.getElementById('cancelRequest');
    const requestForm = document.getElementById('requestForm');

    if (requestBtn) {
        requestBtn.addEventListener('click', function() {
            if (requestModal) {
                requestModal.classList.add('active');
                document.body.style.overflow = 'hidden';
            }
        });
    }

    if (closeRequestModal) {
        closeRequestModal.addEventListener('click', function() {
            if (requestModal) {
                requestModal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }

    if (cancelRequest) {
        cancelRequest.addEventListener('click', function() {
            if (requestModal) {
                requestModal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }

    if (requestModal) {
        requestModal.addEventListener('click', function(e) {
            if (e.target === requestModal) {
                requestModal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }

    if (requestForm) {
        requestForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const farmerId = localStorage.getItem('userId');
            const farmerName = localStorage.getItem('userName');
            
            const requestData = {
                requestType: document.getElementById('requestType')?.value,
                message: document.getElementById('requestMessage')?.value,
                preferredDate: document.getElementById('preferredDate')?.value,
                farmName: document.getElementById('farmName')?.value,
                farmerId: farmerId,
                farmerName: farmerName,
                status: 'pending',
                createdAt: new Date().toISOString()
            };
            
            try {
                await api.createInspectionRequest(requestData);
                if (api.connected && api.socket) {
                    api.socket.emit('inspectionRequests:change', { action: 'create', data: requestData });
                }
                showToast('Request submitted successfully!');
                if (requestModal) {
                    requestModal.classList.remove('active');
                    document.body.style.overflow = '';
                    requestForm.reset();
                }
            } catch (error) {
                console.error('Failed to submit request:', error);
                showToast('Failed to submit request', 'error');
            }
        });
    }

    const userName = localStorage.getItem('userName');
    const userRole = localStorage.getItem('userRole');
    const userId = localStorage.getItem('userId');
    console.log('Farmer dashboard - userName:', userName, 'userRole:', userRole, 'userId:', userId);
    const welcomeMsg = document.getElementById('welcomeMessage');
    if (welcomeMsg && userName) {
        welcomeMsg.textContent = `Welcome back, ${userName}`;
    }

    async function loadDashboardData() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            const results = await Promise.allSettled([
                api.getCrops().catch(e => { console.error('Crops fetch failed:', e); return []; }),
                api.getTasks().catch(e => { console.error('Tasks fetch failed:', e); return []; }),
                api.getUsers().catch(e => { console.error('Users fetch failed:', e); return []; }),
                api.getIssues().catch(e => { console.error('Issues fetch failed:', e); return []; })
            ]);
            
            dashboardData = {
                crops: results[0].status === 'fulfilled' ? results[0].value : [],
                tasks: results[1].status === 'fulfilled' ? results[1].value : [],
                users: results[2].status === 'fulfilled' ? results[2].value : [],
                issues: results[3].status === 'fulfilled' ? results[3].value : []
            };
            
            renderDashboard();
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
            showErrorState();
        } finally {
            isLoading = false;
        }
    }

    function showErrorState() {
        const statsRow = document.querySelector('.stats-row');
        if (statsRow) {
            statsRow.innerHTML = '<div class="error-message">Failed to load some data. <button onclick="loadDashboardData()">Retry</button></div>';
        }
    }

    function renderDashboard() {
        const activeTasks = dashboardData.tasks.filter(t => t.status === 'in-progress' || t.status === 'pending').length;
        const activeWorkers = dashboardData.users.filter(u => u.role === 'Worker' && u.status === 'active').length;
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
            <div class="crop-item" onclick="window.location.href='../crop-planning/index.html?id=${crop.id}'" style="cursor: pointer;">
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
                    window.location.href = '../plan-new-crop/index.html';
                }
            });
        });

        actionButtons.forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.preventDefault();
                const btnText = this.textContent.trim();
                if (btnText === 'Manage Crops') {
                    window.location.href = '../crop-planning/index.html';
                } else if (btnText === 'Manage Workers') {
                    window.location.href = '../worker-management-farmer/index.html';
                } else if (btnText === 'View Timeline') {
                    window.location.href = '../crop-timeline-view/index.html';
                } else if (btnText === 'Manage Resources') {
                    window.location.href = '../resource-management/index.html';
                } else if (btnText === 'View Finances') {
                    window.location.href = '../finiancial_managment_index.html';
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
                } else if (btnText === 'Wages') {
                    window.location.href = '../farmer-wages-management/index.html';
                } else if (btnText === 'Issues') {
                    window.location.href = '../farmer-issue-dashboard/index.html';
                }
            });
        });

        if (newCropBtn) {
            newCropBtn.addEventListener('click', function() {
                window.location.href = '../plan-new-crop/index.html';
            });
        }

        if (remindersList) {
            remindersList.addEventListener('click', function(e) {
                const item = e.target.closest('.reminder-item');
                if (item) {
                    const title = item.querySelector('.reminder-title');
                    console.log('Reminder clicked:', title?.textContent);
                }
            });
        }

        if (warningsList) {
            warningsList.addEventListener('click', function(e) {
                const item = e.target.closest('.warning-item');
                if (item) {
                    window.location.href = '../warnings-alerts/index.html';
                }
            });
        }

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
    api.on('suggestions:change', () => loadSuggestions());
    api.on('inspectionRequests:change', () => {
        loadInspectionRequests();
    });
    
    function showToast(message, type = 'success') {
        let toast = document.querySelector('.toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'toast';
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.style.background = type === 'error' ? '#EF4444' : '#10B981';
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
    }
    
    const farmerId = parseInt(localStorage.getItem('userId'));
    api.registerSocket(api.getRole(), farmerId);

    setInterval(loadDashboardData, 30000);
});