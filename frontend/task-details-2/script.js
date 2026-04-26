// Task Details Page - Dynamic Loading from API

let currentTask = null;

async function loadTaskDetails() {
    const params = new URLSearchParams(window.location.search);
    const taskId = params.get('id');

    if (!taskId) {
        console.warn('No task ID specified, showing static content');
        return;
    }

    try {
        currentTask = await api.getTask(parseInt(taskId));
        if (!currentTask) {
            console.warn('Task not found');
            return;
        }

        updateTaskDisplay(currentTask);
        setupEventListeners(currentTask);

        // WebSocket for real-time updates
        api.on('tasks:change', ({ action, data }) => {
            if (data.id === currentTask.id || (data && data.id === currentTask.id)) {
                loadTaskDetails();
            }
        });
        api.registerSocket('Farmer');

    } catch (error) {
        console.error('Failed to load task:', error);
    }
}

function updateTaskDisplay(task) {
    // Update header
    const pageTitle = document.querySelector('.page-title');
    const pageSubtitle = document.querySelector('.page-subtitle');
    const headerBadges = document.querySelector('.header-badges');

    if (pageTitle) pageTitle.textContent = task.title || 'Untitled Task';
    if (pageSubtitle) pageSubtitle.textContent = task.description || '';

    if (headerBadges) {
        const statusBadge = headerBadges.querySelector('[class*="badge-in-progress"], [class*="badge-pending"], [class*="badge-completed"]');
        const priorityBadge = headerBadges.querySelector('[class*="badge-high"], [class*="badge-medium"], [class*="badge-low"]');

        if (statusBadge) {
            statusBadge.className = `badge badge-${task.status || 'pending'}`;
            statusBadge.textContent = formatStatus(task.status);
        }

        if (priorityBadge) {
            priorityBadge.className = `badge badge-${task.priority || 'medium'}`;
            priorityBadge.textContent = capitalizeFirst(task.priority);
        }
    }

    // Update overview cards
    const overviewCards = document.querySelectorAll('.overview-card');
    if (overviewCards.length >= 3) {
        if (overviewCards[0].querySelector('.overview-value')) {
            overviewCards[0].querySelector('.overview-value').textContent = formatStatus(task.status);
        }
        if (overviewCards[1].querySelector('.overview-value')) {
            overviewCards[1].querySelector('.overview-value').textContent = capitalizeFirst(task.priority);
        }
        if (overviewCards[2].querySelector('.overview-value')) {
            overviewCards[2].querySelector('.overview-value').textContent = task.deadline
                ? new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                : 'Not set';
        }
    }

    // Update task details
    const detailValues = document.querySelectorAll('.detail-value');
    if (detailValues.length > 0) {
        const locationEl = document.querySelector('.detail-item .detail-value');
        if (locationEl) locationEl.textContent = task.location || 'Not specified';
    }

    const descriptionEl = document.querySelector('.detail-description');
    if (descriptionEl) descriptionEl.textContent = task.detailedDescription || task.description || 'No description';

    // Update equipment tags
    const equipmentContainer = document.querySelector('.equipment-tags');
    if (equipmentContainer && task.equipment && task.equipment.length > 0) {
        equipmentContainer.innerHTML = task.equipment.map(e =>
            `<span class="equipment-tag">${escapeHtml(e)}</span>`
        ).join('');
    }

    // Update info list
    const infoValues = document.querySelectorAll('.info-value');
    if (infoValues.length >= 4) {
        if (infoValues[0]) infoValues[0].textContent = task.createdAt
            ? new Date(task.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            : 'Not set';
        if (infoValues[2]) infoValues[2].textContent = task.duration ? `${task.duration} hours` : 'Not set';
        if (infoValues[3]) infoValues[3].textContent = task.fieldSize ? `${task.fieldSize} acres` : 'Not set';
    }
}

function setupEventListeners(task) {
    const saveNoteBtn = document.querySelector('.save-note-btn');
    if (saveNoteBtn) {
        saveNoteBtn.addEventListener('click', async function() {
            const noteText = document.querySelector('.notes-textarea')?.value;
            if (noteText && noteText.trim()) {
                try {
                    await api.updateTask(task.id, { notes: noteText.trim() });
                    saveNoteBtn.textContent = 'Saved!';
                    saveNoteBtn.style.background = '#256327';
                    setTimeout(() => {
                        saveNoteBtn.textContent = 'Save Note';
                        saveNoteBtn.style.background = '';
                    }, 1500);
                } catch (error) {
                    console.error('Failed to save note:', error);
                    alert('Failed to save note');
                }
            }
        });
    }

    const assignWorkersBtn = document.querySelector('.assign-workers-btn');
    if (assignWorkersBtn) {
        assignWorkersBtn.addEventListener('click', function() {
            alert('Worker assignment modal would open here');
        });
    }
}

function formatStatus(status) {
    if (!status) return 'Pending';
    const statusMap = {
        'pending': 'Pending',
        'in-progress': 'In Progress',
        'completed': 'Completed',
        'cancelled': 'Cancelled'
    };
    return statusMap[status] || capitalizeFirst(status);
}

function capitalizeFirst(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

document.addEventListener('DOMContentLoaded', async function() {
    await loadTaskDetails();

    // Refresh every 30 seconds
    setInterval(loadTaskDetails, 30000);
});