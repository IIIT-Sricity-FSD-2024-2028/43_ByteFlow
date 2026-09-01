document.addEventListener('DOMContentLoaded', async () => {
    // Initialize API client
    const api = window.api;
    
    // Get supervisor ID from localStorage
    const supervisorId = api.getUserId();
    if (!supervisorId) {
        console.error('No user ID found in localStorage');
        return;
    }
    
    // Load dashboard data
    await loadDashboardData(api, supervisorId);
    
    // Set up real-time updates
    setupRealtimeUpdates(api);
    
    // Keep existing event listeners for UI interactions
    setupUIInteractions();
});

async function loadDashboardData(api, supervisorId) {
    try {
        // Fetch data from APIs in parallel
        const [
            farmersOverview,
            tasks,
            inspections,
            workers
        ] = await Promise.all([
            api.getFarmersOverview(supervisorId),
            api.getTasks(),
            api.getInspections(),
            api.getUsersByRole('Worker')
        ]);
        
        // Update DOM with fetched data
        updateStatsCards(farmersOverview, tasks, inspections);
        updateFarmsGrid(farmersOverview.farmers);
        updateTodoList(tasks, inspections);
        updateInspectionStats(inspections);
        
    } catch (error) {
        console.error('Failed to load dashboard data:', error);
        // Show error state or fallback to cached data
        showErrorState();
    }
}

function updateStatsCards(farmersOverview, tasks, inspections) {
    // Update Total Farms
    const totalFarmsEl = document.querySelector('.stat-card:first-child .stat-value');
    if (totalFarmsEl) {
        totalFarmsEl.textContent = String(farmersOverview.totalFarmers).padStart(2, '0');
    }
    
    // Update Active Farms (farmers with active status)
    const activeFarms = farmersOverview.farmers.filter(farmer => farmer.isActive === true).length;
    const activeFarmsEl = document.querySelector('.stat-card.active .stat-value');
    if (activeFarmsEl) {
        activeFarmsEl.textContent = String(activeFarms).padStart(2, '0');
    }
    
    // Update Pending Inspections
    const pendingInspections = inspections.filter(insp => 
        insp.status === 'pending' || insp.status === 'scheduled'
    ).length;
    const pendingInspectionsEl = document.querySelector('.stat-card.pending .stat-value');
    if (pendingInspectionsEl) {
        pendingInspectionsEl.textContent = String(pendingInspections).padStart(2, '0');
    }
}

function updateFarmsGrid(farmers) {
    const farmsGrid = document.querySelector('.farms-grid');
    if (!farmsGrid) return;
    
    // Clear existing farm cards (keep skeleton/loading states if needed)
    farmsGrid.innerHTML = '';
    
    // Create farm cards for each farmer
    farmers.forEach(farmer => {
        const farmCard = createFarmCard(farmer);
        farmsGrid.appendChild(farmCard);
    });
}

function createFarmCard(farmer) {
    // Create farm card element
    const farmCard = document.createElement('div');
    farmCard.className = 'farm-card';
    
    // Determine status badge
    const statusBadgeClass = farmer.isActive ? 'active' : 'needs-inspection';
    const statusText = farmer.isActive ? 'Active' : 'Needs Inspection';
    
    // Format last inspection date
    const lastInspDate = farmer.lastInspectionDate 
        ? new Date(farmer.lastInspectionDate).toISOString().split('T')[0] 
        : 'Never';
    
    farmCard.innerHTML = `
        <div class="farm-header">
            <div class="farm-image">
                <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                    <rect width="48" height="48" rx="12" fill="#EDE9FE"/>
                    <path d="M24 12L12 20l12 8 12-8-12-8zM12 28l12 8 12-8M12 24l12 8 12-8" stroke="#7C3AED" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </div>
            <div class="farm-info">
                <h3>${farmer.farmName || 'Unnamed Farm'}</h3>
                <p>Farmer: ${farmer.name}</p>
            </div>
            <span class="status-badge ${statusBadgeClass}">${statusText}</span>
        </div>
        <div class="farm-details">
            <div class="detail-item">
                <span class="detail-label">Area</span>
                <span class="detail-value">${farmer.area || '0'} Acres</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Last Insp.</span>
                <span class="detail-value">${lastInspDate}</span>
            </div>
        </div>
        <button class="inspect-btn">Inspect Farm</button>
    `;
    
    // Add inspect button event listener
    const inspectBtn = farmCard.querySelector('.inspect-btn');
    inspectBtn.addEventListener('click', () => {
        dialog.info(`Starting inspection for ${farmer.farmName}`, { title: 'Inspection' });
    });
    
    return farmCard;
}

