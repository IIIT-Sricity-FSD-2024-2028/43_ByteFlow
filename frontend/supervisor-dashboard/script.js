/**
 * Supervisor Dashboard - Dynamic Farm Overview
 * Loads real data from backend API
 */

let overviewData = null;
let tasksData = [];
let supervisorId = null;
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const viewAllBtn = document.querySelector('.view-all-btn');
    const inspectBtns = document.querySelectorAll('.inspect-btn');
    const addBtn = document.querySelector('.add-btn');

    supervisorId = parseInt(localStorage.getItem('userId'));
    
    await loadOverview();
    await loadTasks();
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
        if (!farmsList || !inspectionRequestsData.length) return;

        const pendingRequests = inspectionRequestsData.filter(r => r.status === 'pending');
        
        pendingRequests.forEach(request => {
            const existingFarmItem = farmsList.querySelector(`[data-farm-id="request-${request.id}"]`);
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

        if (farmsList && overviewData.farmers) {
            if (overviewData.farmers.length === 0) {
                farmsList.innerHTML = '<div class="no-data">No farms assigned yet</div>';
                return;
            }
            farmsList.innerHTML = overviewData.farmers.map(farm => {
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

    api.registerSocket('Supervisor', supervisorId);
    api.on('users:change', () => loadOverview());
    api.on('tasks:change', () => {
        loadOverview();
        loadTasks();
    });
    api.on('issues:change', () => loadOverview());
    api.on('inspections:change', () => loadOverview());

    setInterval(() => {
        loadOverview();
        loadTasks();
    }, 30000);
});