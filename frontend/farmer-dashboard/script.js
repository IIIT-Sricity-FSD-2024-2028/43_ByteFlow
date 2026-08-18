/**
 * Farmer Dashboard - Dynamic Statistics & Overview
 * Loads real data from backend API
 */

let dashboardData = { crops: [], tasks: [], users: [], issues: [] };
let isLoading = false;
let onlineUsers = new Map();
let farmerWorkers = [];
let supervisorSelected = false;
let fullAccess = false;
let farmerState = 'no_supervisor';
let stateMessage = 'Please choose a supervisor first to access this feature.';
let currentSupervisorStatus = null;

function handleRestrictedFeatureClick(featureName) {
    if (farmerState === 'no_supervisor') {
        showToast('Please choose a supervisor first to access this feature.', 'error');
        setTimeout(() => {
            window.location.href = '../find-supervisors/index.html';
        }, 1200);
    } else if (farmerState === 'request_pending') {
        showToast('Your supervisor request is pending approval.', 'error');
    } else if (farmerState === 'payment_pending') {
        showToast('Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.', 'error');
        setTimeout(() => {
            window.location.href = '../farmer-payment/index.html';
        }, 1200);
    } else if (farmerState === 'profile_incomplete') {
        showToast('Please complete your farmer profile first.', 'error');
        setTimeout(() => {
            window.location.href = '../complete-farmer-profile/index.html';
        }, 1200);
    } else {
        showToast(stateMessage || 'Please choose a supervisor and complete the payment process to access this feature.', 'error');
    }
}

