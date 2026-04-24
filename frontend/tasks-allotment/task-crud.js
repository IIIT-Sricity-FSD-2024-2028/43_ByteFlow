/**
 * Task Management CRUD System
 * Uses localStorage to simulate a database
 */

// ============================================================================
// DATA HANDLING - LocalStorage Functions
// ============================================================================

/**
 * Get all tasks from localStorage
 * @returns {Array} Array of task objects
 */
function getTasks() {
    const tasksJson = localStorage.getItem('tasks');
    return tasksJson ? JSON.parse(tasksJson) : [];
}

/**
 * Save tasks array to localStorage
 * @param {Array} tasks - Array of task objects
 */
function saveTasks(tasks) {
    localStorage.setItem('tasks', JSON.stringify(tasks));
}

/**
 * Initialize with sample data if localStorage is empty
 */
function initializeSampleData() {
    const sampleTasks = [
        {
            id: 1711977600000,
            title: "Plow Field A - Wheat Preparation",
            shortDesc: "Prepare field for wheat sowing using disc plough",
            status: "in-progress",
            priority: "high",
            fieldLocation: "Field A, Section 2",
            detailedDesc: "Use disc plough to prepare soil for wheat sowing. Ensure proper depth and soil turn.",
            equipment: "Tractor, Disc Plough",
            distance: 5,
            fieldSize: 10,
            deadlineDate: "2026-04-02",
            deadlineTime: "18:00",
            duration: 8,
            assignedWorkers: ["Ramu", "Suraj"],
            currentWorkers: 2,
            totalWorkers: 3,
            createdAt: "2026-03-28T10:00:00Z"
        },
        {
            id: 1712064000000,
            title: "Irrigation System Check",
            shortDesc: "Inspect drip irrigation system in Field B",
            status: "pending",
            priority: "medium",
            fieldLocation: "Field B, Section 1",
            detailedDesc: "Check all drip lines for leaks and blockages.",
            equipment: "Leak detector, Repair kit",
            distance: 3,
            fieldSize: 8,
            deadlineDate: "2026-04-05",
            deadlineTime: "12:00",
            duration: 4,
            assignedWorkers: ["Mohan"],
            currentWorkers: 1,
            totalWorkers: 2,
            createdAt: "2026-03-29T14:30:00Z"
        },
        {
            id: 1712150400000,
            title: "Fertilizer Application",
            shortDesc: "Apply urea fertilizer to wheat crop",
            status: "completed",
            priority: "high",
            fieldLocation: "Field C, Section 1",
            detailedDesc: "Apply urea at 100 kg/acre rate.",
            equipment: "Fertilizer spreader",
            distance: 2,
            fieldSize: 15,
            deadlineDate: "2026-03-25",
            deadlineTime: "10:00",
            duration: 6,
            assignedWorkers: ["Ramu", "Mohan"],
            currentWorkers: 2,
            totalWorkers: 2,
            createdAt: "2026-03-20T09:00:00Z"
        },
        {
            id: 1712236800000,
            title: "Pest Control Spray",
            shortDesc: "Spray pesticides on rice fields",
            status: "in-progress",
            priority: "medium",
            fieldLocation: "Field D, Section 1",
            detailedDesc: "Apply pesticide mix for pest control.",
            equipment: "Sprayer, Pesticides",
            distance: 4,
            fieldSize: 12,
            deadlineDate: "2026-04-08",
            deadlineTime: "08:00",
            duration: 5,
            assignedWorkers: ["Suraj", "Mohan"],
            currentWorkers: 2,
            totalWorkers: 2,
            createdAt: "2026-03-25T11:00:00Z"
        }
    ];
    
    saveTasks(sampleTasks);
}

// ============================================================================
// CREATE - Add New Task
// ============================================================================

/**
 * Create a new task from form inputs
 */
