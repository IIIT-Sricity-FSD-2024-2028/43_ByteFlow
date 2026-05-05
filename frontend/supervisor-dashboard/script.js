/**
 * Supervisor Dashboard - Dynamic Farm Overview
 * Loads real data from backend API
 */

let overviewData = null;
let tasksData = [];
let inspectionRequestsData = [];
let supervisorId = null;
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const viewAllBtn = document.querySelector('.view-all-btn');
    const inspectBtns = document.querySelectorAll('.inspect-btn');
    const addBtn = document.querySelector('.add-btn');

    supervisorId = parseInt(localStorage.getItem('userId'));
    
    await loadOverview();
    await loadTasks();
    await loadInspectionRequests();
    attachEventHandlers();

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
            renderInspectionRequests();
            renderRequestStats();
        } catch (error) {
            console.error('Failed to load inspection requests:', error);
        }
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

    function renderInspectionRequests() {
        const farmsList = document.getElementById('farms-list');
        const todoList = document.getElementById('todo-list');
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
                            <span class="farm-name">${request.farmName || request.farmerName}'s Farm</span>
                            <span class="status-badge pending">Request Pending</span>
                        </div>
                        <span class="farm-owner">Farmer: ${request.farmerName}</span>
                        <div class="farm-meta">
                            <span class="meta-item">${isInspection ? 'Inspection Request' : 'Overview Request'}</span>
                            <span class="meta-item urgent-date">${request.preferredDate || 'No preferred date'}</span>
                        </div>
                        ${request.message ? `<p class="request-message">"${request.message}"</p>` : ''}
                    </div>
                    <div class="request-actions">
                        <button class="inspect-btn accept-btn" onclick="handleRequestResponse(${request.id}, 'accepted')">Accept</button>
                        <button class="inspect-btn urgent reject-btn" onclick="handleRequestResponse(${request.id}, 'rejected')">Reject</button>
                    </div>
                `;
                farmsList.insertBefore(requestItem, farmsList.firstChild);
            });
        }

        if (todoList) {
            const existingRequestItems = todoList.querySelectorAll('.todo-item.request-todo-item');
            existingRequestItems.forEach(item => item.remove());

            pendingRequests.forEach(request => {
                const todoItem = document.createElement('div');
                todoItem.className = 'todo-item request-todo-item';
                todoItem.dataset.requestId = request.id;
                const requestType = request.requestType === 'inspection' ? 'Inspection' : 'Overview';
                todoItem.innerHTML = `
                    <div class="todo-content">
                        <h4>${requestType} Request - ${request.farmName || request.farmerName}'s Farm</h4>
                        <span class="todo-time">Preferred: ${request.preferredDate || 'No date'}</span>
                    </div>
                    <span class="todo-tag">${requestType} Request</span>
                    <div class="request-actions" style="display:flex; gap:4px;">
                        <button class="todo-action-btn accept-btn" onclick="handleRequestResponse(${request.id}, 'accepted')" style="padding:4px 8px; border-radius:4px; border:none; background:#10B981; color:white; cursor:pointer;">Accept</button>
                        <button class="todo-action-btn reject-btn" onclick="handleRequestResponse(${request.id}, 'rejected')" style="padding:4px 8px; border-radius:4px; border:none; background:#EF4444; color:white; cursor:pointer;">Reject</button>
                    </div>
                `;
                todoList.insertBefore(todoItem, todoList.firstChild);
            });

            updateToDoStats();
        }
    }

    function updateToDoStats() {
        const todoList = document.getElementById('todo-list');
        if (!todoList) return;
        const todoItems = todoList.querySelectorAll('.todo-item:not(.request-todo-item)');
        const requestItems = todoList.querySelectorAll('.request-todo-item');
        const totalItems = todoItems.length + requestItems.length;
        if (totalItems === 0) {
            todoList.innerHTML = '<div class="no-data">No pending tasks or requests</div>';
        }
    }

    window.handleRequestResponse = async function(requestId, status) {
        try {
            await api.respondToInspectionRequest(requestId, { status, responseNote: `Request ${status}` });
            showToast(`Request ${status} successfully`);
            await loadInspectionRequests();
            await loadOverview();
        } catch (error) {
            console.error('Failed to respond to request:', error);
            showToast('Failed to respond to request', 'error');
        }
    };

    async function loadTasks() {
        try {
            const allTasks = await api.getTasks();
            tasksData = allTasks.filter(task => 
                task.createdBy === supervisorId && 
                task.status !== 'completed'
            );
            renderTasks();
        } catch (error) {
            console.error('Failed to load tasks:', error);
            const todoList = document.getElementById('todo-list');
            if (todoList) {
                todoList.innerHTML = '<div class="no-data">Failed to load tasks</div>';
            }
        }
    }

    function renderTasks() {
        const todoList = document.getElementById('todo-list');
        if (!todoList) return;

        if (tasksData.length === 0) {
            todoList.innerHTML = '<div class="no-data">No pending tasks</div>';
            return;
        }

        todoList.innerHTML = tasksData.map(task => `
            <div class="todo-item ${task.description?.toLowerCase() || 'followup'}" data-task-id="${task.id}">
                <div class="todo-content">
                    <h4>${task.title}</h4>
                    <span class="todo-time">${formatTaskTime(task)}</span>
                </div>
                <span class="todo-tag">${task.description || 'Task'}</span>
                <button class="complete-btn" title="Mark as Complete" onclick="completeTask(${task.id})">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="20 6 9 17 4 12"/>
                    </svg>
                </button>
            </div>
        `).join('');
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
                            <span class="farm-name">${farm.name || 'Unknown Farm'}</span>
                            <span class="status-badge ${statusClass}">${statusText}</span>
                        </div>
                        <span class="farm-owner">Farmer: ${farm.ownerName || 'Unknown'}</span>
                        <div class="farm-meta">
                            <span class="meta-item">${farm.fieldSize || 0} Acres</span>
                            <span class="meta-item ${needsInspection ? 'urgent-date' : ''}">Last Insp: ${farm.lastInspection || 'N/A'}</span>
                        </div>
                    </div>
                    <button class="inspect-btn ${needsInspection ? 'urgent' : ''}" data-farm-id="${farm.id}">${needsInspection ? 'Schedule Inspection' : 'Inspect'}</button>
                </div>
            `}).join('');

            document.querySelectorAll('.inspect-btn').forEach(btn => {
                btn.addEventListener('click', function() {
                    const farmId = this.dataset.farmId;
                    window.location.href = `../inspect-supervisor/index.html?farm=${farmId}`;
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

        if (closeModal) {
            closeModal.addEventListener('click', function() {
                addTaskModal?.classList.remove('active');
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

        if (addTaskModal) {
            addTaskModal.addEventListener('click', function(e) {
                if (e.target === addTaskModal) {
                    addTaskModal.classList.remove('active');
                    document.body.style.overflow = '';
                }
            });
        }

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && addTaskModal?.classList.contains('active')) {
                addTaskModal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }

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

        try {
            const messages = await api.getMessages();
            const inspections = await api.getInspections();
            
            let activities = [];

            if (messages && messages.data) {
                messages.data.slice(-5).reverse().forEach(msg => {
                    activities.push({
                        type: 'chat',
                        title: `Message from ${msg.senderId === supervisorId ? 'You' : 'Farmer'}`,
                        time: new Date(msg.timestamp).toLocaleString(),
                        icon: 'chat'
                    });
                });
            }

            if (inspections && inspections.data) {
                inspections.data.slice(-3).reverse().forEach(insp => {
                    activities.push({
                        type: 'inspection',
                        title: `Inspection ${insp.status === 'completed' ? 'completed' : 'scheduled'}`,
                        time: new Date(insp.date).toLocaleString(),
                        score: insp.status === 'completed' ? `SCORE: ${insp.findings ? '85' : 'N/A'}%` : '',
                        icon: 'inspection'
                    });
                });
            }

            if (activities.length === 0) {
                activityList.innerHTML = '<div class="no-data">No recent activity</div>';
                return;
            }

            activityList.innerHTML = activities.slice(0, 5).map(activity => `
                <div class="activity-item">
                    <div class="activity-icon ${activity.icon}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            ${activity.icon === 'chat' ? '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' : '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>'}
                        </svg>
                    </div>
                    <div class="activity-content">
                        <span class="activity-title">${activity.title}</span>
                        <span class="activity-time">${activity.time}</span>
                        ${activity.score ? `<span class="activity-score">${activity.score}</span>` : ''}
                    </div>
                </div>
            `).join('');
        } catch (error) {
            console.error('Failed to load recent activity:', error);
        }
    }

    loadRecentActivity();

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

    window.addEventListener('pageshow', function(event) {
        if (event.persisted) {
            loadOverview();
            loadTasks();
        }
    });
});