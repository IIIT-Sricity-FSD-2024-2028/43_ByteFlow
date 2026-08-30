/**
 * Supervisor Dashboard - Dynamic Farm Overview
 * Loads real data from backend API
 */

let overviewData = null;
let tasksData = [];
let inspectionRequestsData = [];
let supervisorId = null;
let isLoading = false;
let cropTimelineRequests = [];
let cachedPlans = [];
let cachedSupervisions = [];

document.addEventListener('DOMContentLoaded', async function() {
    const viewAllBtn = document.querySelector('.view-all-btn');
    const inspectBtns = document.querySelectorAll('.inspect-btn');
    const addBtn = document.querySelector('.add-btn');

    supervisorId = parseInt(localStorage.getItem('userId'));
    
    await loadOverview();
    await loadTasks();
    await loadInspectionRequests();
    await loadCropTimelineRequests();
    await loadPlans();
    await loadSupervisions();
    attachEventHandlers();
    attachSupervisionHandlers();

    async function loadOverview() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            overviewData = await api.getFarmersOverview(supervisorId);
            renderOverview();
        } catch (error) {
            console.error('Failed to load overview:', error);
            renderHardcodedFallback();
        } finally {
            isLoading = false;
        }
    }

    async function loadInspectionRequests() {
        try {
            const requests = await api.getInspectionRequests();
            inspectionRequestsData = requests || [];
            renderFarmsWithRequests(); // Render requests in the farms list
            renderTodoList(); // Unified render for the to-do list
            renderRequestStats();
        } catch (error) {
            console.error('Failed to load inspection requests:', error);
        }
    }

    async function loadCropTimelineRequests() {
        try {
            const crops = await api.getCrops();
            cropTimelineRequests = (crops || []).filter(c => c.timelineStatus !== 'confirmed');
            renderCropTimelineRequests();
        } catch (error) {
            console.error('Failed to load crop timeline requests:', error);
            cropTimelineRequests = [];
        }
    }

    function renderCropTimelineRequests() {
        const requestsList = document.getElementById('cropTimelineRequestsList');
        if (!requestsList) return;

        if (cropTimelineRequests.length === 0) {
            requestsList.innerHTML = '<div class="no-data">No pending crop timeline requests.</div>';
            return;
        }

        requestsList.innerHTML = cropTimelineRequests.map(crop => {
            const requested = crop.timelineStatus === 'requested';
            const badgeClass = requested ? 'badge-requested' : 'badge-pending';
            const badgeText = requested ? 'Requested' : 'Pending';
            const farmerName = crop.farmerName || 'Farmer';
            return `
                <div class="timeline-request-item ${requested ? 'timeline-request-highlight' : ''}">
                    <div class="todo-content">
                        <h4>${escapeHtml(crop.name || crop.cropName || 'Crop')} plan</h4>
                        <span class="todo-time">${farmerName} • ${crop.sowingDate || crop.plantingDate || 'No sowing date'}</span>
                    </div>
                    <span class="todo-tag ${badgeClass}">Timeline ${badgeText}</span>
                    <button class="todo-action-btn timeline-action-btn" onclick="window.location.href='../supervisor-crop-timelines/index.html'">
                        Assign Timeline
                    </button>
                </div>`;
        }).join('');
    }

    function renderRequestStats() {
        const pendingCount = inspectionRequestsData.filter(r => r.status === 'pending').length;
        const pendingInspectionsEl = document.getElementById('stat-pending-inspections');
        const pendingSidebarEl = document.getElementById('stat-pending-sidebar');
        
        const currentPending = parseInt(pendingInspectionsEl?.textContent || '0');
        if (pendingInspectionsEl) {
            pendingInspectionsEl.textContent = currentPending + pendingCount;
        }
        if (pendingSidebarEl) {
            pendingSidebarEl.textContent = currentPending + pendingCount;
        }
    }

    function renderFarmsWithRequests() {
        const farmsList = document.getElementById('farms-list');
        const pendingRequests = inspectionRequestsData.filter(r => r.status === 'pending');
        
        if (farmsList && pendingRequests.length) {
            pendingRequests.forEach(request => {
                const existingFarmItem = farmsList.querySelector(`[data-request-id="${request.id}"]`);
                if (existingFarmItem) return;

                const isInspection = request.requestType === 'inspection';
                const requestItem = document.createElement('div');
                requestItem.className = 'farm-item urgent request-item';
                requestItem.dataset.requestId = request.id;
                requestItem.innerHTML = `
                    <div class="farm-icon">
                        <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
                            <rect width="48" height="48" rx="10" fill="#FEF3C7"/>
                            <path d="M24 14L14 22l10 8 10-8-10-8zM14 30l10 8 10-8M14 26l10 8 10-8" stroke="#D97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </div>
                    <div class="farm-details">
                        <div class="farm-info-row">
                            <span class="farm-name">${escapeHtml(request.farmName || request.farmerName)}'s Farm</span>
                            <span class="status-badge pending">Request Pending</span>
                        </div>
                        <span class="farm-owner">Farmer: ${escapeHtml(request.farmerName || 'Farmer')}</span>
                        <div class="farm-meta">
                            <span class="meta-item">${isInspection ? 'Inspection Request' : 'Overview Request'}</span>
                            <span class="meta-item urgent-date">${escapeHtml(request.preferredDate || 'No preferred date')}</span>
                        </div>
                        ${request.message ? `<p class="request-message">"${escapeHtml(request.message)}"</p>` : ''}
                    </div>
                    <div class="request-actions" style="display: flex; gap: 8px; align-items: center;">
                        <button class="inspect-btn accept-btn" onclick="handleRequestResponse(${request.id}, 'accepted')">Accept</button>
                        <button class="inspect-btn urgent reject-btn" onclick="handleRequestResponse(${request.id}, 'rejected')">Reject</button>
                    </div>
                `;
                farmsList.insertBefore(requestItem, farmsList.firstChild);
            });
        }
    }

    window.openInspectModal = async function(taskId) {
        const modal = document.getElementById('inspectTaskModal');
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
            await populateFarmerDropdown();
        }
    };

    async function populateFarmerDropdown() {
        const dropdown = document.getElementById('suggestionFarmer');
        if (!dropdown) return;

        // Only populate if it's empty or only has the default option
        if (dropdown.options.length > 1) return;

        try {
            const farmers = await api.getFarmersBySupervisor(supervisorId);
            if (farmers && farmers.length > 0) {
                farmers.forEach(farmer => {
                    const option = document.createElement('option');
                    option.value = farmer.id;
                    option.textContent = `${farmer.name} (${farmer.email})`;
                    dropdown.appendChild(option);
                });
            } else {
                // Fallback to overview data if specific API fails or returns empty
                if (overviewData && overviewData.farmers) {
                    overviewData.farmers.forEach(farm => {
                        const option = document.createElement('option');
                        option.value = farm.id;
                        option.textContent = farm.ownerName ? `${farm.ownerName} - ${farm.name}` : farm.name;
                        dropdown.appendChild(option);
                    });
                }
            }
        } catch (error) {
            console.error('Failed to populate farmer dropdown:', error);
            // Fallback
            if (overviewData && overviewData.farmers) {
                overviewData.farmers.forEach(farm => {
                    const option = document.createElement('option');
                    option.value = farm.id;
                    option.textContent = farm.ownerName ? `${farm.ownerName} - ${farm.name}` : farm.name;
                    dropdown.appendChild(option);
                });
            }
        }
    }

    function renderTodoList() {
        const todoList = document.getElementById('todo-list');
        if (!todoList) return;

        const pendingInspectionRequests = inspectionRequestsData.filter(r => r.status === 'pending');
        const pendingSupervisionRequests = cachedSupervisions.filter(s => s.status === 'pending');
        
        if (pendingInspectionRequests.length === 0 && pendingSupervisionRequests.length === 0 && tasksData.length === 0) {
            todoList.innerHTML = '<div class="no-data">No pending tasks or requests</div>';
            return;
        }

        todoList.innerHTML = '';

        // Render Supervision Requests first (High Priority - Farmer Allocation)
        pendingSupervisionRequests.forEach(request => {
            const snap = request.planSnapshot || {};
            const todoItem = document.createElement('div');
            todoItem.className = 'todo-item supervision-request-todo-item';
            todoItem.dataset.requestId = request.id;
            todoItem.dataset.requestType = 'supervision';
            todoItem.innerHTML = `
                <div class="todo-content">
                    <h4>👨‍🌾 Supervision Request - ${escapeHtml(request.farmerName)}</h4>
                    <span class="todo-time">Plan: ${escapeHtml(snap.title || 'Supervision Plan')} • ${escapeHtml(request.requestedStartDate || 'ASAP')}</span>
                </div>
                <span class="todo-tag badge-purple">Supervision</span>
                <div class="request-actions" style="display:flex; gap:4px; align-items:center;">
                    <button class="todo-action-btn accept-btn" onclick="handleSupervisionResponse(${request.id}, 'accepted')" style="padding:4px 10px; border-radius:4px; border:none; background:#10B981; color:white; cursor:pointer; font-weight:600;">Accept</button>
                    <button class="todo-action-btn reject-btn" onclick="handleSupervisionResponse(${request.id}, 'rejected')" style="padding:4px 10px; border-radius:4px; border:none; background:#EF4444; color:white; cursor:pointer; font-weight:600;">Decline</button>
                </div>
            `;
            todoList.appendChild(todoItem);
        });

        // Render Inspection Requests (Urgent)
        pendingInspectionRequests.forEach(request => {
            const todoItem = document.createElement('div');
            todoItem.className = 'todo-item request-todo-item';
            todoItem.dataset.requestId = request.id;
            todoItem.dataset.requestType = 'inspection';
            const requestType = request.requestType === 'inspection' ? 'Inspection' : 'Overview';
            todoItem.innerHTML = `
                <div class="todo-content">
                    <h4>${escapeHtml(requestType)} Request - ${escapeHtml(request.farmName || request.farmerName)}'s Farm</h4>
                    <span class="todo-time">Preferred: ${escapeHtml(request.preferredDate || 'No date')}</span>
                </div>
                <span class="todo-tag">${escapeHtml(requestType)} Request</span>
                <div class="request-actions" style="display:flex; gap:4px; align-items:center;">
                    <button class="todo-action-btn accept-btn" onclick="handleRequestResponse(${request.id}, 'accepted')" style="padding:4px 10px; border-radius:4px; border:none; background:#10B981; color:white; cursor:pointer; font-weight:600;">Accept</button>
                    <button class="todo-action-btn reject-btn" onclick="handleRequestResponse(${request.id}, 'rejected')" style="padding:4px 10px; border-radius:4px; border:none; background:#EF4444; color:white; cursor:pointer; font-weight:600;">Reject</button>
                </div>
            `;
            todoList.appendChild(todoItem);
        });

        // Render Tasks
        tasksData.forEach(task => {
            const todoItem = document.createElement('div');
            todoItem.className = `todo-item ${task.description?.toLowerCase() || 'followup'}`;
            todoItem.dataset.taskId = task.id;
            todoItem.innerHTML = `
                <div class="todo-content">
                    <h4>${escapeHtml(task.title || 'Task')}</h4>
                    <span class="todo-time">${escapeHtml(formatTaskTime(task))}</span>
                </div>
                <span class="todo-tag">${escapeHtml(task.description || 'Task')}</span>
                <div class="todo-actions" style="display: flex; gap: 8px;">
                    <button class="inspect-btn-todo" title="Inspect & Suggest" onclick="openInspectModal(${task.id})">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                            <circle cx="12" cy="12" r="3"/>
                        </svg>
                    </button>
                    <button class="complete-btn" title="Mark as Complete" onclick="completeTask(${task.id})">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="20 6 9 17 4 12"/>
                        </svg>
                    </button>
                </div>
            `;
            todoList.appendChild(todoItem);
        });
    }

    window.handleRequestResponse = async function(requestId, status) {
        // Immediate UI feedback on all instances of this request
        const requestItems = document.querySelectorAll(`[data-request-id="${requestId}"]`);
        requestItems.forEach(item => {
            const actions = item.querySelector('.request-actions');
            const badge = item.querySelector('.status-badge') || item.querySelector('.badge');
            if (status === 'accepted') {
                if (badge) {
                    badge.className = 'status-badge approved';
                    badge.textContent = 'Approved';
                }
                if (actions) {
                    actions.innerHTML = `<span class="badge badge-green" style="padding:4px 10px; font-size:12px; font-weight:600;">✓ Verification Approved</span>`;
                }
            } else {
                if (badge) {
                    badge.className = 'status-badge rejected';
                    badge.textContent = 'Declined';
                }
                if (actions) {
                    actions.innerHTML = `<span class="badge badge-red" style="padding:4px 10px; font-size:12px; font-weight:600;">Declined</span>`;
                }
            }
        });

        try {
            await api.respondToInspectionRequest(requestId, { status, responseNote: `Request ${status}` });
            showToast(status === 'accepted' ? 'Request approved successfully!' : 'Request declined.', 'success');
            await loadInspectionRequests();
            await loadOverview();
        } catch (error) {
            console.error('Failed to respond to request:', error);
            showToast('Failed to respond to request: ' + (error.message || 'Unknown error'), 'error');
            await loadInspectionRequests();
            await loadOverview();
        }
    };

    window.handleSupervisionResponse = async function(requestId, status) {
        const requestItems = document.querySelectorAll(`[data-request-id="${requestId}"]`);
        requestItems.forEach(item => {
            const actions = item.querySelector('.request-actions');
            const badge = item.querySelector('.badge');
            if (status === 'accepted') {
                if (badge) {
                    badge.className = 'badge badge-green';
                    badge.textContent = 'Accepted';
                }
                if (actions) {
                    actions.innerHTML = `<span class="badge badge-green" style="padding:4px 10px; font-size:12px; font-weight:600;">✓ Accepted</span>`;
                }
            } else {
                if (badge) {
                    badge.className = 'badge badge-red';
                    badge.textContent = 'Declined';
                }
                if (actions) {
                    actions.innerHTML = `<span class="badge badge-red" style="padding:4px 10px; font-size:12px; font-weight:600;">Declined</span>`;
                }
            }
        });

        try {
            await api.respondSupervisionRequest(requestId, { status });
            showToast(status === 'accepted' ? 'Supervision request accepted!' : 'Supervision request declined.', 'success');
            await loadSupervisions();
            await loadPlans();
            await loadOverview();
        } catch (error) {
            console.error('Failed to respond to supervision request:', error);
            showToast('Failed to respond: ' + (error.message || 'Unknown error'), 'error');
            await loadSupervisions();
            await loadOverview();
        }
    };

    async function loadTasks() {
        try {
            const allTasks = await api.getTasks();
            tasksData = allTasks.filter(task => 
                task.createdBy === supervisorId && 
                task.status !== 'completed'
            );
            renderTodoList();
        } catch (error) {
            console.error('Failed to load tasks:', error);
            const todoList = document.getElementById('todo-list');
            if (todoList) {
                todoList.innerHTML = '<div class="no-data">Failed to load tasks</div>';
            }
        }
    }

    function formatTaskTime(task) {
        if (!task.deadline) return 'No due date';
        const date = new Date(task.deadline).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
        return task.deadlineTime ? `${date}, ${task.deadlineTime}` : date;
    }

    window.completeTask = async function(taskId) {
        try {
            await api.updateTaskStatus(taskId, 'completed');
            showToast('Task marked as complete');
            await loadTasks();
            await loadRecentActivity();
        } catch (error) {
            console.error('Failed to complete task:', error);
            showToast('Failed to update task', 'error');
        }
    };

    function renderOverview() {
        if (!overviewData) return;

        const farmsList = document.getElementById('farms-list');
        const totalFarms = document.getElementById('stat-total-farms');
        const activeFarms = document.getElementById('stat-active-farms');
        const pendingInspections = document.getElementById('stat-pending-inspections');
        
        const completedMonth = document.getElementById('stat-completed-month');
        const pendingSidebar = document.getElementById('stat-pending-sidebar');
        const scheduledSidebar = document.getElementById('stat-scheduled-sidebar');

        if (totalFarms) totalFarms.textContent = overviewData.totalFarmers || 0;
        if (activeFarms) activeFarms.textContent = overviewData.activeCrops || 0;
        if (pendingInspections) pendingInspections.textContent = overviewData.pendingInspections || 0;
        
        if (completedMonth) completedMonth.textContent = overviewData.completedThisMonth || 0;
        if (pendingSidebar) pendingSidebar.textContent = overviewData.pendingInspections || 0;
        if (scheduledSidebar) scheduledSidebar.textContent = overviewData.scheduledInspections || 0;

        updateProgressBars();

if (farmsList && overviewData.farmers) {
            const farmsToShow = overviewData.farmers.filter(farm => {
                const needsInspection = farm.status === 'needs-inspection' || !farm.lastInspection;
                return needsInspection;
            });
            
            if (farmsToShow.length === 0) {
                farmsList.innerHTML = '<div class="no-data">No farms need inspection currently.</div>';
                return;
            }
            
            farmsList.innerHTML = farmsToShow.map(farm => {
                const needsInspection = farm.status === 'needs-inspection' || !farm.lastInspection;
                const statusClass = needsInspection ? 'needs-inspection' : 'active';
                const statusText = needsInspection ? 'Needs Inspection' : 'Active';
                return `
                <div class="farm-item ${needsInspection ? 'urgent' : ''}" data-farm-id="${farm.id}">
                    <div class="farm-icon">
                        <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
                            <rect width="48" height="48" rx="10" fill="${needsInspection ? '#FFEDD5' : '#EDE9FE'}"/>
                            <path d="M24 12L12 20l12 8 12-8-12-8zM12 28l12 8 12-8M12 24l12 8 12-8" stroke="${needsInspection ? '#EA580C' : '#7C3AED'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </div>
                    <div class="farm-details">
                        <div class="farm-info-row">
                            <span class="farm-name">${escapeHtml(farm.name || 'Unknown Farm')}</span>
                            <span class="status-badge ${statusClass}">${statusText}</span>
                        </div>
                        <span class="farm-owner">Farmer: ${escapeHtml(farm.ownerName || 'Unknown')}</span>
                        <div class="farm-meta">
                            <span class="meta-item">${farm.fieldSize || 0} Acres</span>
                            <span class="meta-item ${needsInspection ? 'urgent-date' : ''}">Last Insp: ${escapeHtml(farm.lastInspection || 'N/A')}</span>
                        </div>
                    </div>
                    <div class="farm-actions" style="display:flex; gap:8px; margin-top:12px;">
                        <button class="inspect-btn ${needsInspection ? 'urgent' : ''}" data-farm-id="${farm.id}" style="flex:1;">${needsInspection ? 'Schedule Inspection' : 'Inspect'}</button>
                        <button class="chat-btn" data-farmer-id="${farm.id}" data-farmer-name="${escapeHtml(farm.ownerName || '')}" style="flex:1; padding:8px 16px; border:none; border-radius:8px; background:#F1F5F9; color:#475569; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                            </svg>
                            Chat
                        </button>
                    </div>
                </div>
            `}).join('');

            document.querySelectorAll('.inspect-btn').forEach(btn => {
                btn.addEventListener('click', function() {
                    const farmId = this.dataset.farmId;
                    window.location.href = `../inspect-supervisor/index.html?farm=${farmId}`;
                });
            });

            document.querySelectorAll('.chat-btn').forEach(btn => {
                btn.addEventListener('click', function() {
                    const farmerId = this.dataset.farmerId;
                    const farmerName = this.dataset.farmerName || 'Farmer';
                    localStorage.setItem('chatWithUserId', farmerId);
                    localStorage.setItem('chatWithUserName', farmerName);
                    window.location.href = '../chat-with-farmer/index.html';
                });
            });
        }
    }

    function renderHardcodedFallback() {
        console.warn('Using empty state - API failed');
        const farmsList = document.getElementById('farms-list');
        if (farmsList) {
            farmsList.innerHTML = '<div class="no-data">Unable to load farms. Please try again later.</div>';
        }
    }

    function attachEventHandlers() {
        if (viewAllBtn) {
            viewAllBtn.addEventListener('click', function() {
                const farmsList = document.querySelector('.farms-list');
                const isExpanded = farmsList.classList.toggle('expanded');
                viewAllBtn.classList.toggle('expanded', isExpanded);
                viewAllBtn.textContent = isExpanded ? 'Show Less' : 'View All';
            });
        }

        inspectBtns.forEach(btn => {
            btn.addEventListener('click', function() {
                const farmItem = this.closest('.farm-item');
                if (farmItem) {
                    const farmId = farmItem.dataset.farmId;
                    window.location.href = `../inspect-supervisor/index.html?farm=${farmId}`;
                }
            });
        });

        if (addBtn) {
            addBtn.addEventListener('click', function() {
                const modal = document.getElementById('addTaskModal');
                if (modal) {
                    modal.classList.add('active');
                }
            });
        }

        const closeModal = document.getElementById('closeModal');
        const addTaskModal = document.getElementById('addTaskModal');
        const addTaskForm = document.getElementById('addTaskForm');

        const closeInspectModal = document.getElementById('closeInspectModal');
        const inspectTaskModal = document.getElementById('inspectTaskModal');
        const inspectForm = document.getElementById('inspectForm');

        if (closeModal) {
            closeModal.addEventListener('click', function() {
                addTaskModal?.classList.remove('active');
                document.body.style.overflow = '';
            });
        }

        if (closeInspectModal) {
            closeInspectModal.addEventListener('click', function() {
                inspectTaskModal?.classList.remove('active');
                document.body.style.overflow = '';
            });
        }

        if (addTaskForm) {
            addTaskForm.addEventListener('submit', async function(e) {
                e.preventDefault();
                const taskData = {
                    title: document.getElementById('taskTitle')?.value,
                    description: document.getElementById('taskType')?.value,
                    priority: document.getElementById('taskPriority')?.value,
                    deadline: document.getElementById('taskDate')?.value,
                    deadlineTime: document.getElementById('taskTime')?.value,
                    status: 'pending'
                };
                
                try {
                    await api.createTask(taskData);
                    showToast('Task created successfully!');
                    addTaskModal?.classList.remove('active');
                    addTaskForm.reset();
                    await loadTasks();
                } catch (error) {
                    console.error('Failed to create task:', error);
                    showToast('Failed to create task', 'error');
                }
            });
        }

        if (inspectForm) {
            inspectForm.addEventListener('submit', async function(e) {
                e.preventDefault();
                const suggestionData = {
                    farmerId: parseInt(document.getElementById('suggestionFarmer')?.value),
                    subject: document.getElementById('suggestionSubject')?.value,
                    message: document.getElementById('suggestionMessage')?.value,
                };
                
                try {
                    await api.createSuggestion(suggestionData);
                    showToast('Suggestions sent successfully!');
                    inspectTaskModal?.classList.remove('active');
                    inspectForm.reset();
                } catch (error) {
                    console.error('Failed to send suggestions:', error);
                    showToast('Failed to send suggestions', 'error');
                }
            });
        }

        if (addTaskModal) {
            addTaskModal.addEventListener('click', function(e) {
                if (e.target === addTaskModal) {
                    addTaskModal.classList.remove('active');
                    document.body.style.overflow = '';
                }
            });
        }

        if (inspectTaskModal) {
            inspectTaskModal.addEventListener('click', function(e) {
                if (e.target === inspectTaskModal) {
                    inspectTaskModal.classList.remove('active');
                    document.body.style.overflow = '';
                }
            });
        }

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                if (addTaskModal?.classList.contains('active')) {
                    addTaskModal.classList.remove('active');
                    document.body.style.overflow = '';
                }
                if (inspectTaskModal?.classList.contains('active')) {
                    inspectTaskModal.classList.remove('active');
                    document.body.style.overflow = '';
                }
            }
        });
    }

    window.showToast = function(message, type = 'success') {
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

    function updateProgressBars() {
        const completed = parseInt(document.getElementById('stat-completed-month')?.textContent || '0');
        const pending = parseInt(document.getElementById('stat-pending-sidebar')?.textContent || '0');
        const scheduled = parseInt(document.getElementById('stat-scheduled-sidebar')?.textContent || '0');
        
        const total = completed + pending + scheduled;
        
        const completedPercent = total > 0 ? (completed / total * 100) : 0;
        const pendingPercent = total > 0 ? (pending / total * 100) : 0;
        const scheduledPercent = total > 0 ? (scheduled / total * 100) : 0;
        
        const progressCompleted = document.getElementById('progress-completed');
        const progressPending = document.getElementById('progress-pending');
        const progressScheduled = document.getElementById('progress-scheduled');
        
        if (progressCompleted) progressCompleted.style.width = `${completedPercent}%`;
        if (progressPending) progressPending.style.width = `${pendingPercent}%`;
        if (progressScheduled) progressScheduled.style.width = `${scheduledPercent}%`;
    }

    async function loadRecentActivity() {
        const activityList = document.querySelector('.activity-list');
        if (!activityList) return;

        activityList.innerHTML = '<div class="no-data">No recent activity</div>';
    }

    loadRecentActivity();

    // ==========================================
    // FARMOPS SYSTEM PLANS (READ-ONLY)
    // ------------------------------------------
    // The three plans are a fixed FarmOps system configuration.
    // Supervisors cannot create, edit, disable or delete them - this
    // section only displays them together with live slot availability.
    // ==========================================

    async function loadPlans() {
        const container = document.getElementById('supervisorPlansList');
        if (!container) return;

        try {
            cachedPlans = await api.getSupervisorPlans(supervisorId);
            renderPlans();
        } catch (error) {
            console.error('Failed to load plans:', error);
            container.innerHTML = '<div class="no-data">Failed to load service plans.</div>';
        }
    }

    function renderPlans() {
        const container = document.getElementById('supervisorPlansList');
        if (!container) return;

        if (!cachedPlans || cachedPlans.length === 0) {
            container.innerHTML = '<div class="no-data full-width">No data available yet.</div>';
            return;
        }

        container.innerHTML = cachedPlans.map(plan => {
            const services = Array.isArray(plan.services) ? plan.services : [];
            const crops = Array.isArray(plan.targetCrops) ? plan.targetCrops : [];
            const currentFarmers = Number(plan.currentFarmers) || 0;
            const capacity = Number(plan.capacity) || 3;
            const isFull = Boolean(plan.isFull);
            const availSlots = plan.availableSlots !== undefined
                ? plan.availableSlots
                : Math.max(0, capacity - currentFarmers);

            return `
                <div class="plan-card" data-plan-id="${plan.id}">
                    <div>
                        <div class="plan-card-header">
                            <div>
                                <h4 class="plan-card-title">${escapeHtml(plan.title)}</h4>
                                <div style="display:flex; gap:6px; margin-top:4px; flex-wrap:wrap;">
                                    <span class="badge badge-gray" style="font-size:11px;">🔒 FarmOps Plan</span>
                                    <span class="badge ${isFull ? 'badge-red' : 'badge-purple'}" style="font-size:11px;">
                                        👥 ${currentFarmers} / ${capacity} Farmers (${isFull ? 'Full' : `${availSlots} Open`})
                                    </span>
                                </div>
                            </div>
                            <div class="plan-card-price">
                                ₹${plan.price} <span>/ ${escapeHtml(plan.duration || '')}</span>
                            </div>
                        </div>
                        <p class="plan-card-desc">${escapeHtml(plan.description)}</p>

                        <div class="services-tags">
                            ${services.map(s => `<span class="service-tag">✓ ${escapeHtml(s)}</span>`).join('')}
                        </div>

                        <div class="plan-meta-info">
                            <div><strong>Frequency:</strong> ${escapeHtml(plan.frequency || '')}</div>
                            <div><strong>Suitable Crops:</strong> ${crops.map(c => escapeHtml(c)).join(', ')}</div>
                            ${plan.limitations ? `<div><strong>Limitations:</strong> ${escapeHtml(plan.limitations)}</div>` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    async function loadSupervisions() {
        const incomingContainer = document.getElementById('incomingRequestsList');
        const activeContainer = document.getElementById('supervisedFarmersList');
        const pendingBadge = document.getElementById('pendingRequestsCount');
        const activeBadge = document.getElementById('activeFarmersCount');
        const capacityGrid = document.getElementById('capacityBreakdownGrid');
        const totalCapVal = document.getElementById('supervisorTotalFarmersVal');

        try {
            const res = await api.getMySupervisorSupervisions();
            const rawSupervisions = Array.isArray(res) ? res : (res?.supervisions || []);
            const capacityStats = res?.capacityStats || null;

            cachedSupervisions = rawSupervisions;
            const pendingList = cachedSupervisions.filter(s => s.status === 'pending');
            const activeList = cachedSupervisions.filter(s => s.status === 'accepted');

            if (pendingBadge) pendingBadge.textContent = `${pendingList.length} Pending`;
            if (activeBadge) activeBadge.textContent = `${activeList.length} Active`;

            // Render Capacity Overview
            if (totalCapVal) {
                const totalCount = capacityStats?.currentFarmers !== undefined ? capacityStats.currentFarmers : activeList.length;
                const maxCap = capacityStats?.maxCapacity || 9;
                totalCapVal.textContent = `${totalCount} / ${maxCap} Farmers`;
                const badgeBox = document.getElementById('supervisorTotalCapacityBadge');
                if (badgeBox) {
                    badgeBox.style.background = totalCount >= maxCap ? '#FEF2F2' : '#EFF6FF';
                    badgeBox.style.borderColor = totalCount >= maxCap ? '#FECACA' : '#BFDBFE';
                }
            }

            if (capacityGrid) {
                const breakdowns = capacityStats?.planBreakdowns || (cachedPlans || []).map(p => {
                    const current = activeList.filter(s => Number(s.planId) === Number(p.id)).length;
                    return {
                        planId: p.id,
                        title: p.title,
                        currentFarmers: current,
                        capacity: 3,
                        availableSlots: Math.max(0, 3 - current),
                        isFull: current >= 3,
                    };
                });

                if (breakdowns.length === 0) {
                    capacityGrid.innerHTML = '<div class="no-data">No active plans configured.</div>';
                } else {
                    capacityGrid.innerHTML = breakdowns.map(item => {
                        const pct = Math.min(100, Math.round((item.currentFarmers / (item.capacity || 3)) * 100));
                        const isFull = item.isFull || item.currentFarmers >= 3;

                        return `
                            <div class="capacity-plan-item ${isFull ? 'full' : ''}">
                                <div class="cap-plan-top">
                                    <span class="cap-plan-name">${escapeHtml(item.title)}</span>
                                    <span class="cap-plan-count">${item.currentFarmers} / ${item.capacity || 3}</span>
                                </div>
                                <div class="cap-progress-bar">
                                    <div class="cap-progress-fill" style="width: ${pct}%;"></div>
                                </div>
                                <div class="cap-plan-footer">
                                    <span>${isFull ? '🔴 Capacity Full' : `🟢 ${item.availableSlots} of 3 Slots Open`}</span>
                                    <span>${pct}% filled</span>
                                </div>
                            </div>
                        `;
                    }).join('');
                }
            }

            // Render Pending Requests
            if (incomingContainer) {
                if (pendingList.length === 0) {
                    incomingContainer.innerHTML = '<div class="no-data">No pending supervision requests.</div>';
                } else {
                    incomingContainer.innerHTML = pendingList.map(req => {
                        const snap = req.planSnapshot || {};
                        const services = Array.isArray(snap.services) ? snap.services : (snap.services ? [snap.services] : ['General Supervision & Advisory']);
                        const targetCrops = Array.isArray(snap.targetCrops) ? snap.targetCrops : (snap.targetCrops ? [snap.targetCrops] : []);
                        const reqDate = req.createdAt ? new Date(req.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently';
                        const avatarInitial = (req.farmerName || 'F').charAt(0).toUpperCase();

                        return `
                            <div class="request-card-item" style="border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px; margin-bottom: 12px; background: #FFFFFF;">
                                <div class="request-user-info" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                                    <div style="display: flex; align-items: center; gap: 10px;">
                                        <div style="width: 38px; height: 38px; border-radius: 50%; background: #7C3AED; color: white; font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center;">
                                            ${avatarInitial}
                                        </div>
                                        <div>
                                            <span class="request-user-name" style="font-weight: 700; font-size: 15px; color: #0F172A; display: block;">${escapeHtml(req.farmerName)}</span>
                                            <span style="font-size: 12px; color: #64748B;">📧 ${escapeHtml(req.farmerEmail || 'N/A')} • 📞 ${escapeHtml(req.farmerPhone || 'N/A')}</span>
                                        </div>
                                    </div>
                                    <span class="badge badge-purple" style="font-size: 11px;">Pending Approval</span>
                                </div>

                                <div class="request-plan-name" style="font-size: 14px; font-weight: 700; color: #00A955; margin-bottom: 8px;">
                                    Requested Plan: ${escapeHtml(snap.title || 'Supervision Plan')} — ₹${snap.price || 0} <span style="font-size: 12px; color: #64748B; font-weight: 400;">/ ${escapeHtml(snap.duration || '3 Months')}</span>
                                </div>

                                <div class="request-details-box" style="background: #F8FAFC; border-radius: 8px; padding: 10px 12px; font-size: 12.5px; color: #334155; display: flex; flex-direction: column; gap: 4px; margin-bottom: 12px;">
                                    <div><strong>Requested Start Date:</strong> ${req.requestedStartDate || 'Immediate'} • <strong>Submitted On:</strong> ${reqDate}</div>
                                    <div><strong>Billing Cycle:</strong> ${escapeHtml(req.billingCycle || 'monthly')}</div>
                                    <div><strong>Calculated Price:</strong> ₹${req.calculatedPrice || snap.price || 0}/mo • <strong>Total:</strong> ₹${req.totalPrice || snap.price || 0}</div>
                                    <div><strong>Included Services:</strong> ${services.map(s => escapeHtml(s)).join(', ')}</div>
                                    ${targetCrops.length ? `<div><strong>Target Crops:</strong> ${targetCrops.map(c => escapeHtml(c)).join(', ')}</div>` : ''}
                                    ${req.farmerLocation ? `<div><strong>Farm Location:</strong> ${escapeHtml(req.farmerLocation)}</div>` : ''}
                                    ${req.farmSize ? `<div><strong>Farm Size:</strong> ${escapeHtml(req.farmSize)}</div>` : ''}
                                    ${req.notes ? `<div style="font-style: italic; color: #475569; margin-top: 2px;">"Farmer Notes: ${escapeHtml(req.notes)}"</div>` : ''}
                                </div>

                                <div class="request-actions" style="display: flex; gap: 10px;">
                                    <button class="btn-accept respond-req-btn" data-id="${req.id}" data-action="accepted" style="flex: 1; padding: 8px 12px; font-size: 13px; font-weight: 600;">Accept Supervision</button>
                                    <button class="btn-reject respond-req-btn" data-id="${req.id}" data-action="rejected" style="padding: 8px 14px; font-size: 13px; font-weight: 600;">Decline</button>
                                </div>
                            </div>
                        `;
                    }).join('');

                    incomingContainer.querySelectorAll('.respond-req-btn').forEach(btn => {
                        btn.addEventListener('click', () => {
                            const reqId = parseInt(btn.dataset.id);
                            const action = btn.dataset.action;
                            openRespondModal(reqId, action);
                        });
                    });
                }
            }

            // Render Active Supervised Farmers
            if (activeContainer) {
                if (activeList.length === 0) {
                    activeContainer.innerHTML = '<div class="no-data">No farmers currently under active supervision.</div>';
                } else {
                    activeContainer.innerHTML = activeList.map(item => {
                        const snap = item.planSnapshot || {};
                        const avatarInitial = (item.farmerName || 'F').charAt(0).toUpperCase();

                        return `
                            <div class="supervised-farmer-card" style="border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px; margin-bottom: 12px; background: #FFFFFF;">
                                <div class="request-user-info" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                                    <div style="display: flex; align-items: center; gap: 10px;">
                                        <div style="width: 36px; height: 36px; border-radius: 50%; background: #10B981; color: white; font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center;">
                                            ${avatarInitial}
                                        </div>
                                        <div>
                                            <span class="request-user-name" style="font-weight: 700; font-size: 15px; color: #0F172A; display: block;">${escapeHtml(item.farmerName)}</span>
                                            <span style="font-size: 12px; color: #64748B;">📧 ${escapeHtml(item.farmerEmail || 'N/A')} • 📞 ${escapeHtml(item.farmerPhone || 'N/A')}</span>
                                        </div>
                                    </div>
                                    <span class="badge badge-green" style="font-size: 11px;">Active Plan</span>
                                </div>
                                <div class="request-plan-name" style="font-size: 13.5px; font-weight: 700; color: #059669; margin-bottom: 6px;">
                                    Plan: ${escapeHtml(snap.title || 'Plan')} (₹${snap.price || 0} / ${snap.duration || '3 Months'})
                                </div>
                                <div class="request-details-box" style="background: #F0FDF4; border-radius: 8px; padding: 10px 12px; font-size: 12.5px; color: #166534; display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px;">
                                    <div><strong>Period:</strong> ${item.startDate || 'Active'} to ${item.endDate || 'Ongoing'}</div>
                                    <div><strong>Frequency:</strong> ${escapeHtml(snap.frequency || 'Weekly')}</div>
                                    ${item.farmerLocation ? `<div><strong>Location:</strong> ${escapeHtml(item.farmerLocation)}</div>` : ''}
                                </div>
                                <button onclick="openChatWithFarmer(${item.farmerId}, '${escapeHtml(item.farmerName)}', '${escapeHtml(snap.title || 'Supervision Plan')}')" style="width: 100%; padding: 8px; font-size: 13px; font-weight: 600; background: #00A955; color: white; border: none; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
                                    💬 Open Chat with Farmer
                                </button>
                            </div>
                        `;
                    }).join('');
                }
            }

            await loadConversations();

        } catch (error) {
            console.error('Failed to load supervisions:', error);
            if (incomingContainer) incomingContainer.innerHTML = '<div class="no-data">Failed to load requests.</div>';
            if (activeContainer) activeContainer.innerHTML = '<div class="no-data">Failed to load active farmers.</div>';
        }
    }

    async function loadConversations() {
        const chatContainer = document.getElementById('supervisorConversationsList');
        const chatBadge = document.getElementById('chatActiveFarmersCount');
        if (!chatContainer) return;

        try {
            const conversations = await api.getSupervisorConversations(supervisorId);
            const count = conversations ? conversations.length : 0;
            if (chatBadge) chatBadge.textContent = `${count} Active Conversations`;

            if (!conversations || conversations.length === 0) {
                chatContainer.innerHTML = `
                    <div class="no-data" style="padding: 24px; text-align: center;">
                        <p style="font-weight: 600; color: #334155; margin-bottom: 4px;">No Assigned Farmers for Chat</p>
                        <p style="font-size: 13px; color: #64748B;">Accept pending supervision requests to assign farmers to your plans and enable direct messaging.</p>
                    </div>
                `;
                return;
            }

            chatContainer.innerHTML = conversations.map(c => {
                const avatarInitial = (c.farmerName || 'F').charAt(0).toUpperCase();
                const lastMsgText = c.lastMessage
                    ? `${c.lastMessage.isYou ? 'You: ' : ''}${c.lastMessage.content}`
                    : 'No messages yet. Tap to start conversation.';
                const timeText = c.lastMessage
                    ? new Date(c.lastMessage.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '';

                return `
                    <div class="conversation-card-item">
                        <div class="conv-user-details">
                            <div class="conv-avatar">${avatarInitial}</div>
                            <div>
                                <div class="conv-name-row">
                                    <span class="conv-farmer-name">${escapeHtml(c.farmerName)}</span>
                                    <span class="conv-plan-tag">${escapeHtml(c.planTitle)}</span>
                                    ${c.unreadCount > 0 ? `<span class="badge badge-purple" style="font-size:10px;">${c.unreadCount} new</span>` : ''}
                                </div>
                                <p class="conv-last-msg">${escapeHtml(lastMsgText)}</p>
                            </div>
                        </div>
                        <div class="conv-actions">
                            ${timeText ? `<span class="conv-time">${timeText}</span>` : ''}
                            <button class="conv-chat-btn" onclick="openChatWithFarmer(${c.farmerId}, '${escapeHtml(c.farmerName)}', '${escapeHtml(c.planTitle)}')">
                                💬 Chat
                            </button>
                        </div>
                    </div>
                `;
            }).join('');

        } catch (error) {
            console.error('Failed to load conversations:', error);
            if (chatContainer) chatContainer.innerHTML = '<div class="no-data">Failed to load conversations.</div>';
        }
    }

    window.openChatWithFarmer = function(farmerId, farmerName, planTitle) {
        localStorage.setItem('chatWithUserId', farmerId.toString());
        localStorage.setItem('chatWithUserName', farmerName);
        if (planTitle) localStorage.setItem('chatWithPlanTitle', planTitle);
        window.location.href = '../chat-with-farmer/index.html';
    };

    function openRespondModal(requestId, defaultAction = 'accepted') {
        const modal = document.getElementById('respondRequestModal');
        const summaryBox = document.getElementById('respondRequestSummary');
        const form = document.getElementById('respondRequestForm');
        if (!modal || !form) return;

        const req = cachedSupervisions.find(s => s.id === requestId);
        if (!req) return;

        document.getElementById('respondRequestIdInput').value = req.id;
        document.getElementById('respondActionSelect').value = defaultAction;
        
        const rejectionGroup = document.getElementById('rejectionReasonGroup');
        if (rejectionGroup) {
            rejectionGroup.style.display = defaultAction === 'rejected' ? 'block' : 'none';
        }

        const snap = req.planSnapshot || {};
        const services = Array.isArray(snap.services) ? snap.services : (snap.services ? [snap.services] : ['General Supervision & Advisory']);
        if (summaryBox) {
            summaryBox.innerHTML = `
                <div style="display: grid; gap: 8px; font-size: 13px;">
                    <div><strong>Farmer:</strong> ${escapeHtml(req.farmerName)}</div>
                    <div><strong>Email:</strong> ${escapeHtml(req.farmerEmail || 'N/A')}</div>
                    <div><strong>Phone:</strong> ${escapeHtml(req.farmerPhone || 'N/A')}</div>
                    <div><strong>Farm Location:</strong> ${escapeHtml(req.farmerLocation || 'Not provided')}</div>
                    <div><strong>Farm Size:</strong> ${escapeHtml(req.farmSize || 'Not specified')}</div>
                    <div><strong>Billing Cycle:</strong> ${escapeHtml(req.billingCycle || 'monthly')}</div>
                    <hr style="margin: 8px 0; border-color: #E2E8F0;">
                    <div><strong>Requested Plan:</strong> ${escapeHtml(snap.title || 'Supervision Plan')}</div>
                    <div><strong>Plan Price:</strong> ₹${snap.price || 0} <span style="font-size: 11px; color: #64748B;">/ ${escapeHtml(snap.duration || '3 Months')}</span></div>
                    <div><strong>Calculated Price (with farm size):</strong> ₹${req.calculatedPrice || snap.price || 0}/mo</div>
                    <div><strong>Total Price:</strong> ₹${req.totalPrice || snap.price || 0}</div>
                    <div><strong>Services Included:</strong> ${services.map(s => escapeHtml(s)).join(', ')}</div>
                    <div><strong>Frequency:</strong> ${escapeHtml(snap.frequency || 'Weekly')}</div>
                    <div><strong>Target Crops:</strong> ${(snap.targetCrops || []).map(c => escapeHtml(c)).join(', ')}</div>
                    <hr style="margin: 8px 0; border-color: #E2E8F0;">
                    <div><strong>Requested Start Date:</strong> ${req.requestedStartDate || 'Immediate'}</div>
                    <div><strong>Submitted On:</strong> ${req.createdAt ? new Date(req.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently'}</div>
                    ${req.notes ? `<div style="margin-top: 8px; padding: 8px; background: #FEF3C7; border-radius: 6px; font-style: italic; color: #92400E;"><strong>Farmer Notes:</strong> "${escapeHtml(req.notes)}"</div>` : ''}
                </div>
            `;
        }

        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function attachSupervisionHandlers() {
        const respondModal = document.getElementById('respondRequestModal');
        const closeRespondModal = document.getElementById('closeRespondModal');
        const cancelRespondBtn = document.getElementById('cancelRespondBtn');
        const respondForm = document.getElementById('respondRequestForm');
        const respondActionSelect = document.getElementById('respondActionSelect');

        const closeRModal = () => {
            respondModal?.classList.remove('active');
            document.body.style.overflow = '';
        };

        closeRespondModal?.addEventListener('click', closeRModal);
        cancelRespondBtn?.addEventListener('click', closeRModal);

        if (respondActionSelect) {
            respondActionSelect.addEventListener('change', () => {
                const rejectionGroup = document.getElementById('rejectionReasonGroup');
                if (rejectionGroup) {
                    rejectionGroup.style.display = respondActionSelect.value === 'rejected' ? 'block' : 'none';
                }
            });
        }

        if (respondForm) {
            respondForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const reqId = parseInt(document.getElementById('respondRequestIdInput').value);
                const action = document.getElementById('respondActionSelect').value;
                const rejectionReason = document.getElementById('rejectionReasonInput').value.trim();

                try {
                    await api.respondSupervisionRequest(reqId, {
                        status: action,
                        rejectionReason: action === 'rejected' ? rejectionReason : undefined,
                    });
                    showToast(`Supervision request ${action === 'accepted' ? 'approved and assigned' : 'declined'} successfully!`, 'success');
                    closeRModal();
                    await loadSupervisions();
                    await loadPlans();
                    await loadOverview();
                } catch (error) {
                    console.error('Failed to respond to supervision request:', error);
                    showToast(error.message || 'Failed to submit response', 'error');
                }
            });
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
    window.escapeHtml = escapeHtml;

    // Logout Modal Handlers
    const logoutBtn = document.getElementById('logoutBtn');
    const logoutModal = document.getElementById('logoutModal');
    const cancelLogout = document.getElementById('cancelLogout');
    const confirmLogout = document.getElementById('confirmLogout');

    if (logoutBtn && logoutModal) {
        logoutBtn.addEventListener('click', function() {
            logoutModal.classList.add('active');
            document.body.style.overflow = 'hidden';
        });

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

        // Close on overlay click
        logoutModal.addEventListener('click', function(e) {
            if (e.target === logoutModal) {
                logoutModal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }

    // Close on Escape key
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && logoutModal && logoutModal.classList.contains('active')) {
            logoutModal.classList.remove('active');
            document.body.style.overflow = '';
        }
    });

    api.registerSocket('Supervisor', supervisorId);
    api.on('users:change', () => loadOverview());
    api.on('tasks:change', () => {
        loadOverview();
        loadTasks();
    });
    api.on('issues:change', () => loadOverview());
    api.on('inspections:change', () => {
        loadOverview();
        loadRecentActivity();
    });
    api.on('supervisions:change', () => {
        loadSupervisions();
        loadPlans();
        loadOverview();
    });
    api.on('messages:change', () => loadRecentActivity());
    
    // Listen for new inspection requests from farmers
    api.on('inspectionRequests:change', () => {
        loadInspectionRequests();
        loadOverview();
    });

    setInterval(() => {
        loadOverview();
        loadTasks();
    }, 30000);

    window.openInspectModal = async function(taskId) {
        const task = tasksData.find(t => t.id === taskId);
        if (!task) {
            showToast('Task not found', 'error');
            return;
        }
        
        const modal = document.getElementById('inspectTaskModal');
        if (!modal) {
            showToast('Modal not found', 'error');
            return;
        }
        
        const farmerSelect = document.getElementById('suggestionFarmer');
        const form = document.getElementById('inspectForm');
        
        if (farmerSelect) {
            farmerSelect.innerHTML = '<option value="">Select a farmer</option>';
            if (overviewData && overviewData.farmers) {
                overviewData.farmers.forEach(farm => {
                    const option = document.createElement('option');
                    option.value = farm.id;
                    option.textContent = farm.ownerName ? `${farm.ownerName} - ${farm.name}` : farm.name;
                    farmerSelect.appendChild(option);
                });
            }
            const taskFarmerId = task.farmerId || task.createdFor;
            if (taskFarmerId) farmerSelect.value = taskFarmerId;
        }
        
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
        
        const closeBtn = document.getElementById('closeInspectModal');
        if (closeBtn) {
            closeBtn.onclick = () => {
                modal.classList.remove('active');
                document.body.style.overflow = '';
            };
        }
        
        if (form) {
            form.onsubmit = async function(e) {
                e.preventDefault();
                const farmerId = document.getElementById('suggestionFarmer')?.value;
                const subject = document.getElementById('suggestionSubject')?.value.trim();
                const message = document.getElementById('suggestionMessage')?.value.trim();
                
                if (!farmerId || !subject || !message) {
                    showToast('Please fill in all fields', 'error');
                    return;
                }
                
                try {
                    await api.createSuggestion({
                        farmerId: parseInt(farmerId),
                        supervisorId: supervisorId,
                        subject: subject,
                        message: message,
                        status: 'pending'
                    });
                    
                    showToast('Suggestion sent to farmer!');
                    modal.classList.remove('active');
                    document.body.style.overflow = '';
                    form.reset();
                } catch (error) {
                    console.error('Failed to send suggestion:', error);
                    showToast('Failed to send suggestion', 'error');
                }
            };
        }
    };

    window.toggleHeaderChatDropdown = function() {
        const menu = document.getElementById('headerChatMenu');
        if (!menu) return;
        const isHidden = menu.style.display === 'none';
        if (isHidden) {
            populateHeaderChatMenu();
            menu.style.display = 'block';
            document.addEventListener('click', closeHeaderChatDropdownOnClickOutside);
        } else {
            menu.style.display = 'none';
            document.removeEventListener('click', closeHeaderChatDropdownOnClickOutside);
        }
    };

    function closeHeaderChatDropdownOnClickOutside(e) {
        const dropdown = document.getElementById('headerChatDropdown');
        if (dropdown && !dropdown.contains(e.target)) {
            const menu = document.getElementById('headerChatMenu');
            if (menu) menu.style.display = 'none';
            document.removeEventListener('click', closeHeaderChatDropdownOnClickOutside);
        }
    }

    function populateHeaderChatMenu() {
        const list = document.getElementById('headerChatFarmerList');
        if (!list) return;

        if (!overviewData || !overviewData.farmers || overviewData.farmers.length === 0) {
            list.innerHTML = '<div class="chat-dropdown-empty">No farmers assigned yet.</div>';
            return;
        }

        list.innerHTML = overviewData.farmers.map(farm => {
            const name = farm.ownerName || 'Unknown Farmer';
            const initial = name.charAt(0).toUpperCase();
            const farmName = farm.name || 'Farm';
            return `
                <div class="chat-dropdown-item" onclick="openChatWithFarmerFromHeader(${farm.id}, '${escapeHtml(name)}', '${escapeHtml(farmName)}')">
                    <div class="farmer-avatar">${initial}</div>
                    <div class="farmer-info">
                        <div class="farmer-name">${escapeHtml(name)}</div>
                        <div class="farmer-farm">${escapeHtml(farmName)}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    window.openChatWithFarmerFromHeader = function(farmerId, farmerName, farmName) {
        const menu = document.getElementById('headerChatMenu');
        if (menu) menu.style.display = 'none';
        document.removeEventListener('click', closeHeaderChatDropdownOnClickOutside);
        openChatWithFarmer(farmerId, farmerName, farmName);
    };

    window.addEventListener('pageshow', function(event) {
        if (event.persisted) {
            loadOverview();
            loadTasks();
        }
    });
});