function createTask() {
    const taskTitle = document.getElementById('taskTitle').value.trim();
    const shortDesc = document.getElementById('shortDesc').value.trim();
    const status = document.getElementById('status').value;
    const priority = document.getElementById('priority').value;
    const fieldLocation = document.getElementById('fieldLocation').value.trim();
    const detailedDesc = document.getElementById('detailedDesc').value.trim();
    const equipment = document.getElementById('equipment').value.trim();
    const distance = document.getElementById('distance').value;
    const fieldSize = document.getElementById('fieldSize').value;
    const deadlineDate = document.getElementById('deadlineDate').value;
    const deadlineTime = document.getElementById('deadlineTime').value;
    const duration = document.getElementById('duration').value;
    const currentWorkers = document.getElementById('currentWorkers').value;
    const totalWorkers = document.getElementById('totalWorkers').value;
    const assignedWorkers = currentTaskWorkers;

    // Validation
    if (!taskTitle) {
        alert('Task title is required!');
        return false;
    }
    if (!shortDesc) {
        alert('Short description is required!');
        return false;
    }

    // Get existing tasks
    const tasks = getTasks();

    // Create new task object with unique ID
    const newTask = {
        id: Date.now(),
        title: taskTitle,
        shortDesc: shortDesc,
        status: status,
        priority: priority,
        fieldLocation: fieldLocation,
        detailedDesc: detailedDesc,
        equipment: equipment,
        distance: distance,
        fieldSize: fieldSize,
        deadlineDate: deadlineDate,
        deadlineTime: deadlineTime,
        duration: duration,
        assignedWorkers: assignedWorkers,
        currentWorkers: currentWorkers || 0,
        totalWorkers: totalWorkers || 1,
        createdAt: new Date().toISOString()
    };

    // Add to tasks array
    tasks.push(newTask);

    // Save to localStorage
    saveTasks(tasks);

    // Clear form and refresh UI
    clearForm();
    renderTasks();
    
    alert('Task created successfully!');
    return true;
}

// ============================================================================
// READ - Display Tasks
// ============================================================================

/**
 * Render all tasks from localStorage to the page
 */