document.addEventListener('DOMContentLoaded', async function() {
    const headerButtons = document.querySelectorAll('.action-btn');
    const actionButtons = document.querySelectorAll('.action-button');
    const quickActionBtns = document.querySelectorAll('.quick-action-btn');
    const newCropBtn = document.querySelector('.add-crop-btn');
    const remindersList = document.getElementById('reminders-list');
    const warningsList = document.getElementById('warnings-list');

    attachEventHandlers();
    attachSupervisionDiscoveryHandlers();
    setupChatButton();

    // Check payment URL parameter
    const params = new URLSearchParams(window.location.search);
    if (params.get('paid') === '1') {
        showToast('Payment confirmed! All FarmOps features are unlocked.', 'success');
    } else if (params.get('locked') === '1') {
        setTimeout(() => {
            handleRestrictedFeatureClick('Locked Feature');
        }, 300);
    }

    // Load supervisor status immediately - this drives dashboard state and unlocking
    loadMySupervisor();

    window.addEventListener('storage', function(e) {
        if (e.key === 'activeWarningsCounts') updateAlertCounts();
    });
    setInterval(updateAlertCounts, 30000);

    async function setupChatButton() {
        const chatBtn = document.getElementById('chatWithSupervisorBtn');
        if (!chatBtn) return;

        chatBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            if (!fullAccess) {
                handleRestrictedFeatureClick('Chat with Supervisor');
                return;
            }
            try {
                const currentUserId = localStorage.getItem('userId');
                if (!currentUserId) return;
                
                const supervisorId = currentSupervisorStatus?.assigned?.supervisorId || localStorage.getItem('chatWithUserId');
                const supervisorName = currentSupervisorStatus?.assigned?.supervisorName || localStorage.getItem('chatWithUserName') || 'Supervisor';
                
                if (supervisorId) {
                    localStorage.setItem('chatWithUserId', supervisorId.toString());
                    localStorage.setItem('chatWithUserName', supervisorName);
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
            if (!fullAccess) {
                handleRestrictedFeatureClick('Request Inspection');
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
        const grid = document.getElementById('crops-grid');
        const container = document.getElementById('crops-list');
        const crops = dashboardData.crops || [];

        if (grid) {
            if (crops.length === 0) {
                grid.innerHTML = '<div class="no-data full-width">No crops added yet. Plan your first crop to get started!</div>';
            } else {
                grid.innerHTML = crops.map(crop => {
                    const statusClass = crop.healthStatus === 'good' ? 'good' : 
                                       crop.healthStatus === 'fair' ? 'fair' : 
                                       crop.healthStatus === 'poor' ? 'critical' : 'fair';
                    const progress = calculateCropProgress(crop);
                    
                    return `
                        <div class="crop-card" data-id="${crop.id}">
                            <div class="crop-header">
                                <span class="crop-name">${escapeHtml(crop.name || crop.cropName || 'Crop')}</span>
                                <span class="crop-badge ${statusClass}">${crop.stage || crop.status || 'Active'}</span>
                            </div>
                            <div class="crop-details">
                                <div class="crop-detail-item">
                                    <span class="detail-label">Area</span>
                                    <span class="detail-value">${crop.area || 0} acres</span>
                                </div>
                                <div class="crop-detail-item">
                                    <span class="detail-label">Planted</span>
                                    <span class="detail-value">${crop.plantingDate || crop.sowingDate ? new Date(crop.plantingDate || crop.sowingDate).toLocaleDateString() : 'N/A'}</span>
                                </div>
                            </div>
                            <div class="crop-progress-bar">
                                <div class="crop-progress-fill" style="width: ${progress}%"></div>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        if (container) {
            if (crops.length === 0) {
                container.innerHTML = '<div class="no-data">No crops found. Add a crop to get started.</div>';
            } else {
                container.innerHTML = crops.slice(0, 4).map(crop => `
                    <div class="crop-item" onclick="window.location.href='../crop-planning/index.html?id=${crop.id}'" style="cursor: pointer;">
                        <div class="crop-icon"><img src="plant.png"></div>
                        <div class="crop-details">
                            <span class="crop-name">${escapeHtml(crop.name || crop.cropName || 'Unnamed Crop')}</span>
                            <span class="crop-info">Status: ${escapeHtml(crop.status || 'Unknown')}</span>
                            <span class="crop-info">Sowing Date: ${crop.sowingDate || crop.plantingDate || 'Not set'}</span>
                        </div>
                    </div>
                `).join('');
            }
        }
    }

    function calculateCropProgress(crop) {
        if (!crop.plantingDate || !crop.expectedHarvestDate) return 50;
        const start = new Date(crop.plantingDate).getTime();
        const end = new Date(crop.expectedHarvestDate).getTime();
        const now = Date.now();
        if (now <= start) return 0;
        if (now >= end) return 100;
        return Math.round(((now - start) / (end - start)) * 100);
    }

    function renderList(selector, html) {
        const el = document.querySelector(selector);
        if (el) el.innerHTML = html || '<div class="no-data">No data</div>';
    }

    function attachEventHandlers() {
        const findSupHeaderBtn = document.getElementById('findSupervisorHeaderBtn');
        if (findSupHeaderBtn) {
            findSupHeaderBtn.addEventListener('click', (e) => {
                e.preventDefault();
                window.location.href = '../find-supervisors/index.html';
            });
        }

        const headerAddCropBtn = document.getElementById('headerAddCropBtn');
        if (headerAddCropBtn) {
            headerAddCropBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('Add Crop');
                    return;
                }
                window.location.href = '../plan-new-crop/index.html';
            });
        }

        const alertsBtn = document.getElementById('alertsBtn');
        if (alertsBtn) {
            alertsBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('Alerts');
                    return;
                }
                window.location.href = '../warnings-alerts/index.html';
            });
        }

        const manageCropsBtn = document.getElementById('manageCropsBtn');
        if (manageCropsBtn) {
            manageCropsBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('Manage Crops');
                    return;
                }
                window.location.href = '../crop-planning/index.html';
            });
        }

        const manageWorkersBtn = document.getElementById('manageWorkersBtn');
        if (manageWorkersBtn) {
            manageWorkersBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('Manage Workers');
                    return;
                }
                window.location.href = '../worker-management-farmer/index.html';
            });
        }

        const viewTimelineBtn = document.getElementById('viewTimelineBtn');
        if (viewTimelineBtn) {
            viewTimelineBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('View Timeline');
                    return;
                }
                window.location.href = '../crop-timeline-view/index.html';
            });
        }

        const manageResourcesBtn = document.getElementById('manageResourcesBtn');
        if (manageResourcesBtn) {
            manageResourcesBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('Manage Resources');
                    return;
                }
                window.location.href = '../resource-management/index.html';
            });
        }

        const viewFinancesBtn = document.getElementById('viewFinancesBtn');
        if (viewFinancesBtn) {
            viewFinancesBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('View Finances');
                    return;
                }
                window.location.href = '../finiancial_managment_index.html';
            });
        }

        const viewReportsBtn = document.getElementById('viewReportsBtn');
        if (viewReportsBtn) {
            viewReportsBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('View Reports');
                    return;
                }
                window.location.href = '../report-analytics/index.html';
            });
        }

        const tasksQuickBtn = document.getElementById('tasksQuickBtn');
        if (tasksQuickBtn) {
            tasksQuickBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('Tasks');
                    return;
                }
                window.location.href = '../tasks-allotment/index.html';
            });
        }

        const attendanceQuickBtn = document.getElementById('attendanceQuickBtn');
        if (attendanceQuickBtn) {
            attendanceQuickBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('Attendance');
                    return;
                }
                window.location.href = '../attendance-management/index.html';
            });
        }

        const wagesQuickBtn = document.getElementById('wagesQuickBtn');
        if (wagesQuickBtn) {
            wagesQuickBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('Wages');
                    return;
                }
                window.location.href = '../farmer-wages-management/index.html';
            });
        }

        const issuesQuickBtn = document.getElementById('issuesQuickBtn');
        if (issuesQuickBtn) {
            issuesQuickBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('Issues');
                    return;
                }
                window.location.href = '../farmer-issue-dashboard/index.html';
            });
        }

        const requestInspectionBtn = document.getElementById('requestInspectionBtn');
        if (requestInspectionBtn) {
            requestInspectionBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (!fullAccess) {
                    handleRestrictedFeatureClick('Request Inspection');
                    return;
                }
                const modal = document.getElementById('requestModal');
                if (modal) {
                    modal.classList.add('active');
                    document.body.style.overflow = 'hidden';
                }
            });
        }

        // Generic fallback for any other class-based elements
        headerButtons.forEach(btn => {
            btn.addEventListener('click', function(e) {
                const btnText = this.textContent.trim();
                if (btnText.includes('Find Supervisor') || this.id === 'findSupervisorHeaderBtn') {
                    e.preventDefault();
                    window.location.href = '../find-supervisors/index.html';
                } else if (btnText.includes('Alerts') || this.id === 'alertsBtn') {
                    if (!fullAccess) {
                        e.preventDefault();
                        handleRestrictedFeatureClick('Alerts');
                    }
                } else if (btnText.includes('Add Crop') || this.classList.contains('add-crop-btn')) {
                    if (!fullAccess) {
                        e.preventDefault();
                        handleRestrictedFeatureClick('Add Crop');
                    }
                }
            });
        });

        actionButtons.forEach(btn => {
            btn.addEventListener('click', function(e) {
                if (!fullAccess) {
                    e.preventDefault();
                    const btnText = this.textContent.trim();
                    handleRestrictedFeatureClick(btnText);
                }
            });
        });

        quickActionBtns.forEach(btn => {
            btn.addEventListener('click', function(e) {
                if (!fullAccess) {
                    e.preventDefault();
                    const btnText = this.textContent.trim();
                    handleRestrictedFeatureClick(btnText);
                }
            });
        });

        if (newCropBtn) {
            newCropBtn.addEventListener('click', function(e) {
                if (!fullAccess) {
                    e.preventDefault();
                    handleRestrictedFeatureClick('Add Crop');
                }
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
                    if (!fullAccess) {
                        e.preventDefault();
                        handleRestrictedFeatureClick('Alerts');
                        return;
                    }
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

    // ==========================================
    // FARMER SUPERVISION & ONBOARDING LOGIC
    // ==========================================
    var cachedSupervisions = [];
    var cachedDiscoveredSupervisors = [];
    var selectedPlanForRequest = null;
    let mySupervisorLoading = false;

    // ===== Single, fast supervisor & status loader =====
    async function loadMySupervisor() {
        const cardLoading = document.getElementById('mySupervisorLoading');
        const cardBody = document.getElementById('mySupervisorBody');
        const container = document.getElementById('mySupervisionContainer');

        if (mySupervisorLoading) return;
        mySupervisorLoading = true;

        if (cardLoading) cardLoading.style.display = 'flex';
        if (cardBody) cardBody.style.display = 'none';

        try {
            // Guard with timeout to guarantee no infinite loading
            const fetchPromise = api.getMySupervisionStatus();
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Request timed out while contacting server')), 5000)
            );
            const status = await Promise.race([fetchPromise, timeoutPromise]);
            currentSupervisorStatus = status;

            // If profile is not complete, redirect to completion page
            if (status.profileCompleted === false) {
                localStorage.setItem('farmerProfileCompleted', 'false');
                window.location.href = '../complete-farmer-profile/index.html';
                return;
            } else {
                localStorage.setItem('farmerProfileCompleted', 'true');
            }

            farmerState = status.state || 'no_supervisor';
            stateMessage = status.message || '';
            supervisorSelected = !!status.assigned || status.hasRequest;
            fullAccess = !status.locked;

            if (cardLoading) cardLoading.style.display = 'none';
            if (cardBody) cardBody.style.display = 'block';

            renderMySupervisorCard(status);
            renderSupervisionList(status.requests || []);
            renderOnboardingStatus(status);

            const banner = document.getElementById('chooseSupervisorBanner');
            if (banner) {
                banner.style.display = status.showChooseBanner ? 'flex' : 'none';
            }

            if (fullAccess) {
                loadDashboardData();
                loadSuggestions();
                loadInspectionRequests();
                loadOnlineUsers();
            } else {
                renderRestrictedDashboard(farmerState);
            }
        } catch (error) {
            console.error('Failed to load my supervisor status:', error);
            if (cardLoading) cardLoading.style.display = 'none';
            if (cardBody) {
                cardBody.style.display = 'block';
                cardBody.innerHTML = `
                    <div class="my-supervisor-error">
                        <div style="display:flex;align-items:center;gap:12px;">
                            <span style="font-size:22px;">⚠️</span>
                            <div>
                                <div style="font-weight:700;color:#991B1B;font-size:15px;">Unable to load supervisor status</div>
                                <div style="font-size:13px;color:#7F1D1D;margin-top:2px;">${escapeHtml(error.message || 'Please check your connection and try again.')}</div>
                            </div>
                        </div>
                        <div style="display:flex;gap:10px;align-items:center;">
                            <button class="action-btn" onclick="loadMySupervisor()" style="padding:8px 16px;font-size:13px;background:#fff;border:1px solid #CBD5E1;border-radius:8px;cursor:pointer;font-weight:600;">↺ Retry</button>
                            <a class="my-supervisor-action" href="../find-supervisors/index.html" style="padding:8px 16px;font-size:13px;">Find a Supervisor &rarr;</a>
                        </div>
                    </div>`;
            }
            if (container) {
                container.innerHTML = `
                    <div class="my-supervisor-error" style="margin-top:12px;">
                        <span style="font-size:14px;color:#7F1D1D;">Unable to load supervision requests.</span>
                        <button class="action-btn" onclick="loadMySupervisor()" style="padding:6px 12px;font-size:12px;background:#fff;border:1px solid #CBD5E1;border-radius:6px;cursor:pointer;">↺ Retry</button>
                    </div>`;
            }
            // In error state, keep dashboard safe in restricted state (no fullAccess)
            fullAccess = false;
        } finally {
            mySupervisorLoading = false;
        }
    }
    window.loadMySupervisor = loadMySupervisor;

    /**
     * Render the dashboard in a restricted state (no fullAccess).
     * Shows placeholder / locked state for all data sections so the
     * loading spinners never get stuck and the user always sees a clear UI.
     * @param {string} state - The current farmerState value
     */
    function renderRestrictedDashboard(state) {
        // Locked stats — show dashes
        const statTasks = document.getElementById('stat-active-tasks');
        const statWorkers = document.getElementById('stat-active-workers');
        const statAlerts = document.getElementById('stat-high-alerts');
        if (statTasks) statTasks.textContent = '-';
        if (statWorkers) statWorkers.textContent = '-';
        if (statAlerts) statAlerts.textContent = '-';

        // Determine a friendly locked message based on state
        let lockedMsg = 'Complete supervisor onboarding to access this feature.';
        if (state === 'no_supervisor') {
            lockedMsg = 'Choose a supervisor to unlock farm features.';
        } else if (state === 'request_pending') {
            lockedMsg = 'Waiting for your supervisor to accept your request.';
        } else if (state === 'payment_pending') {
            lockedMsg = 'Complete payment to unlock all farm features.';
        }

        const lockedHTML = `<div class="no-data" style="display:flex;align-items:center;gap:8px;color:#92400E;">🔒 ${lockedMsg}</div>`;

        const remindersList = document.getElementById('reminders-list');
        const warningsList = document.getElementById('warnings-list');
        const cropsList = document.getElementById('crops-list');
        const cropsGrid = document.getElementById('crops-grid');
        const suggestionsList = document.getElementById('suggestions-list');
        const workersList = document.getElementById('workers-online-list');

        if (remindersList) remindersList.innerHTML = lockedHTML;
        if (warningsList) warningsList.innerHTML = lockedHTML;
        if (cropsList) cropsList.innerHTML = lockedHTML;
        if (cropsGrid) cropsGrid.innerHTML = lockedHTML;
        if (suggestionsList) suggestionsList.innerHTML = lockedHTML;
        if (workersList) workersList.innerHTML = lockedHTML;
    }

    // Periodically re-check supervisor status so the farmer sees updates
    // (e.g. when a supervisor accepts their request) without needing to log out.
    let supervisorPollInterval = null;
    function startSupervisorPolling() {
        if (supervisorPollInterval) return; // already running
        supervisorPollInterval = setInterval(async () => {
            // Only poll while NOT yet unlocked — once fullAccess is true,
            // normal dashboard data polling handles refreshes.
            if (!fullAccess) {
                mySupervisorLoading = false; // allow re-entry
                await loadMySupervisor();
            } else {
                // Stop polling once unlocked
                clearInterval(supervisorPollInterval);
                supervisorPollInterval = null;
            }
        }, 15000); // every 15 seconds
    }
    startSupervisorPolling();

    function renderMySupervisorCard(status) {
        const cardBody = document.getElementById('mySupervisorBody');
        if (!cardBody) return;

        // State 1: Profile completed, no supervisor requested / assigned
        if (status.state === 'no_supervisor' || (!status.hasRequest && !status.assigned)) {
            cardBody.innerHTML = `
                <div class="my-supervisor-row">
                    <div class="my-supervisor-avatar neutral">?</div>
                    <div class="my-supervisor-info">
                        <div class="my-supervisor-title">No supervisor selected yet</div>
                        <div class="my-supervisor-sub">Choose a verified supervisor and plan to activate FarmOps features.</div>
                    </div>
                    <a class="my-supervisor-action" href="../find-supervisors/index.html">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="11" cy="11" r="8"></circle>
                            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                        </svg>
                        Find a Supervisor &rarr;
                    </a>
                </div>`;
            return;
        }

        // State 3: Supervisor accepted, payment pending
        if (status.state === 'payment_pending' || (status.assigned && status.paymentStatus !== 'paid')) {
            const sup = status.assigned;
            const supName = sup.supervisorName || (status.assignedSupervisor && status.assignedSupervisor.name) || 'Supervisor';
            const initial = escapeHtml((supName || 'S').charAt(0).toUpperCase());
            cardBody.innerHTML = `
                <div class="my-supervisor-row">
                    <div class="my-supervisor-avatar amber">${initial}</div>
                    <div class="my-supervisor-info">
                        <div class="my-supervisor-title">Supervisor: ${escapeHtml(supName)} <span class="badge badge-pending">Payment Required</span></div>
                        <div class="my-supervisor-sub">Plan: ${escapeHtml(sup.planTitle || 'Supervision Plan')} — approved. Complete payment to unlock features.</div>
                    </div>
                    <a class="my-supervisor-action" href="../farmer-payment/index.html" style="background:#00A955; color:#fff; font-weight:600;">💳 Complete Payment</a>
                </div>`;
            return;
        }

        // State 4: Unlocked / Active
        if (status.state === 'unlocked' || (status.assigned && status.paymentStatus === 'paid')) {
            const sup = status.assigned;
            const supName = sup.supervisorName || (status.assignedSupervisor && status.assignedSupervisor.name) || 'Supervisor';
            const initial = escapeHtml((supName || 'S').charAt(0).toUpperCase());
            cardBody.innerHTML = `
                <div class="my-supervisor-row">
                    <div class="my-supervisor-avatar">${initial}</div>
                    <div class="my-supervisor-info">
                        <div class="my-supervisor-title">Supervisor: ${escapeHtml(supName)} <span class="badge badge-active">Active</span></div>
                        <div class="my-supervisor-sub">Plan: ${escapeHtml(sup.planTitle || 'Supervision Plan')}</div>
                    </div>
                    <button class="my-supervisor-action" onclick="openChatWithSupervisor(${sup.supervisorId}, '${escapeHtml(supName)}')">💬 Chat</button>
                </div>`;
            return;
        }

        // State 2: Request pending
        cardBody.innerHTML = `
            <div class="my-supervisor-row">
                <div class="my-supervisor-avatar amber">⏳</div>
                <div class="my-supervisor-info">
                    <div class="my-supervisor-title">Supervisor Request Pending <span class="badge badge-pending">Pending Approval</span></div>
                    <div class="my-supervisor-sub">Your supervisor request is under review. You'll be notified once approved.</div>
                </div>
                <a class="my-supervisor-action-secondary" href="../find-supervisors/index.html">View Other Supervisors</a>
            </div>`;
    }

    function renderSupervisionList(requests) {
        const container = document.getElementById('mySupervisionContainer');
        if (!container) return;
        if (!requests || requests.length === 0) {
            container.innerHTML = '';
            return;
        }
        let html = '<div style="display: flex; flex-direction: column; gap: 14px; margin-top: 8px;">';
        requests.forEach(item => {
            const initial = escapeHtml((item.supervisorName || 'S').charAt(0).toUpperCase());
            if (item.status === 'accepted') {
                const isPaid = (currentSupervisorStatus && currentSupervisorStatus.paymentStatus === 'paid');
                if (isPaid) {
                    html += `
                        <div class="active-supervision-box" style="background: linear-gradient(135deg, #F0FDF4 0%, #DCFCE7 100%); border: 1px solid #BBF7D0; border-radius: 14px; padding: 18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px;">
                            <div style="display:flex; gap:14px; align-items:flex-start;">
                                <div style="width:44px;height:44px;border-radius:50%;background:#00A955;color:#fff;font-weight:700;font-size:18px;display:flex;align-items:center;justify-content:center;">${initial}</div>
                                <div>
                                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                                        <span style="font-weight:700;font-size:16px;color:#0F172A;">Supervisor: ${escapeHtml(item.supervisorName)}</span>
                                        <span class="badge" style="background:#10B981;color:#fff;font-size:11px;font-weight:600;padding:2px 8px;border-radius:12px;">Active Agreement</span>
                                    </div>
                                    <div style="font-size:14px;font-weight:700;color:#059669;">Plan: ${escapeHtml(item.planTitle || 'Supervision Plan')} — ₹${item.price || 0} / ${escapeHtml(item.duration || '3 Months')}</div>
                                </div>
                            </div>
                            <div style="display:flex;gap:8px;">
                                <button class="action-btn" onclick="openChatWithSupervisor(${item.supervisorId}, '${escapeHtml(item.supervisorName)}')" style="padding:8px 14px;font-size:13px;background:#fff;border:1px solid #CBD5E1;border-radius:8px;cursor:pointer;">&#128172; Chat with Supervisor</button>
                                <button class="action-btn" onclick="cancelMySupervision(${item.id})" style="padding:8px 14px;font-size:13px;background:#FEF2F2;color:#DC2626;border:1px solid #FCA5A5;border-radius:8px;cursor:pointer;">Cancel</button>
                            </div>
                        </div>`;
                } else {
                    html += `
                        <div class="active-supervision-box" style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 14px; padding: 18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px;">
                            <div style="display:flex; gap:14px; align-items:flex-start;">
                                <div style="width:44px;height:44px;border-radius:50%;background:#F59E0B;color:#fff;font-weight:700;font-size:18px;display:flex;align-items:center;justify-content:center;">${initial}</div>
                                <div>
                                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                                        <span style="font-weight:700;font-size:16px;color:#0F172A;">Supervisor: ${escapeHtml(item.supervisorName)}</span>
                                        <span class="badge" style="background:#F59E0B;color:#fff;font-size:11px;font-weight:600;padding:2px 8px;border-radius:12px;">Payment Required</span>
                                    </div>
                                    <div style="font-size:14px;font-weight:700;color:#B45309;">Plan: ${escapeHtml(item.planTitle || 'Supervision Plan')} — ₹${item.price || 0} / ${escapeHtml(item.duration || '3 Months')}</div>
                                    <div style="font-size:12.5px;color:#78350F;margin-top:2px;">Request accepted by supervisor. Complete dummy payment to unlock features.</div>
                                </div>
                            </div>
                            <div style="display:flex;gap:8px;">
                                <button class="action-btn" onclick="window.location.href='../farmer-payment/index.html'" style="padding:8px 16px;font-size:13px;background:#00A955;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:600;">&#128179; Complete Payment</button>
                                <button class="action-btn" onclick="cancelMySupervision(${item.id})" style="padding:8px 14px;font-size:13px;background:#FEF2F2;color:#DC2626;border:1px solid #FCA5A5;border-radius:8px;cursor:pointer;">Cancel</button>
                            </div>
                        </div>`;
                }
            } else if (item.status === 'pending') {
                html += `
                    <div class="pending-supervision-box" style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:14px;padding:18px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
                        <div style="display:flex;gap:14px;align-items:flex-start;">
                            <div style="width:44px;height:44px;border-radius:50%;background:#F59E0B;color:#fff;font-weight:700;font-size:18px;display:flex;align-items:center;justify-content:center;">${initial}</div>
                            <div>
                                <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                                    <span style="font-weight:700;font-size:15.5px;color:#78350F;">Supervisor: ${escapeHtml(item.supervisorName)}</span>
                                    <span class="badge" style="background:#F59E0B;color:#fff;font-size:11px;font-weight:600;padding:2px 8px;border-radius:12px;">&#9203; Allocation Request Pending</span>
                                </div>
                                <div style="font-size:14px;font-weight:700;color:#B45309;">Plan: ${escapeHtml(item.planTitle || 'Supervision Plan')} — ₹${item.price || 0}</div>
                            </div>
                        </div>
                        <button onclick="cancelMySupervision(${item.id})" style="padding:8px 14px;font-size:13px;background:#fff;color:#92400E;border:1px solid #FCD34D;border-radius:8px;cursor:pointer;font-weight:600;">Cancel Request</button>
                    </div>`;
            } else if (item.status === 'rejected') {
                html += `
                    <div style="background:#FEF2F2;border:1px solid #FCA5A5;border-radius:12px;padding:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
                        <div>
                            <div style="font-size:13.5px;font-weight:700;color:#991B1B;">&#10060; Request Declined by ${escapeHtml(item.supervisorName)}</div>
                            <div style="font-size:12.5px;color:#7F1D1D;margin-top:2px;">Plan: ${escapeHtml(item.planTitle || 'Plan')} ${item.rejectionReason ? `• Reason: "${escapeHtml(item.rejectionReason)}"` : ''}</div>
                        </div>
                        <span class="badge" style="background:#EF4444;color:#fff;font-size:11px;padding:2px 8px;border-radius:10px;">Rejected</span>
                    </div>`;
            }
        });
        html += '</div>';
        container.innerHTML = html;
    }

    function renderOnboardingStatus(onboarding) {
        const card = document.getElementById('onboardingProgress');
        const stepsEl = document.getElementById('onboardingSteps');
        const badge = document.getElementById('onboardingStatusBadge');
        const paymentCta = document.getElementById('onboardingPaymentCta');
        if (!card || !stepsEl) return;

        card.style.display = 'block';

        if (badge) {
            if (onboarding.locked) {
                badge.textContent = 'Access Locked';
                badge.style.background = '#FEF2F2';
                badge.style.color = '#B91C1C';
                badge.style.borderColor = '#FCA5A5';
            } else {
                badge.textContent = 'Full Access';
                badge.style.background = '#DCFCE7';
                badge.style.color = '#166534';
                badge.style.borderColor = '#86EFAC';
            }
        }

        const steps = onboarding.steps || [
            { key: 'profile', label: 'Complete Your Profile', completed: !!onboarding.profileCompleted },
            { key: 'chooseSupervisor', label: 'Choose a Supervisor & Plan', completed: !!onboarding.hasRequestedSupervisor },
            { key: 'supervisorApproval', label: 'Supervisor Approves Your Request', completed: !!onboarding.assigned },
            { key: 'payment', label: 'Complete Payment', completed: onboarding.paymentStatus === 'paid' },
            { key: 'farmAccess', label: 'Full Farm Access Unlocked', completed: !onboarding.locked },
        ];

        stepsEl.innerHTML = steps.map(step => `
            <div class="onboarding-step ${step.completed ? 'done' : ''}">
                <span class="onboarding-step-icon">${step.completed ? '✓' : '○'}</span>
                <span class="onboarding-step-label">${escapeHtml(step.label)}</span>
            </div>
        `).join('');

        if (paymentCta) {
            const needsPayment = onboarding.assigned && onboarding.paymentStatus !== 'paid';
            paymentCta.style.display = needsPayment ? 'block' : 'none';
        }
    }

    window.openChatWithSupervisor = function(supId, supName) {
        if (!fullAccess) {
            handleRestrictedFeatureClick('Chat with Supervisor');
            return;
        }
        localStorage.setItem('chatWithUserId', supId.toString());
        localStorage.setItem('chatWithUserName', supName);
        window.location.href = '../chat-with-supervisor/index.html';
    };

    window.cancelMySupervision = async function(supervisionId) {
        if (confirm('Are you sure you want to cancel this supervisor allocation request / agreement?')) {
            try {
                await api.cancelSupervision(supervisionId);
                showToast('Supervision cancelled.');
                await loadMySupervisor();
            } catch (err) {
                console.error('Failed to cancel supervision:', err);
                showToast('Failed to cancel supervision', 'error');
            }
        }
    };

    function attachSupervisionDiscoveryHandlers() {
        const findHeaderBtn = document.getElementById('findSupervisorHeaderBtn');
        const discoverBtn = document.getElementById('discoverSupervisorsBtn');

        const openDiscoverPage = () => {
            window.location.href = '../find-supervisors/index.html';
        };

        findHeaderBtn?.addEventListener('click', openDiscoverPage);
        discoverBtn?.addEventListener('click', openDiscoverPage);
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

    // Real-time WebSocket Listeners
    api.on('supervisions:change', () => loadMySupervisor());
    api.on('payments:change', () => loadMySupervisor());
    api.on('tasks:change', () => { if (fullAccess) loadDashboardData(); });
    api.on('users:change', () => { if (fullAccess) loadDashboardData(); });
    api.on('issues:change', () => { if (fullAccess) loadDashboardData(); });
    api.on('suggestions:change', () => { if (fullAccess) loadSuggestions(); });
    api.on('inspectionRequests:change', () => { if (fullAccess) loadInspectionRequests(); });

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
    
    const farmerId = parseInt(localStorage.getItem('userId'), 10);
    if (farmerId) {
        api.registerSocket(api.getRole(), farmerId);
    }

    setInterval(() => {
        if (fullAccess) loadDashboardData();
    }, 30000);
});