function updateTodoList(tasks, inspections) {
    const todoList = document.querySelector('.todo-list');
    if (!todoList) return;
    
    // Clear existing todo items
    todoList.innerHTML = '';
    
    // Add inspection tasks
    inspections
        .filter(insp => insp.status === 'pending' || insp.status === 'scheduled')
        .slice(0, 2) // Limit to 2 items
        .forEach(inspection => {
            const todoItem = createTodoItem(
                `Inspect ${inspection.farmName || 'Farm'}`, 
                inspection.scheduledDate 
                    ? new Date(inspection.scheduledDate).toLocaleString('en-US', { 
                        weekday: 'short', 
                        month: 'short', 
                        day: 'numeric', 
                        hour: '2-digit', 
                        minute: '2-digit' 
                    }) 
                    : 'TBD',
                'inspection'
            );
            todoList.appendChild(todoItem);
        });
    
    // Add task items
    tasks
        .filter(task => task.status !== 'completed')
        .slice(0, 2) // Limit to 2 items
        .forEach(task => {
            const todoItem = createTodoItem(
                task.title || 'Unnamed Task', 
                task.dueDate 
                    ? new Date(task.dueDate).toLocaleString('en-US', { 
                        weekday: 'short', 
                        month: 'short', 
                        day: 'numeric' 
                    }) 
                    : 'TBD',
                'followup'
            );
            todoList.appendChild(todoItem);
        });
    
    // Add a report item if we have less than 3 items
    if (todoList.children.length < 3) {
        const reportItem = createTodoItem(
            'Submit Monthly Analytics', 
            new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric'
            }),
            'report'
        );
        todoList.appendChild(reportItem);
    }
}

function createTodoItem(title, time, tag) {
    const todoItem = document.createElement('div');
    todoItem.className = `todo-item ${tag}`;
    todoItem.innerHTML = `
        <div class="todo-content">
            <h4>${title}</h4>
            <span class="todo-time">${time}</span>
        </div>
        <span class="todo-tag">${tag}</span>
    `;
    
    todoItem.addEventListener('click', () => {
        const taskTitle = todoItem.querySelector('h4').textContent;
        const taskTime = todoItem.querySelector('.todo-time').textContent;
        dialog.info(`Task: ${taskTitle}\nScheduled: ${taskTime}`, { title: 'Task Details' });
    });
    
    return todoItem;
}

function updateInspectionStats(inspections) {
    const inspectionStats = document.querySelector('.inspection-stats');
    if (!inspectionStats) return;
    
    const completedThisMonth = inspections.filter(insp => {
        const inspDate = new Date(insp.actualDate || insp.scheduledDate);
        return insp.status === 'completed' && 
               inspDate.getMonth() === new Date().getMonth() &&
               inspDate.getFullYear() === new Date().getFullYear();
    }).length;
    
    const pending = inspections.filter(insp => 
        insp.status === 'pending' || insp.status === 'scheduled'
    ).length;
    
    const scheduled = inspections.filter(insp => 
        insp.status === 'scheduled'
    ).length;
    
    // Update stats
    const statRows = inspectionStats.querySelectorAll('.stat-row');
    if (statRows.length >= 3) {
        statRows[0].querySelector('.stat-count').textContent = completedThisMonth;
        statRows[1].querySelector('.stat-count').textContent = pending;
        statRows[2].querySelector('.stat-count').textContent = scheduled;
    }
}

