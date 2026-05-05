/**
 * Task Management CRUD System
 * Uses backend API for data persistence
 */

// ============================================================================
// DATA HANDLING - API Functions
// ============================================================================

/**
 * Get all tasks from API
 * @returns {Array} Array of task objects
 */
async function getTasks() {
    try {
        const tasks = await api.getTasks();
        return tasks || [];
    } catch (error) {
        console.error('Failed to fetch tasks:', error);
        return [];
    }
}

// ============================================================================
// CREATE - Add New Task
// ============================================================================

/**
 * Create a new task from form inputs
 */
async function createTask() {
    const taskTitle = document.getElementById('taskTitle').value.trim();
    const shortDesc = document.getElementById('shortDesc').value.trim();
    const status = document.getElementById('status').value;
    const priority = document.getElementById('priority').value;
    const fieldLocation = document.getElementById('fieldLocation').value.trim();
    const detailedDesc = document.getElementById('detailedDesc').value.trim();
    const distance = document.getElementById('distance').value;
    const fieldSize = document.getElementById('fieldSize').value;
    const deadlineDate = document.getElementById('deadlineDate').value;
    const deadlineTime = document.getElementById('deadlineTime').value;
    const duration = document.getElementById('duration').value;
    const currentWorkers = document.getElementById('currentWorkers').value;
    const totalWorkers = document.getElementById('totalWorkers').value;

    if (!taskTitle) {
        alert('Task title is required!');
        return false;
    }
    if (!shortDesc) {
        alert('Short description is required!');
        return false;
    }

    const newTask = {
        title: taskTitle,
        description: shortDesc,
        detailedDescription: detailedDesc,
        status: status,
        priority: priority,
        location: fieldLocation,
        fieldSize: fieldSize,
        distance: distance,
        duration: duration,
        deadline: deadlineDate,
        deadlineTime: deadlineTime,
        equipment: currentEquipment,
        currentWorkers: parseInt(currentWorkers) || 0,
        totalWorkers: parseInt(totalWorkers) || 1
    };

        try {
            await api.createTask(newTask);
            clearForm();
            await renderTasks();
            showToast('Task created successfully!');
            return true;
        } catch (error) {
            console.error('Failed to create task:', error);
            showToast('Failed to create task. Please try again.', 'error');
            return false;
        }
}

// ============================================================================
// READ - Display Tasks
// ============================================================================

/**
 * Render all tasks from API to the page
 */
async function renderTasks() {
    const tasksGrid = document.getElementById('tasksGrid');
    if (!tasksGrid) {
        console.error('Tasks grid container not found!');
        return;
    }

    // Load all users for worker name display
    if (allUsers.length === 0) {
        await loadWorkers();
    }

    const tasks = await getTasks();
    tasksGrid.innerHTML = '';

    if (tasks.length === 0) {
        tasksGrid.innerHTML = `
            <div class="no-tasks">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                    <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>
                </svg>
                <h3>No tasks yet</h3>
                <p>Create your first task to get started</p>
            </div>
        `;
        updateSummaryCards(0, 0, 0);
        return;
    }

    // Sort tasks by creation date (newest first)
    const sortedTasks = [...tasks].sort((a, b) => b.createdAt - a.createdAt);

    // Count tasks by status
    let total = 0, inProgress = 0, completed = 0;
    sortedTasks.forEach(task => {
        total++;
        if (task.status === 'in-progress') inProgress++;
        if (task.status === 'completed') completed++;
    });
    updateSummaryCards(total, inProgress, completed);

    // Render each task card
    sortedTasks.forEach(task => {
        const taskCard = createTaskCard(task);
        tasksGrid.appendChild(taskCard);
    });
}

/**
 * Create HTML element for a single task card
 * @param {Object} task - Task object
 * @returns {HTMLElement} Task card element
 */
