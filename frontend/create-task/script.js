/**
 * Create Task Page - API Integration
 */

document.addEventListener('DOMContentLoaded', function() {
    const userRole = localStorage.getItem('userRole') || 'Supervisor';
    api.registerSocket(userRole);
    
    // Form submission
    const form = document.getElementById('taskForm');
    const submitBtn = document.getElementById('submitBtn');
    const cancelBtn = document.querySelector('.cancel-btn');

    if (submitBtn) {
        submitBtn.addEventListener('click', function(e) {
            e.preventDefault();
            createTask();
        });
    }

    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            createTask();
        });
    }

    // Create task function
    async function createTask() {
        const taskTitle = document.getElementById('taskTitle').value.trim();
        const shortDesc = document.getElementById('shortDesc').value.trim();
        
        const newTask = {
            title: taskTitle,
            description: shortDesc,
            status: document.getElementById('status').value,
            priority: document.getElementById('priority').value,
            detailedDescription: document.getElementById('detailedDesc').value.trim(),
            equipment: document.getElementById('equipment').value.trim() ? [document.getElementById('equipment').value.trim()] : [],
            distance: document.getElementById('distance').value,
            fieldSize: document.getElementById('fieldSize').value,
            deadline: document.getElementById('deadlineDate').value,
            deadlineTime: document.getElementById('deadlineTime').value,
            duration: document.getElementById('duration').value,
            totalWorkers: parseInt(document.getElementById('totalWorkers').value, 10) || 1,
            assignedWorkers: window.currentTaskWorkers || []
        };

        try {
            await api.createTask(newTask);
            await dialog.success('Task created successfully!', { title: 'Success' });
            window.location.href = '../tasks-allotment/index.html';
        } catch (error) {
            await dialog.error('Failed to create task: ' + error.message, { title: 'Error' });
        }
    }

    // Cancel button
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            window.location.href = '../tasks-allotment/index.html';
        });
    }

    // Add button functionality for equipment
    const addBtn = document.querySelector('.add-btn');
    if (addBtn) {
        addBtn.addEventListener('click', function() {
            const input = document.getElementById('equipment');
            if (input.value.trim()) {
                await dialog.info('Equipment added: ' + input.value, { title: 'Added' });
                input.value = '';
            }
        });
    }

    // Assign workers button
    const assignBtn = document.getElementById('assignWorkersBtn') || document.querySelector('.assign-workers-btn');
    const assignModalOverlay = document.getElementById('assignModalOverlay');
    const assignWorkersList = document.getElementById('assignWorkersListModal');
    const assignModalDone = document.getElementById('assignModalDone');
    const assignModalCancel = document.getElementById('assignModalCancel');
    const assignModalClose = document.getElementById('assignModalClose');

    let allWorkers = [];
    const selectedWorkerIds = new Set((window.currentTaskWorkers || []).map(id => Number(id)));
    window.currentTaskWorkers = [...selectedWorkerIds];

    function renderAssignedWorkersPanel() {
        const panel = document.getElementById('assignedWorkersPanel');
        const emptyText = document.getElementById('assignedWorkersEmpty');
        const listEl = document.getElementById('assignedWorkersList');
        if (!panel) return;

        const selected = allWorkers.filter(w => selectedWorkerIds.has(Number(w.id)));
        if (selected.length === 0) {
            if (emptyText) emptyText.style.display = '';
            if (listEl) listEl.style.display = 'none';
            return;
        }

        if (emptyText) emptyText.style.display = 'none';
        if (listEl) {
            listEl.style.display = 'flex';
            listEl.innerHTML = selected.map(w => {
                const name = w.name || `${w.firstName || ''} ${w.lastName || ''}`.trim() || 'Worker';
                return `<span class="assigned-worker-chip">${escapeHtml(name)}</span>`;
            }).join('');
        }
    }

    function renderAssignWorkersModal() {
        if (!assignWorkersList) return;
        if (allWorkers.length === 0) {
            assignWorkersList.innerHTML = `
                <div class="assign-modal-empty">
                    <p>No workers found.</p>
                    <p class="assign-modal-empty-hint">Add workers from Worker Management before assigning tasks.</p>
                </div>`;
            return;
        }

        assignWorkersList.innerHTML = allWorkers.map(w => {
            const name = w.name || `${w.firstName || ''} ${w.lastName || ''}`.trim() || 'Worker';
            const checked = selectedWorkerIds.has(Number(w.id)) ? 'checked' : '';
            return `
                <label class="assign-worker-option">
                    <input type="checkbox" value="${Number(w.id)}" ${checked}>
                    <span class="assign-worker-avatar">${escapeHtml((name.charAt(0) || 'W').toUpperCase())}</span>
                    <span class="assign-worker-name">${escapeHtml(name)}</span>
                    <span class="assign-worker-field">${escapeHtml(w.field || '')}</span>
                </label>`;
        }).join('');
    }

    async function openAssignWorkersModal() {
        if (!assignModalOverlay) return;
        assignModalOverlay.classList.add('active');
        if (assignWorkersList) assignWorkersList.innerHTML = '<div class="assign-modal-loading">Loading your workers...</div>';

        try {
            const workers = await api.getUsersByRole('Worker');
            allWorkers = Array.isArray(workers) ? workers : [];
        } catch (error) {
            console.error('Failed to fetch workers:', error);
            allWorkers = [];
            if (assignWorkersList) assignWorkersList.innerHTML = `
                <div class="assign-modal-empty">
                    <p>Failed to load workers.</p>
                    <p class="assign-modal-empty-hint">${escapeHtml(error.message || 'Please try again.')}</p>
                </div>`;
            return;
        }
        renderAssignWorkersModal();
    }

    function closeAssignWorkersModal() {
        if (assignModalOverlay) assignModalOverlay.classList.remove('active');
    }

    if (assignBtn) {
        assignBtn.addEventListener('click', function() {
            openAssignWorkersModal();
        });
    }

    if (assignModalDone) {
        assignModalDone.addEventListener('click', function() {
            const checked = assignWorkersList ? assignWorkersList.querySelectorAll('input[type="checkbox"]:checked') : [];
            selectedWorkerIds.clear();
            checked.forEach(cb => selectedWorkerIds.add(Number(cb.value)));
            window.currentTaskWorkers = [...selectedWorkerIds];
            renderAssignedWorkersPanel();
            closeAssignWorkersModal();
        });
    }

    if (assignModalCancel) {
        assignModalCancel.addEventListener('click', closeAssignWorkersModal);
    }

    if (assignModalClose) {
        assignModalClose.addEventListener('click', closeAssignWorkersModal);
    }

    if (assignModalOverlay) {
        assignModalOverlay.addEventListener('click', function(e) {
            if (e.target === assignModalOverlay) closeAssignWorkersModal();
        });
    }

    function escapeHtml(str) {
        return String(str ?? '').replace(/[&<>"']/g, function(c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    renderAssignedWorkersPanel();
});