function setupRealtimeUpdates(api) {
    // Register socket for real-time updates
    api.registerSocket(api.getRole(), api.getUserId());
    
    // Set up listeners for data changes
    const supervisorId = api.getUserId();
    
    api.enableAutoRefresh({
        users: () => {
            // Refresh farmers overview when users change
            api.getFarmersOverview(supervisorId).then(farmersOverview => {
                updateFarmsGrid(farmersOverview.farmers);
                // Update stats that depend on farmers
                // Note: We could be more specific about what to update
            }).catch(err => console.error('Failed to refresh farmers:', err));
        },
        tasks: () => {
            // Refresh tasks and related stats
            api.getTasks().then(tasks => {
                // We would need to refetch inspections and workers too for full update
                // For simplicity, we'll trigger a full reload in a real implementation
                console.log('Tasks updated, would refresh dashboard');
            }).catch(err => console.error('Failed to refresh tasks:', err));
        },
        inspections: () => {
            // Refresh inspections and related stats
            api.getInspections().then(inspections => {
                console.log('Inspections updated, would refresh dashboard');
            }).catch(err => console.error('Failed to refresh inspections:', err));
        }
    });
}

function setupUIInteractions() {
    // Re-add the original UI interaction listeners
    const inspectBtns = document.querySelectorAll('.inspect-btn');
    const todoItems = document.querySelectorAll('.todo-item');
    const viewAllBtn = document.querySelector('.view-all-btn');
    const addBtn = document.querySelector('.add-btn');
    const iconBtns = document.querySelectorAll('.icon-btn');

    inspectBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const farmCard = btn.closest('.farm-card');
            const farmName = farmCard.querySelector('.farm-info h3').textContent;
            dialog.info(`Starting inspection for ${farmName}`, { title: 'Inspection' });
        });
    });

    todoItems.forEach(item => {
        item.addEventListener('click', () => {
            const taskTitle = item.querySelector('h4').textContent;
            const taskTime = item.querySelector('.todo-time').textContent;
            dialog.info(`Task: ${taskTitle}\nScheduled: ${taskTime}`, { title: 'Task Details' });
        });
    });

    viewAllBtn.addEventListener('click', () => {
        dialog.info('Viewing all farms', { title: 'Farms' });
    });

    addBtn.addEventListener('click', async () => {
        const newTask = await dialog.prompt('Enter new task:', '', { title: 'Add Task' });
        if (newTask) {
            dialog.success(`Task "${newTask}" added to to-do list`, { title: 'Task Added' });
        }
    });

    iconBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const svg = btn.querySelector('svg');
            if (svg.innerHTML.includes('M18 8A6')) {
                dialog.info('Notifications: 3 new alerts', { title: 'Notifications' });
            } else if (svg.innerHTML.includes('M19.4 15')) {
                dialog.info('Opening settings', { title: 'Settings' });
            } else if (svg.innerHTML.includes('M20 21v-2')) {
                dialog.info('Profile menu', { title: 'Profile' });
            }
        });
    });

    document.querySelectorAll('.stat-card').forEach(card => {
        card.addEventListener('click', () => {
            const label = card.querySelector('.stat-label').textContent;
            console.log(`Viewing ${label} details`);
        });
    });
}

function showErrorState() {
    // Show error state in UI
    document.querySelectorAll('.stat-value').forEach(el => {
        el.textContent = '--';
    });
    
    const farmsGrid = document.querySelector('.farms-grid');
    if (farmsGrid) {
        farmsGrid.innerHTML = '<div class="error-message">Failed to load farm data. Please try again later.</div>';
    }
    
    const todoList = document.querySelector('.todo-list');
    if (todoList) {
        todoList.innerHTML = '<div class="error-message">Failed to load tasks. Please try again later.</div>';
    }
}