function createTaskCard(task) {
    const div = document.createElement('div');
    div.className = 'task-card';
    div.setAttribute('data-id', task.id);

    let deadlineText = 'No deadline';
    if (task.deadline) {
        const date = new Date(task.deadline);
        deadlineText = `Due: ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        if (task.deadlineTime) {
            deadlineText += `, ${task.deadlineTime}`;
        }
    }

    let workerTags = '';
    if (task.assignedWorkers && task.assignedWorkers.length > 0) {
        workerTags = task.assignedWorkers.map(workerId =>
            `<span class="worker-tag">${escapeHtml(getWorkerName(workerId))}</span>`
        ).join('');
    } else {
        workerTags = '<span class="worker-tag">Unassigned</span>';
    }

    div.innerHTML = `
        <div class="task-header">
            <div class="task-info">
                <h3>${escapeHtml(task.title)}</h3>
                <p>${escapeHtml(task.description || '')}</p>
            </div>
            <div class="task-badges">
                <span class="badge ${task.priority}">${capitalizeFirst(task.priority)}</span>
                <span class="badge ${task.status}">${formatStatus(task.status)}</span>
            </div>
        </div>
        <div class="task-meta">
            <span class="meta-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M12 6v6l4 2"/>
                </svg>
                ${deadlineText}
            </span>
            <span class="meta-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                    <circle cx="12" cy="10" r="3"/>
                </svg>
                ${task.location || 'No location specified'}
            </span>
        </div>
        <div class="worker-tags">
            ${workerTags}
        </div>
        <div class="task-actions">
            <button class="action-btn edit" onclick="editTask(${task.id})">Edit</button>
            <button class="action-btn view-details" onclick="viewTask(${task.id})">View Details</button>
            <button class="action-btn delete" onclick="deleteTask(${task.id})">Delete</button>
        </div>
    `;

    return div;
}

/**
 * Update summary cards with task counts
 */
function updateSummaryCards(total, inProgress, completed) {
    const totalEl = document.querySelector('.summary-card.total .summary-card-value');
    const inProgressEl = document.querySelector('.summary-card.in-progress .summary-card-value');
    const completedEl = document.querySelector('.summary-card.completed .summary-card-value');

    if (totalEl) totalEl.textContent = total;
    if (inProgressEl) inProgressEl.textContent = inProgress;
    if (completedEl) completedEl.textContent = completed;
}

// ============================================================================
// UPDATE - Edit Existing Task
// ============================================================================

/**
 * Edit an existing task - pre-fills the form
 * @param {number} id - Task ID
 */
async function editTask(id) {
    try {
        const task = await api.getTask(id);
        if (!task) {
            alert('Task not found!');
            return;
        }

        const taskModal = document.getElementById('taskModal');
        const modalTitle = document.querySelector('.header-title h2');
        const submitBtn = document.getElementById('submitBtn');

        taskModal.classList.add('active');
        document.body.style.overflow = 'hidden';

        if (modalTitle) modalTitle.textContent = 'Edit Task';
        if (submitBtn) submitBtn.textContent = 'Update Task';

        document.getElementById('taskTitle').value = task.title || '';
        document.getElementById('shortDesc').value = task.description || '';
        document.getElementById('status').value = task.status || 'pending';
        document.getElementById('priority').value = task.priority || 'low';
        document.getElementById('fieldLocation').value = task.location || '';
        document.getElementById('detailedDesc').value = task.detailedDescription || '';
        
        currentEquipment = task.equipment || [];
        renderEquipmentTags();
        document.getElementById('equipmentInput').value = '';
        document.getElementById('equipmentInput').readOnly = false;

        document.getElementById('distance').value = task.distance || '';
        document.getElementById('fieldSize').value = task.fieldSize || '';
        document.getElementById('deadlineDate').value = task.deadline || '';
        document.getElementById('deadlineTime').value = task.deadlineTime || '';
        document.getElementById('duration').value = task.duration || '';
        document.getElementById('currentWorkers').value = task.currentWorkers || '';
        document.getElementById('totalWorkers').value = task.totalWorkers || '';

        currentTaskWorkers = task.assignedWorkers || [];
        renderAssignedWorkers();

        window.editingTaskId = id;
    } catch (error) {
        console.error('Failed to load task:', error);
        alert('Failed to load task details.');
    }
}

/**
 * Update an existing task via API
 * @param {number} id - Task ID
 */
async function updateTask(id) {
    const taskTitle = document.getElementById('taskTitle').value.trim();
    const shortDesc = document.getElementById('shortDesc').value.trim();

    if (!taskTitle) {
        alert('Task title is required!');
        return;
    }
    if (!shortDesc) {
        alert('Short description is required!');
        return;
    }

    const updatedTask = {
        title: taskTitle,
        description: shortDesc,
        detailedDescription: document.getElementById('detailedDesc').value.trim(),
        status: document.getElementById('status').value,
        priority: document.getElementById('priority').value,
        location: document.getElementById('fieldLocation').value.trim(),
        fieldSize: document.getElementById('fieldSize').value,
        distance: document.getElementById('distance').value,
        duration: document.getElementById('duration').value,
        deadline: document.getElementById('deadlineDate').value,
        deadlineTime: document.getElementById('deadlineTime').value,
        equipment: currentEquipment,
        currentWorkers: parseInt(document.getElementById('currentWorkers').value) || 0,
        totalWorkers: parseInt(document.getElementById('totalWorkers').value) || 1
    };

    try {
        await api.updateTask(id, updatedTask);
        resetModalState();
        clearForm();
        await renderTasks();
        showToast('Task updated successfully!');
    } catch (error) {
        console.error('Failed to update task:', error);
        showToast('Failed to update task. Please try again.', 'error');
    }
}

/**
 * View task details (read-only)
 * @param {number} id - Task ID
 */
async function viewTask(id) {
    try {
        const task = await api.getTask(id);
        if (!task) {
            alert('Task not found!');
            return;
        }

        const taskModal = document.getElementById('taskModal');
        taskModal.classList.add('active');
        document.body.style.overflow = 'hidden';

        document.getElementById('taskTitle').value = task.title || '';
        document.getElementById('shortDesc').value = task.description || '';
        document.getElementById('status').value = task.status || 'pending';
        document.getElementById('priority').value = task.priority || 'low';
        document.getElementById('fieldLocation').value = task.location || '';
        document.getElementById('detailedDesc').value = task.detailedDescription || '';
        
        currentEquipment = task.equipment || [];
        document.getElementById('equipmentInput').value = '';
        document.getElementById('equipmentInput').readOnly = true;
        renderEquipmentTags();

        document.getElementById('distance').value = task.distance || '';
        document.getElementById('fieldSize').value = task.fieldSize || '';
        document.getElementById('deadlineDate').value = task.deadline || '';
        document.getElementById('deadlineTime').value = task.deadlineTime || '';
        document.getElementById('duration').value = task.duration || '';
        document.getElementById('currentWorkers').value = task.currentWorkers || '';
        document.getElementById('totalWorkers').value = task.totalWorkers || '';

        const inputs = document.querySelectorAll('#taskModal input, #taskModal select, #taskModal textarea');
        inputs.forEach(input => input.readOnly = true);

        const submitBtn = document.getElementById('submitBtn');
        submitBtn.textContent = 'Close';
        submitBtn.setAttribute('data-view-mode', 'true');

        currentTaskWorkers = task.assignedWorkers || [];
        renderAssignedWorkers();

        const assignBtn = document.getElementById('assignWorkersBtn');
        if (assignBtn) assignBtn.style.display = 'none';
    } catch (error) {
        console.error('Failed to load task:', error);
        alert('Failed to load task details.');
    }
}

// ============================================================================
// DELETE - Remove Task
// ============================================================================

/**
 * Delete a task via API
 * @param {number} id - Task ID
 */
let deleteTaskId = null;

async function deleteTask(id) {
    const tasks = await getTasks();
    const task = tasks.find(t => t.id === id);
    
    if (!task) {
        showToast('Task not found!', 'error');
        return;
    }
    
    // Show confirmation modal
    deleteTaskId = id;
    const taskNameEl = document.getElementById('deleteTaskName');
    if (taskNameEl) taskNameEl.textContent = task.title || 'this task';
    
    const modal = document.getElementById('confirmModal');
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

async function confirmDeleteTask() {
    if (!deleteTaskId) return;
    
    try {
        await api.deleteTask(deleteTaskId);
        closeConfirmModal();
        await renderTasks();
        showToast('Task deleted successfully!');
    } catch (error) {
        console.error('Failed to delete task:', error);
        showToast('Failed to delete task.', 'error');
    } finally {
        deleteTaskId = null;
    }
}

function closeConfirmModal() {
    const modal = document.getElementById('confirmModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }
    deleteTaskId = null;
}

// Make functions globally available
window.confirmDeleteTask = confirmDeleteTask;
window.closeConfirmModal = closeConfirmModal;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Clear the task form
 */
function clearForm() {
    const form = document.getElementById('taskForm');
    if (form) {
        form.reset();
    }
}

/**
 * Reset modal to create state
 */
function resetModalState() {
    const taskModal = document.getElementById('taskModal');
    const modalTitle = document.querySelector('.header-title h2');
    const submitBtn = document.getElementById('submitBtn');

    taskModal.classList.remove('active');
    document.body.style.overflow = '';

    if (modalTitle) modalTitle.textContent = 'Create New Task';
    if (submitBtn) {
        submitBtn.textContent = 'Create Task';
    }

    window.editingTaskId = null;
}

function closeModalHandler() {
    resetModalState();
    clearForm();

    // Reset workers and equipment
    currentTaskWorkers = [];
    currentEquipment = [];
    renderEquipmentTags();
    const eqInput = document.getElementById('equipmentInput');
    if (eqInput) eqInput.readOnly = false;
    
    if (typeof renderAssignedWorkers === 'function') renderAssignedWorkers();

    // Show assign button again
    const assignBtn = document.getElementById('assignWorkersBtn');
    if (assignBtn) assignBtn.style.display = 'inline-block';
}

/**
 * Escape HTML to prevent XSS
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Capitalize first letter
 * @param {string} str - String to capitalize
 * @returns {string} Capitalized string
 */
function capitalizeFirst(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Format status for display
 * @param {string} status - Status string
 * @returns {string} Formatted status
 */
function formatStatus(status) {
    if (!status) return '';
    return status.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase());
}

// ============================================================================
// EQUIPMENT TAGS
// ============================================================================
let currentEquipment = [];

function renderEquipmentTags() {
    const container = document.getElementById('equipmentTags');
    const input = document.getElementById('equipmentInput');
    
    if (!container) return;
    
    if (currentEquipment.length === 0) {
        container.innerHTML = '';
    } else {
        container.innerHTML = currentEquipment.map(item => `
            <div class="assigned-worker-tag" style="background: #e2e8f0; border-color: #cbd5e1; color: #334155;">
                <span>${item}</span>
                ${!input.readOnly ? `<button type="button" class="remove-worker" onclick="removeEquipment('${item.replace(/'/g, "\\'")}')">×</button>` : ''}
            </div>
        `).join('');
    }
}

function removeEquipment(item) {
    const index = currentEquipment.indexOf(item);
    if (index > -1) {
        currentEquipment.splice(index, 1);
        renderEquipmentTags();
    }
}

window.removeEquipment = removeEquipment;

let isLoadingTasks = false;

async function refreshTasks() {
    if (isLoadingTasks) return;
    isLoadingTasks = true;
    showTasksLoading(true);
    try {
        await renderTasks();
    } finally {
        isLoadingTasks = false;
        showTasksLoading(false);
    }
}

function showTasksLoading(show) {
    const grid = document.getElementById('tasksGrid');
    if (!grid) return;
    if (show) {
        grid.innerHTML = '<div class="loading"><p>Loading tasks...</p></div>';
    }
}

function showTasksError(message) {
    const grid = document.getElementById('tasksGrid');
    if (grid) {
        grid.innerHTML = `<div class="error"><p>${message}</p><button onclick="refreshTasks()">Retry</button></div>`;
    }
}

async function handleTasksApiError(error, operation = 'fetch') {
    console.error(`Failed to ${operation} tasks:`, error);
    showTasksError(`Failed to ${operation} tasks. Please try again.`);
}

// ============================================================================
// EVENT LISTENERS & INITIALIZATION
// ============================================================================

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', async function() {
    // Render tasks on page load (fetched from API)
    await renderTasks();

    // WebSocket auto-refresh on task changes
    api.on('tasks:change', ({ action, data }) => {
        console.log('Task change received:', action, data);
        refreshTasks();
    });
    api.registerSocket(api.getRole(), api.getUserId());
    
    // Equipment Add Button
    const addEquipmentBtn = document.getElementById('addEquipmentBtn');
    const equipmentInput = document.getElementById('equipmentInput');
    
    if (addEquipmentBtn && equipmentInput) {
        addEquipmentBtn.addEventListener('click', function(e) {
            e.preventDefault();
            const val = equipmentInput.value.trim();
            if (val && !currentEquipment.includes(val)) {
                currentEquipment.push(val);
                equipmentInput.value = '';
                renderEquipmentTags();
            } else if (val) {
                alert('Equipment already added!');
            }
        });
        
        equipmentInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                addEquipmentBtn.click();
            }
        });
    }

    // Fallback polling every 30 seconds
    setInterval(() => {
        console.log('Auto-refreshing tasks...');
        refreshTasks();
    }, 30000);

    // Modal elements
    const createTaskBtn = document.getElementById('createTaskBtn');
    const taskModal = document.getElementById('taskModal');
    const closeModal = document.getElementById('closeModal');
    const cancelBtn = document.getElementById('cancelBtn');
    const closeModalIcon = document.getElementById('closeModalIcon');
    const modalOverlay = document.querySelector('.modal-overlay');
    const submitBtn = document.querySelector('.submit-btn');

    // Open modal
    if (createTaskBtn) {
        createTaskBtn.addEventListener('click', () => {
            resetModalState();
            clearForm();
        });
    }

    // Close modal handlers
    if (closeModal) {
        closeModal.addEventListener('click', closeModalHandler);
    }
    if (cancelBtn) {
        cancelBtn.addEventListener('click', closeModalHandler);
    }
    if (closeModalIcon) {
        closeModalIcon.addEventListener('click', closeModalHandler);
    }
    if (modalOverlay) {
        modalOverlay.addEventListener('click', closeModalHandler);
    }

    // Form submit handler - prevent default form submission
    const taskForm = document.getElementById('taskForm');
    if (taskForm) {
        taskForm.addEventListener('submit', function(e) {
            e.preventDefault();
            // Form submit does nothing - button click handles everything
        });
    }

    // Submit button click handler
    if (submitBtn) {
        submitBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            
            // If in view mode, just close the modal
            if (submitBtn.getAttribute('data-view-mode') === 'true') {
                closeModalHandler();
                return;
            }
            
            if (window.editingTaskId) {
                updateTask(window.editingTaskId);
            } else {
                createTask();
            }
        });
    }

    // Back button
    const backBtn = document.querySelector('.back-btn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = '../farmer-dashboard/index.html';
        });
    }

    // Assign Workers button
    const assignWorkersBtn = document.getElementById('assignWorkersBtn');
    if (assignWorkersBtn) {
        assignWorkersBtn.addEventListener('click', openWorkerSelectionModal);
    }
});

// Make functions globally available
window.createTask = createTask;
window.renderTasks = renderTasks;
window.updateTask = updateTask;
window.deleteTask = deleteTask;
window.editTask = editTask;
window.viewTask = viewTask;
window.clearForm = clearForm;
window.getTasks = getTasks;
window.openWorkerSelectionModal = openWorkerSelectionModal;
window.selectWorker = selectWorker;
window.removeWorker = removeWorker;

// ============================================================================
// WORKER SELECTION MODAL
// ============================================================================

// Current selected workers for this task (stores worker IDs as numbers)
window.currentTaskWorkers = [];
let availableWorkers = [];
let allUsers = [];

/**
 * Load workers from API
 */
async function loadWorkers() {
    try {
        allUsers = await api.getUsers();
        availableWorkers = allUsers.filter(u => u.role === 'Worker' || u.role === 'Supervisor');
    } catch (error) {
        console.error('Failed to load workers:', error);
        availableWorkers = [];
        allUsers = [];
    }
}

/**
 * Get worker name by ID
 */
function getWorkerName(workerId) {
    const worker = allUsers.find(u => u.id === workerId || u.id === parseInt(workerId));
    return worker ? worker.name : `Worker ${workerId}`;
}

/**
 * Open worker selection modal
 */
async function openWorkerSelectionModal() {
    await loadWorkers();

    if (window.editingTaskId) {
        try {
            const task = await api.getTask(window.editingTaskId);
            currentTaskWorkers = task && task.assignedWorkers ? [...task.assignedWorkers] : [];
        } catch (error) {
            currentTaskWorkers = [];
        }
    } else {
        currentTaskWorkers = [];
    }

    let modal = document.getElementById('workerSelectModal');
    if (!modal) {
        createWorkerModal();
        modal = document.getElementById('workerSelectModal');
    }

    renderWorkerOptions();
    modal.classList.add('active');
}

/**
 * Create worker selection modal HTML
 */
function createWorkerModal() {
    const modalHTML = `
        <div class="worker-select-modal" id="workerSelectModal">
            <div class="modal-overlay" onclick="closeWorkerModal()"></div>
            <div class="worker-select-container">
                <div class="worker-select-header">
                    <h3>Select Workers</h3>
                    <button class="close-icon-btn" onclick="closeWorkerModal()">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
                <div class="worker-select-body" id="workerOptions"></div>
                <div class="worker-select-footer">
                    <button type="button" class="cancel-btn" onclick="closeWorkerModal()">Cancel</button>
                    <button type="button" class="submit-btn" onclick="confirmWorkerSelection()">Confirm</button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

/**
 * Render worker options in the modal
 */
function renderWorkerOptions() {
    const container = document.getElementById('workerOptions');
    if (!container) return;

    container.innerHTML = availableWorkers.map(worker => {
        const isSelected = currentTaskWorkers.includes(worker.id);
        return `
            <div class="worker-option ${isSelected ? 'selected' : ''}" 
                 onclick="selectWorker(${worker.id})" 
                 data-worker-id="${worker.id}">
                <div class="worker-option-avatar">${getInitials(worker.name)}</div>
                <div class="worker-option-info">
                    <h4>${worker.name}</h4>
                    <p>${worker.role}</p>
                </div>
                ${isSelected ? '<span style="color: #2e7d32; margin-left: auto;">✓</span>' : ''}
            </div>
        `;
    }).join('');
}

/**
 * Toggle worker selection
 */
function selectWorker(workerId) {
    const worker = availableWorkers.find(w => w.id === workerId);
    if (!worker) return;

    const index = currentTaskWorkers.indexOf(workerId);
    if (index > -1) {
        currentTaskWorkers.splice(index, 1);
    } else {
        currentTaskWorkers.push(workerId);
    }

    renderWorkerOptions();
}

/**
 * Confirm worker selection
 */
function confirmWorkerSelection() {
    // Update the assigned workers display in the modal
    renderAssignedWorkers();
    closeWorkerModal();
}

/**
 * Close worker selection modal
 */
function closeWorkerModal() {
    const modal = document.getElementById('workerSelectModal');
    if (modal) {
        modal.classList.remove('active');
    }
}

/**
 * Render assigned workers in the task form
 */
function renderAssignedWorkers() {
    const container = document.getElementById('assignedWorkersList');
    const placeholder = document.querySelector('.workers-placeholder p');
    const assignBtn = document.getElementById('assignWorkersBtn');

    if (!container) return;

    if (currentTaskWorkers.length === 0) {
        if (placeholder) placeholder.textContent = 'No workers assigned yet';
        if (assignBtn) assignBtn.style.display = 'inline-block';
        container.innerHTML = '';
    } else {
        if (placeholder) placeholder.textContent = `${currentTaskWorkers.length} worker(s) assigned`;
        if (assignBtn) assignBtn.style.display = 'none';

        container.innerHTML = currentTaskWorkers.map(workerId => {
            const worker = availableWorkers.find(w => w.id === workerId);
            const workerName = worker ? worker.name : `Worker ${workerId}`;
            return `
                <div class="assigned-worker-tag">
                    <span>${workerName}</span>
                    <button type="button" class="remove-worker" onclick="removeWorker(${workerId})">×</button>
                </div>
            `;
        }).join('');
    }
}

/**
 * Remove a worker from selection
 */
function removeWorker(workerId) {
    const index = currentTaskWorkers.indexOf(workerId);
    if (index > -1) {
        currentTaskWorkers.splice(index, 1);
        renderAssignedWorkers();
    }
}

/**
 * Get initials from name
 */
function getInitials(name) {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
}

/**
 * Show toast notification
 * @param {string} message - Message to display
 * @param {string} type - Type of toast: 'success', 'error', 'info'
 */
function showToast(message, type = 'success') {
    const existingToast = document.querySelector('.toast');
    if (existingToast) existingToast.remove();
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${message}</span><button class="toast-close">&times;</button>`;
    document.body.appendChild(toast);
    
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
    
    toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
}

// Add event listener for confirm delete button
document.addEventListener('DOMContentLoaded', function() {
    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    if (confirmDeleteBtn) {
        confirmDeleteBtn.addEventListener('click', confirmDeleteTask);
    }
});
