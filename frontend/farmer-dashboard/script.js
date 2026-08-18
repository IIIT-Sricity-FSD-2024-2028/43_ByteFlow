/**
 * Farmer Dashboard - Dynamic Statistics & Overview
 * Loads real data from backend API
 */

let dashboardData = { crops: [], tasks: [], users: [], issues: [] };
let isLoading = false;
let onlineUsers = new Map();
let farmerWorkers = [];
let supervisorSelected = false;

document.addEventListener('DOMContentLoaded', async function() {
    const headerButtons = document.querySelectorAll('.action-btn');
    const actionButtons = document.querySelectorAll('.action-button');
    const quickActionBtns = document.querySelectorAll('.quick-action-btn');
    const newCropBtn = document.querySelector('.add-crop-btn');
    const remindersList = document.getElementById('reminders-list');
    const warningsList = document.getElementById('warnings-list');

    await initSupervisorLock();
    
    attachEventHandlers();
    attachSupervisionDiscoveryHandlers();
    setupChatButton();

    loadDashboardData();
    loadSuggestions();
    loadMySupervisionStatus();
    loadInspectionRequests();
    loadOnlineUsers();
    initFarmerOnboardingCheck();

    window.addEventListener('storage', function(e) {
        if (e.key === 'activeWarningsCounts') updateAlertCounts();
    });
    setInterval(updateAlertCounts, 30000);

    async function setupChatButton() {
        const chatBtn = document.getElementById('chatWithSupervisorBtn');
        if (!chatBtn) return;

        chatBtn.addEventListener('click', async () => {
            if (!supervisorSelected) {
                showToast('First connect a supervisor to unlock', 'error');
                return;
            }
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
            if (!supervisorSelected) {
                showToast('First connect a supervisor to unlock', 'error');
                return;
            }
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
        farmerWorkers = dashboardData.users.filter(u => u.role === 'Worker');
        const issueAlerts = dashboardData.issues.filter(i => (i.priority === 'high' || i.priority === 'medium') && i.status !== 'resolved').length;
        
        const statTasks = document.getElementById('stat-active-tasks');
        const statWorkers = document.getElementById('stat-active-workers');
        const statAlerts = document.getElementById('stat-high-alerts');
        
        if (statTasks) statTasks.textContent = activeTasks;
        updateWorkersOnline();
        if (statAlerts && !getStoredAlertCounts()) statAlerts.textContent = issueAlerts;

        renderReminders();
        renderWarnings();
        renderCrops();
        updateAlertCounts();
    }

    async function loadOnlineUsers() {
        try {
            const online = await api.getOnlineUsers();
            onlineUsers.clear();
            (online || []).forEach(u => {
                if (u && u.userId !== undefined && u.userId !== null) {
                    onlineUsers.set(Number(u.userId), { role: u.role, userId: Number(u.userId) });
                }
            });
            updateWorkersOnline();
        } catch (error) {
            console.error('Failed to load online users:', error);
        }
    }

    function updateWorkersOnline() {
        const container = document.getElementById('workers-online-list');
        const countBadge = document.getElementById('workers-online-count');
        const statWorkers = document.getElementById('stat-active-workers');

        const onlineWorkers = farmerWorkers.filter(w => onlineUsers.has(Number(w.id)));
        const totalWorkers = farmerWorkers.length;

        if (statWorkers) statWorkers.textContent = totalWorkers;
        if (countBadge) countBadge.textContent = `${onlineWorkers.length} online`;

        if (!container) return;

        if (totalWorkers === 0) {
            container.innerHTML = '<div class="no-data">No workers assigned yet. Add workers to see live status.</div>';
            return;
        }

        const sorted = [...farmerWorkers].sort((a, b) => {
            const ao = onlineUsers.has(Number(a.id)) ? 1 : 0;
            const bo = onlineUsers.has(Number(b.id)) ? 1 : 0;
            return bo - ao;
        });

        container.innerHTML = sorted.map(w => {
            const isOnline = onlineUsers.has(Number(w.id));
            const workerName = escapeHtml(w.name || `${w.firstName || ''} ${w.lastName || ''}`.trim() || 'Worker');
            return `
                <div class="worker-online-item ${isOnline ? 'is-online' : ''}">
                    <span class="online-dot ${isOnline ? 'online' : 'offline'}"></span>
                    <span class="worker-online-name">${workerName}</span>
                    <span class="worker-online-status ${isOnline ? 'online' : 'offline'}">${isOnline ? 'Online' : 'Offline'}</span>
                </div>
            `;
        }).join('');
    }

    api.on('presence:online', (data) => {
        if (data && data.userId !== undefined && data.userId !== null) {
            onlineUsers.set(Number(data.userId), { role: data.role, userId: Number(data.userId) });
            updateWorkersOnline();
        }
    });

    api.on('presence:offline', (data) => {
        if (data && data.userId !== undefined && data.userId !== null) {
            onlineUsers.delete(Number(data.userId));
            updateWorkersOnline();
        }
    });

    function getStoredAlertCounts() {
        try {
            const raw = localStorage.getItem('activeWarningsCounts');
            if (raw) {
                const data = JSON.parse(raw);
                if (typeof data.high === 'number' || typeof data.medium === 'number' || typeof data.low === 'number') {
                    return data;
                }
            }
        } catch (e) {
            console.error('Failed to read stored alert counts:', e);
        }
        return null;
    }

    function updateAlertCounts() {
        const statAlerts = document.getElementById('stat-high-alerts');
        const badge = document.getElementById('alertsBadge');
        if (!statAlerts && !badge) return;

        const stored = getStoredAlertCounts();
        const total = stored
            ? (Number(stored.high) || 0) + (Number(stored.medium) || 0) + (Number(stored.low) || 0)
            : dashboardData.issues.filter(i => (i.priority === 'high' || i.priority === 'medium') && i.status !== 'resolved').length;
        const highAlerts = stored
            ? (Number(stored.high) || 0) + (Number(stored.medium) || 0)
            : total;

        if (statAlerts) statAlerts.textContent = highAlerts;
        if (badge) {
            badge.textContent = total;
            badge.style.display = total > 0 ? 'inline-flex' : 'none';
        }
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
                const btnText = this.textContent.trim();
                const supervisorRequired = ['View Timeline', 'View Finances', 'View Reports'].includes(btnText);
                
                if (supervisorRequired && !supervisorSelected) {
                    e.preventDefault();
                    showToast('First connect a supervisor to unlock', 'error');
                    return;
                }
                
                e.preventDefault();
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
        const logoutBtn = document.getElementById('logoutBtn') || document.querySelector('.icon-btn[title="Logout"]');

        if (logoutBtn) {
            logoutBtn.addEventListener('click', function() {
                if (logoutModal) {
                    logoutModal.classList.add('active');
                    document.body.style.overflow = 'hidden';
                } else if (confirm('Are you sure you want to logout?')) {
                    localStorage.clear();
                    window.location.href = '../global/index.html';
                }
            });
        }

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

    api.on('supervisions:change', () => {
        loadMySupervisionStatus();
        initSupervisorLock();
    });
    api.on('plans:change', () => {
        loadMySupervisionStatus();
        initSupervisorLock();
    });

    // ==========================================
    // FARMER SUPERVISION & SCHEME WORKFLOW LOGIC
    // ==========================================
    var cachedSupervisions = [];
    var cachedDiscoveredSupervisors = [];
    var selectedPlanForRequest = null;

    async function loadMySupervisionStatus() {
        const container = document.getElementById('mySupervisionContainer');
        if (!container) return;

        try {
            if (!cachedSupervisions || cachedSupervisions.length === 0) {
                container.innerHTML = `
                    <div style="background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 12px; padding: 20px; text-align: center;">
                        <div style="width: 24px; height: 24px; border: 2px solid #E2E8F0; border-top-color: #00A955; border-radius: 50%; margin: 0 auto 8px auto; animation: supervisionSpin 0.8s linear infinite;"></div>
                        <style>@keyframes supervisionSpin { to { transform: rotate(360deg); } }</style>
                        <p style="font-size: 13px; color: #64748B;">Loading supervision requests...</p>
                    </div>
                `;
            }

            cachedSupervisions = await api.getMyFarmerSupervisions();

            if (!cachedSupervisions || cachedSupervisions.length === 0) {
                container.innerHTML = `
                    <div style="background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 12px; padding: 24px; text-align: center;">
                        <p style="font-size: 14px; font-weight: 600; color: #334155; margin-bottom: 4px;">No Active Supervision or Pending Requests</p>
                        <p style="font-size: 13px; color: #64748B; margin-bottom: 14px;">Browse verified supervisors and select a plan tailored for your farm.</p>
                        <button class="action-btn green-btn" onclick="document.getElementById('discoverSupervisorsBtn').click()" style="padding: 9px 18px; font-size: 13px; margin: 0 auto; display: inline-flex; align-items: center; gap: 6px;">
                            🔍 Discover Supervisors & Choose Plan
                        </button>
                    </div>
                `;
                return;
            }

            const activeList = cachedSupervisions.filter(s => s.status === 'accepted');
            const pendingList = cachedSupervisions.filter(s => s.status === 'pending');
            const otherList = cachedSupervisions.filter(s => s.status === 'rejected' || s.status === 'cancelled');

            let html = '<div style="display: flex; flex-direction: column; gap: 14px; margin-top: 8px;">';

            // Active Supervision Agreements
            if (activeList.length > 0) {
                activeList.forEach(item => {
                    const snap = item.planSnapshot || {};
                    const services = Array.isArray(snap.services) ? snap.services : [snap.services];
                    const avatarInitial = (item.supervisorName || 'S').charAt(0).toUpperCase();

                    html += `
                        <div class="active-supervision-box" style="background: linear-gradient(135deg, #F0FDF4 0%, #DCFCE7 100%); border: 1px solid #BBF7D0; border-radius: 14px; padding: 18px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
                            <div style="display: flex; gap: 14px; align-items: flex-start;">
                                <div style="width: 44px; height: 44px; border-radius: 50%; background: #00A955; color: white; font-weight: 700; font-size: 18px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                                    ${avatarInitial}
                                </div>
                                <div>
                                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                                        <span style="font-weight: 700; font-size: 16px; color: #0F172A;">Supervisor: ${escapeHtml(item.supervisorName)}</span>
                                        <span class="badge" style="background: #10B981; color: white; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 12px;">Active Supervision</span>
                                    </div>
                                    <div style="font-size: 14px; font-weight: 700; color: #059669; margin-bottom: 4px;">
                                        Plan: ${escapeHtml(snap.title || 'Supervision Plan')} — ₹${snap.price || 0} <span style="font-size: 12px; font-weight: 500; color: #475569;">/ ${escapeHtml(snap.duration || '3 Months')}</span>
                                    </div>
                                    <div style="font-size: 12.5px; color: #334155;">
                                        <strong>Services:</strong> ${services.map(s => escapeHtml(s)).join(', ')} • <strong>Frequency:</strong> ${escapeHtml(snap.frequency || 'Weekly')}
                                    </div>
                                    <div style="font-size: 12px; color: #64748B; margin-top: 2px;">
                                        Start Date: ${item.startDate || item.requestedStartDate || 'Active'} • End Date: ${item.endDate || 'Ongoing'}
                                    </div>
                                </div>
                            </div>
                            <div style="display: flex; gap: 8px;">
                                <button class="action-btn" onclick="openChatWithSupervisor(${item.supervisorId}, '${escapeHtml(item.supervisorName)}')" style="padding: 8px 14px; font-size: 13px; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 8px; cursor: pointer;">
                                    💬 Chat with Supervisor
                                </button>
                                <button class="action-btn" onclick="cancelMySupervision(${item.id})" style="padding: 8px 14px; font-size: 13px; background: #FEF2F2; color: #DC2626; border: 1px solid #FCA5A5; border-radius: 8px; cursor: pointer;">
                                    Cancel
                                </button>
                            </div>
                        </div>
                    `;
                });
            }

            // Pending Plan Requests
            if (pendingList.length > 0) {
                pendingList.forEach(item => {
                    const snap = item.planSnapshot || {};
                    const avatarInitial = (item.supervisorName || 'S').charAt(0).toUpperCase();
                    const reqDate = item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently';

                    html += `
                        <div class="pending-supervision-box" style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 14px; padding: 18px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
                            <div style="display: flex; gap: 14px; align-items: flex-start;">
                                <div style="width: 44px; height: 44px; border-radius: 50%; background: #F59E0B; color: white; font-weight: 700; font-size: 18px; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                                    ${avatarInitial}
                                </div>
                                <div>
                                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                                        <span style="font-weight: 700; font-size: 15.5px; color: #78350F;">Supervisor: ${escapeHtml(item.supervisorName)}</span>
                                        <span class="badge" style="background: #F59E0B; color: white; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 12px;">⏳ Request Pending</span>
                                    </div>
                                    <div style="font-size: 14px; font-weight: 700; color: #B45309; margin-bottom: 4px;">
                                        Plan: ${escapeHtml(snap.title || 'Supervision Plan')} — ₹${snap.price || 0} <span style="font-size: 12px; font-weight: 500; color: #78350F;">/ ${escapeHtml(snap.duration || '3 Months')}</span>
                                    </div>
                                    <div style="font-size: 12.5px; color: #92400E;">
                                        <strong>Requested On:</strong> ${reqDate} • <strong>Requested Start Date:</strong> ${item.requestedStartDate || 'Asap'}
                                    </div>
                                    ${item.notes ? `<div style="font-size: 12px; color: #B45309; margin-top: 2px; font-style: italic;">"Notes: ${escapeHtml(item.notes)}"</div>` : ''}
                                </div>
                            </div>
                            <button onclick="cancelMySupervision(${item.id})" style="padding: 8px 14px; font-size: 13px; background: #FFFFFF; color: #92400E; border: 1px solid #FCD34D; border-radius: 8px; cursor: pointer; font-weight: 600;">
                                Cancel Request
                            </button>
                        </div>
                    `;
                });
            }

            // Rejected / Cancelled Requests
            if (otherList.length > 0) {
                otherList.forEach(item => {
                    if (item.status === 'rejected') {
                        html += `
                            <div style="background: #FEF2F2; border: 1px solid #FCA5A5; border-radius: 12px; padding: 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px;">
                                <div>
                                    <div style="font-size: 13.5px; font-weight: 700; color: #991B1B;">❌ Request Declined by ${escapeHtml(item.supervisorName)}</div>
                                    <div style="font-size: 12.5px; color: #7F1D1D; margin-top: 2px;">
                                        Plan: ${escapeHtml(item.planSnapshot?.title || 'Plan')} (₹${item.planSnapshot?.price || 0}) ${item.rejectionReason ? `• Reason: "${escapeHtml(item.rejectionReason)}"` : ''}
                                    </div>
                                </div>
                                <span class="badge" style="background: #EF4444; color: white; font-size: 11px; padding: 2px 8px; border-radius: 10px;">Rejected</span>
                            </div>
                        `;
                    }
                });
            }

            html += '</div>';
            container.innerHTML = html;

        } catch (error) {
            console.error('Failed to load my supervision status:', error);
            container.innerHTML = `
                <div style="padding: 20px; text-align: center; border: 1px dashed #FCA5A5; background: #FEF2F2; border-radius: 12px;">
                    <p style="font-size: 14px; font-weight: 600; color: #991B1B;">Unable to load supervision status</p>
                    <button class="action-btn" onclick="window.loadMySupervisionStatus()" style="margin-top: 8px; padding: 6px 14px; font-size: 12px; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 6px; cursor: pointer;">
                        ↺ Retry
                    </button>
                </div>
            `;
        }
    }

    // Expose to window scope for retry button onclick handler
    window.loadMySupervisionStatus = loadMySupervisionStatus;

    window.openChatWithSupervisor = function(supId, supName) {
        localStorage.setItem('chatWithUserId', supId.toString());
        localStorage.setItem('chatWithUserName', supName);
        window.location.href = '../chat-with-supervisor/index.html';
    };

    window.cancelMySupervision = async function(supervisionId) {
        if (confirm('Are you sure you want to cancel this supervision request / agreement?')) {
            try {
                await api.cancelSupervision(supervisionId);
                showToast('Supervision cancelled.');
                await loadMySupervisionStatus();
            } catch (err) {
                console.error('Failed to cancel supervision:', err);
                showToast('Failed to cancel supervision', 'error');
            }
        }
    };

    async function checkSupervisorStatus() {
        const userId = localStorage.getItem('userId');
        if (!userId) return false;

        try {
            const user = await api.getUser(parseInt(userId, 10));
            if (user.assignedSupervisorId) {
                return true;
            }
            const supervisions = await api.getMyFarmerSupervisions();
            const activeOrPending = (supervisions || []).some(s => s.status === 'accepted' || s.status === 'pending');
            return activeOrPending;
        } catch (e) {
            console.error('Failed to check supervisor status:', e);
            return false;
        }
    }

    function applySupervisorLocks(hasSupervisor) {
        supervisorSelected = hasSupervisor;
        
        const lockTargets = [
            { id: 'chatWithSupervisorBtn', label: 'Chat with Supervisor' },
            { selector: '.action-cards-row:first-child .action-card:nth-child(3)', label: 'Activity Timeline' },
            { selector: '.action-cards-row:nth-child(2) .action-card:nth-child(2)', label: 'Financial Management' },
            { selector: '.action-cards-row:nth-child(2) .action-card:nth-child(3)', label: 'Reports & Analytics' },
            { id: 'requestInspectionBtn', label: 'Request Inspection' }
        ];

        lockTargets.forEach(target => {
            const el = target.id ? document.getElementById(target.id) : document.querySelector(target.selector);
            if (!el) return;
            
            if (hasSupervisor) {
                el.classList.remove('lock-overlay');
                el.style.pointerEvents = '';
                const btn = el.querySelector('.action-button, .icon-btn, .quick-action-btn') || el;
                btn.onclick = null;
                btn.style.pointerEvents = '';
            } else {
                el.classList.add('lock-overlay');
                el.style.pointerEvents = 'none';
                
                if (!el.querySelector('.lock-tooltip')) {
                    const tooltip = document.createElement('span');
                    tooltip.className = 'lock-tooltip';
                    tooltip.textContent = 'First connect a supervisor to unlock';
                    el.appendChild(tooltip);
                }
                
                const btn = el.querySelector('.action-button, .icon-btn, .quick-action-btn') || el;
                btn.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    showToast('Please select a supervisor first', 'error');
                    return false;
                };
                btn.style.pointerEvents = 'none';
            }
        });
    }

    async function initSupervisorLock() {
        const hasSupervisor = await checkSupervisorStatus();
        applySupervisorLocks(hasSupervisor);
    }

    async function loadDiscoveredSupervisors() {
        const container = document.getElementById('supervisorsDiscoveryList');
        if (!container) return;

        const searchQuery = document.getElementById('discoverSearchInput')?.value || '';
        const cropFilter = document.getElementById('discoverCropFilter')?.value || '';

        try {
            container.innerHTML = '<div class="loading">Searching verified supervisors...</div>';
            cachedDiscoveredSupervisors = await api.discoverSupervisors(searchQuery, cropFilter);

            if (!cachedDiscoveredSupervisors || cachedDiscoveredSupervisors.length === 0) {
                container.innerHTML = '<div class="no-data full-width">No supervisors found matching your criteria. Try clearing filters.</div>';
                return;
            }

            container.innerHTML = cachedDiscoveredSupervisors.map(sup => {
                const plans = sup.plans || sup.activePlans || [];
                const priceText = plans.length > 0 
                    ? `Plans starting from ₹${Math.min(...plans.map(p => Number(p.price) || 0))}`
                    : 'No public schemes currently';

                return `
                    <div class="supervisor-card">
                        <div>
                            <div class="supervisor-card-header">
                                <div class="supervisor-avatar">${sup.name ? sup.name.charAt(0).toUpperCase() : 'S'}</div>
                                <div class="supervisor-info">
                                    <div class="supervisor-name">
                                        ${escapeHtml(sup.name)}
                                        <span class="verified-badge">✓ Verified</span>
                                    </div>
                                    <div class="supervisor-qual">${escapeHtml(sup.qualification || 'Agri Specialist')}</div>
                                </div>
                            </div>

                            <div class="supervisor-stats-pills">
                                <span class="stat-pill">⭐ ${sup.rating || 4.8} Rating</span>
                                <span class="stat-pill">📍 ${escapeHtml(sup.serviceArea || sup.district || 'Regional')}</span>
                                <span class="stat-pill">💼 ${sup.experience || sup.experienceYears || 5} Exp</span>
                            </div>

                            <div class="supervisor-plans-summary">
                                <strong>${plans.length} Supervision Plan(s) Available</strong><br>
                                <span style="color:#00A955; font-weight:600;">${priceText}</span>
                            </div>
                        </div>

                        <button class="action-btn view-sup-profile-btn" data-id="${sup.id}" style="width: 100%; padding: 10px; background: #F0FDF4; border: 1px solid #86EFAC; color: #166534; font-weight: 600; border-radius: 8px; cursor: pointer;">
                            View Profile & Select Plan →
                        </button>
                    </div>
                `;
            }).join('');

            container.querySelectorAll('.view-sup-profile-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const supId = parseInt(btn.dataset.id);
                    openSupervisorProfileModal(supId);
                });
            });

        } catch (error) {
            console.error('Failed to discover supervisors:', error);
            container.innerHTML = '<div class="no-data full-width">Failed to load supervisors.</div>';
        }
    }
    window.loadDiscoveredSupervisors = loadDiscoveredSupervisors;

    async function openSupervisorProfileModal(supervisorId) {
        const modal = document.getElementById('supervisorProfileModal');
        const headerContainer = document.getElementById('profileCardHeader');
        const plansContainer = document.getElementById('supervisorProfilePlansList');
        if (!modal || !headerContainer || !plansContainer) return;

        try {
            plansContainer.innerHTML = '<div class="loading">Loading plans...</div>';
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';

            const data = await api.getSupervisorProfile(supervisorId);
            const sup = (data && data.supervisor) ? data.supervisor : data;
            const plans = (data && data.plans && data.plans.length) ? data.plans : (sup.plans || sup.activePlans || []);

            headerContainer.innerHTML = `
                <div class="supervisor-avatar" style="width:64px; height:64px; font-size:26px;">${(sup.name || 'S').charAt(0).toUpperCase()}</div>
                <div>
                    <h3 style="font-size: 20px; font-weight: 700; color: #0F172A; display:flex; align-items:center; gap:8px;">
                        ${escapeHtml(sup.name || 'Supervisor')}
                        <span class="verified-badge">✓ Verified Supervisor</span>
                    </h3>
                    <p style="font-size: 14px; color: #475569; margin-top:2px;">${escapeHtml(sup.qualification || 'Agricultural Specialist')} • ${escapeHtml(sup.serviceArea || sup.district || 'All Districts')}</p>
                    <p style="font-size: 13px; color: #64748B; margin-top:6px;">${escapeHtml(sup.bio || 'Provides expert crop guidance, pest management, and regular farm visits to boost yield.')}</p>
                </div>
            `;

            if (!plans || plans.length === 0) {
                plansContainer.innerHTML = '<div class="no-data full-width">This supervisor has not created any active plans yet.</div>';
                return;
            }

            plansContainer.innerHTML = plans.map(plan => {
                const services = Array.isArray(plan.services) ? plan.services : (plan.services ? [plan.services] : []);
                const crops = Array.isArray(plan.targetCrops) ? plan.targetCrops : (plan.targetCrops ? [plan.targetCrops] : []);

                return `
                    <div class="plan-select-card">
                        <div>
                            <h4 style="font-size: 17px; font-weight: 700; color: #0F172A;">${escapeHtml(plan.title)}</h4>
                            <div class="plan-select-price">₹${plan.price} <span>/ ${plan.duration || '3 Months'}</span></div>
                            <p style="font-size: 13px; color: #475569; margin-bottom: 12px;">${escapeHtml(plan.description)}</p>

                            <div style="font-size: 12px; color: #334155; margin-bottom: 10px;">
                                <div><strong>Frequency:</strong> ${escapeHtml(plan.frequency)}</div>
                                <div><strong>Target Crops:</strong> ${crops.map(c => escapeHtml(c)).join(', ')}</div>
                            </div>

                            <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom: 14px;">
                                ${services.map(s => `<span style="background:#E2E8F0; padding:2px 8px; border-radius:4px; font-size:11px;">✓ ${escapeHtml(s)}</span>`).join('')}
                            </div>
                        </div>

                        <button class="action-btn select-plan-btn" data-plan-id="${plan.id}" style="width:100%; padding:10px; background:#00A955; color:white; font-weight:600; border:none; border-radius:8px; cursor:pointer;">
                            Select Plan & Request Supervision →
                        </button>
                    </div>
                `;
            }).join('');

            plansContainer.querySelectorAll('.select-plan-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const pId = parseInt(btn.dataset.planId);
                    const selectedPlan = plans.find(p => p.id === pId);
                    if (selectedPlan) {
                        openConfirmRequestModal(selectedPlan, sup);
                    }
                });
            });

        } catch (error) {
            console.error('Failed to load supervisor profile:', error);
            showToast('Failed to load supervisor profile', 'error');
        }
    }

    function openConfirmRequestModal(plan, supervisor) {
        selectedPlanForRequest = { plan, supervisor };
        const modal = document.getElementById('confirmSupervisionRequestModal');
        const summaryBox = document.getElementById('requestPlanSummaryBox');
        if (!modal || !summaryBox) return;

        document.getElementById('selectedPlanIdInput').value = plan.id;
        
        // Default preferred date to today
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('requestedStartDateInput').value = today;

        summaryBox.innerHTML = `
            <strong>Supervisor:</strong> ${escapeHtml(supervisor.name)}<br>
            <strong>Plan Name:</strong> ${escapeHtml(plan.title)}<br>
            <strong>Price / Fee:</strong> ₹${plan.price} (${plan.duration})<br>
            <strong>Advice Frequency:</strong> ${escapeHtml(plan.frequency)}<br>
            <strong>Services Included:</strong> ${(plan.services || []).join(', ')}
        `;

        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function attachSupervisionDiscoveryHandlers() {
        const findHeaderBtn = document.getElementById('findSupervisorHeaderBtn');
        const discoverBtn = document.getElementById('discoverSupervisorsBtn');

        const discoverModal = document.getElementById('discoverSupervisorsModal');
        const closeDiscoverModal = document.getElementById('closeDiscoverModal');
        const applyFiltersBtn = document.getElementById('applyFiltersBtn');
        const searchInput = document.getElementById('discoverSearchInput');

        const profileModal = document.getElementById('supervisorProfileModal');
        const closeProfileModal = document.getElementById('closeProfileModal');

        const confirmModal = document.getElementById('confirmSupervisionRequestModal');
        const closeConfirmModal = document.getElementById('closeConfirmRequestModal');
        const cancelConfirmBtn = document.getElementById('cancelConfirmRequestBtn');
        const submitForm = document.getElementById('submitSupervisionForm');

        const openDiscoverPage = () => {
            window.location.href = '../find-supervisors/index.html';
        };

        findHeaderBtn?.addEventListener('click', openDiscoverPage);
        discoverBtn?.addEventListener('click', openDiscoverPage);

        const closeD = () => {
            discoverModal?.classList.remove('active');
            document.body.style.overflow = '';
        };

        closeDiscoverModal?.addEventListener('click', closeD);
        applyFiltersBtn?.addEventListener('click', loadDiscoveredSupervisors);
        searchInput?.addEventListener('keyup', (e) => {
            if (e.key === 'Enter') loadDiscoveredSupervisors();
        });

        closeProfileModal?.addEventListener('click', () => {
            profileModal?.classList.remove('active');
            document.body.style.overflow = '';
        });

        const closeC = () => {
            confirmModal?.classList.remove('active');
            document.body.style.overflow = '';
        };

        closeConfirmModal?.addEventListener('click', closeC);
        cancelConfirmBtn?.addEventListener('click', closeC);

        if (submitForm) {
            submitForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const planId = parseInt(document.getElementById('selectedPlanIdInput').value);
                const requestedStartDate = document.getElementById('requestedStartDateInput').value;
                const notes = document.getElementById('requestNotesInput').value.trim();

                try {
                    await api.requestSupervision({
                        planId,
                        requestedStartDate,
                        notes,
                    });

                    showToast('Supervision request sent successfully! Awaiting supervisor acceptance.');
                    closeC();
                    profileModal?.classList.remove('active');
                    discoverModal?.classList.remove('active');
                    document.body.style.overflow = '';

                    await loadMySupervisionStatus();
                } catch (error) {
                    console.error('Failed to submit supervision request:', error);
                    showToast('Failed to submit request: ' + (error.message || 'Unknown error'), 'error');
                }
            });
        }
    }

    // ==========================================
    // FARMER ONBOARDING REDIRECT & SUPERVISOR BANNER
    // ==========================================
    let currentUserProfile = null;

    async function initFarmerOnboardingCheck() {
        const userId = localStorage.getItem('userId');
        if (!userId) return;

        try {
            currentUserProfile = await api.getUser(parseInt(userId, 10));
            console.log('Current farmer user profile:', currentUserProfile);

            if (!currentUserProfile.farmerProfileCompleted) {
                localStorage.setItem('farmerProfileCompleted', 'false');
                window.location.href = '../complete-farmer-profile/index.html';
                return;
            } else {
                localStorage.setItem('farmerProfileCompleted', 'true');
                checkSupervisorBanner(currentUserProfile);
            }
        } catch (err) {
            console.error('Failed to check farmer onboarding status:', err);
        }
    }

    async function checkSupervisorBanner(user) {
        const banner = document.getElementById('chooseSupervisorBanner');
        if (!banner) return;

        if (!user || !user.farmerProfileCompleted) {
            banner.style.display = 'none';
            return;
        }

        // Check if supervisor is assigned
        if (user.assignedSupervisorId) {
            banner.style.display = 'none';
            return;
        }

        // Check if there are active/pending supervisions
        try {
            const supervisions = await api.getMyFarmerSupervisions();
            const activeOrPending = (supervisions || []).some(s => s.status === 'accepted' || s.status === 'pending');

            if (activeOrPending) {
                banner.style.display = 'none';
            } else {
                banner.style.display = 'flex';
            }
        } catch (e) {
            console.error('Failed to check supervisions for banner:', e);
            banner.style.display = 'flex';
        }
    }

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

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
        toast.style.background = type === 'error' ? '#CC3636' : '#266210';
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
    }
    
    const farmerId = parseInt(localStorage.getItem('userId'));
    api.registerSocket(api.getRole(), farmerId);

    setInterval(loadDashboardData, 30000);
});