function renderTasks() {
    const tasksGrid = document.getElementById('tasksGrid');
    if (!tasksGrid) {
        console.error('Tasks grid container not found!');
        return;
    }

    const tasks = getTasks();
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

    // Format deadline
    let deadlineText = 'No deadline';
    if (task.deadlineDate) {
        const date = new Date(task.deadlineDate);
        deadlineText = `Due: ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        if (task.deadlineTime) {
            deadlineText += `, ${task.deadlineTime}`;
        }
    }

    // Generate worker tags
    let workerTags = '';
    if (task.assignedWorkers && task.assignedWorkers.length > 0) {
        workerTags = task.assignedWorkers.map(worker => 
            `<span class="worker-tag">${escapeHtml(worker)}</span>`
        ).join('');
    } else {
        workerTags = '<span class="worker-tag">Unassigned</span>';
    }

    div.innerHTML = `
        <div class="task-header">
            <div class="task-info">
                <h3>${escapeHtml(task.title)}</h3>
                <p>${escapeHtml(task.shortDesc)}</p>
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
                ${task.fieldLocation || 'No location specified'}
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
function editTask(id) {
    const tasks = getTasks();
    const task = tasks.find(t => t.id === id);

    if (!task) {
        alert('Task not found!');
        return;
    }

    // Open modal
    const taskModal = document.getElementById('taskModal');
    const modalTitle = document.querySelector('.header-title h2');
    const submitBtn = document.getElementById('submitBtn');
    
    taskModal.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Update modal title and button
    if (modalTitle) modalTitle.textContent = 'Edit Task';
    if (submitBtn) submitBtn.textContent = 'Update Task';

    // Pre-fill form with task data
    document.getElementById('taskTitle').value = task.title || '';
    document.getElementById('shortDesc').value = task.shortDesc || '';
    document.getElementById('status').value = task.status || 'pending';
    document.getElementById('priority').value = task.priority || 'low';
    document.getElementById('fieldLocation').value = task.fieldLocation || '';
    document.getElementById('detailedDesc').value = task.detailedDesc || '';
    document.getElementById('equipment').value = task.equipment || '';
    document.getElementById('distance').value = task.distance || '';
    document.getElementById('fieldSize').value = task.fieldSize || '';
    document.getElementById('deadlineDate').value = task.deadlineDate || '';
    document.getElementById('deadlineTime').value = task.deadlineTime || '';
    document.getElementById('duration').value = task.duration || '';
    document.getElementById('currentWorkers').value = task.currentWorkers || '';
    document.getElementById('totalWorkers').value = task.totalWorkers || '';

    // Set current workers for the edit mode
    currentTaskWorkers = task.assignedWorkers ? [...task.assignedWorkers] : [];
    renderAssignedWorkers();

    // Store the editing task ID
    window.editingTaskId = id;
}

/**
 * Update an existing task in localStorage
 * @param {number} id - Task ID
 */
function updateTask(id) {
    const tasks = getTasks();
    const taskIndex = tasks.findIndex(t => t.id === id);

    if (taskIndex === -1) {
        alert('Task not found!');
        return;
    }

    // Get form values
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

    // Update task object
    tasks[taskIndex] = {
        ...tasks[taskIndex],
        title: taskTitle,
        shortDesc: shortDesc,
        status: document.getElementById('status').value,
        priority: document.getElementById('priority').value,
        fieldLocation: document.getElementById('fieldLocation').value.trim(),
        detailedDesc: document.getElementById('detailedDesc').value.trim(),
        equipment: document.getElementById('equipment').value.trim(),
        distance: document.getElementById('distance').value,
        fieldSize: document.getElementById('fieldSize').value,
        deadlineDate: document.getElementById('deadlineDate').value,
        deadlineTime: document.getElementById('deadlineTime').value,
        duration: document.getElementById('duration').value,
        assignedWorkers: currentTaskWorkers,
        currentWorkers: document.getElementById('currentWorkers').value,
        totalWorkers: document.getElementById('totalWorkers').value,
        updatedAt: new Date().toISOString()
    };

    // Save to localStorage
    saveTasks(tasks);

    // Clear form and refresh UI
    resetModalState();
    clearForm();
    renderTasks();

    alert('Task updated successfully!');
}

/**
 * View task details (read-only)
 * @param {number} id - Task ID
 */
function viewTask(id) {
    const tasks = getTasks();
    const task = tasks.find(t => t.id === id);

    if (!task) {
        alert('Task not found!');
        return;
    }

    // Open modal in view mode (reuse edit function with view-only display)
    const taskModal = document.getElementById('taskModal');
    taskModal.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Pre-fill form with task data (read-only)
    document.getElementById('taskTitle').value = task.title || '';
    document.getElementById('shortDesc').value = task.shortDesc || '';
    document.getElementById('status').value = task.status || 'pending';
    document.getElementById('priority').value = task.priority || 'low';
    document.getElementById('fieldLocation').value = task.fieldLocation || '';
    document.getElementById('detailedDesc').value = task.detailedDesc || '';
    document.getElementById('equipment').value = task.equipment || '';
    document.getElementById('distance').value = task.distance || '';
    document.getElementById('fieldSize').value = task.fieldSize || '';
    document.getElementById('deadlineDate').value = task.deadlineDate || '';
    document.getElementById('deadlineTime').value = task.deadlineTime || '';
    document.getElementById('duration').value = task.duration || '';
    document.getElementById('currentWorkers').value = task.currentWorkers || '';
    document.getElementById('totalWorkers').value = task.totalWorkers || '';

    // Make fields readonly
    const inputs = document.querySelectorAll('#taskModal input, #taskModal select, #taskModal textarea');
    inputs.forEach(input => input.readOnly = true);

    // Update button to close modal
    const submitBtn = document.getElementById('submitBtn');
    submitBtn.textContent = 'Close';
    submitBtn.setAttribute('data-view-mode', 'true');

    // Set workers for display (read-only)
    currentTaskWorkers = task.assignedWorkers ? [...task.assignedWorkers] : [];
    renderAssignedWorkers();

    // Hide assign workers button in view mode
    const assignBtn = document.getElementById('assignWorkersBtn');
    if (assignBtn) assignBtn.style.display = 'none';
}

/**
 * Close modal handler
 */
function closeModalHandler() {
    const taskModal = document.getElementById('taskModal');
    const modalTitle = document.querySelector('.header-title h2');
    const submitBtn = document.getElementById('submitBtn');

    taskModal.classList.remove('active');
    document.body.style.overflow = '';

    if (modalTitle) modalTitle.textContent = 'Create New Task';
    if (submitBtn) {
        submitBtn.textContent = 'Create Task';
        submitBtn.removeAttribute('data-view-mode');
    }

    // Reset workers
    currentTaskWorkers = [];
    renderAssignedWorkers();
    
    // Show assign button again
    const assignBtn = document.getElementById('assignWorkersBtn');
    if (assignBtn) assignBtn.style.display = 'inline-block';

    window.editingTaskId = null;
}

// ============================================================================
// DELETE - Remove Task
// ============================================================================

/**
 * Delete a task from localStorage
 * @param {number} id - Task ID
 */
function deleteTask(id) {
    const tasks = getTasks();
    const task = tasks.find(t => t.id === id);

    if (!task) {
        alert('Task not found!');
        return;
    }

    // Confirm deletion
    const confirmDelete = confirm(`Are you sure you want to delete "${task.title}"?`);
    if (!confirmDelete) return;

    // Filter out the task
    const updatedTasks = tasks.filter(t => t.id !== id);

    // Save to localStorage
    saveTasks(updatedTasks);

    // Refresh UI
    renderTasks();

    alert('Task deleted successfully!');
}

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

/**
 * Close modal handler
 */
function closeModalHandler() {
    resetModalState();
    clearForm();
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
// EVENT LISTENERS & INITIALIZATION
// ============================================================================

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Initialize sample data if empty
    if (getTasks().length === 0) {
        initializeSampleData();
    }

    // Render tasks on page load
    renderTasks();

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
window.saveTasks = saveTasks;
window.openWorkerSelectionModal = openWorkerSelectionModal;
window.selectWorker = selectWorker;
window.removeWorker = removeWorker;

// ============================================================================
// WORKER SELECTION MODAL
// ============================================================================

// Available workers list
const availableWorkers = [
    { id: 1, name: "Rajesh Kumar", role: "Supervisor" },
    { id: 2, name: "Priya Singh", role: "Worker" },
    { id: 3, name: "Amit Patel", role: "Worker" },
    { id: 4, name: "Vikram Reddy", role: "Technician" },
    { id: 5, name: "Sunita Devi", role: "Worker" },
    { id: 6, name: "Ramu Pandu", role: "Worker" },
    { id: 7, name: "Suraj Patel", role: "Worker" },
    { id: 8, name: "Mohan Singh", role: "Worker" }
];

// Current selected workers for this task
let currentTaskWorkers = [];

/**
 * Open worker selection modal
 */
function openWorkerSelectionModal() {
    // Get current task's workers if editing
    if (window.editingTaskId) {
        const tasks = getTasks();
        const task = tasks.find(t => t.id === window.editingTaskId);
        currentTaskWorkers = task && task.assignedWorkers ? [...task.assignedWorkers] : [];
    } else {
        currentTaskWorkers = [];
    }

    // Create modal if not exists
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
        const isSelected = currentTaskWorkers.includes(worker.name);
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

    const index = currentTaskWorkers.indexOf(worker.name);
    if (index > -1) {
        currentTaskWorkers.splice(index, 1);
    } else {
        currentTaskWorkers.push(worker.name);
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

        container.innerHTML = currentTaskWorkers.map(workerName => `
            <div class="assigned-worker-tag">
                <span>${workerName}</span>
                <button type="button" class="remove-worker" onclick="removeWorker('${workerName}')">×</button>
            </div>
        `).join('');
    }
}

/**
 * Remove a worker from selection
 */
function removeWorker(workerName) {
    const index = currentTaskWorkers.indexOf(workerName);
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
