document.addEventListener('DOMContentLoaded', async function() {
    const backBtn = document.getElementById('backBtn');
    const backToListBtn = document.getElementById('backToListBtn');

    function goBack() {
        window.location.href = '../../index.html';
    }

    if (backBtn) backBtn.addEventListener('click', goBack);
    if (backToListBtn) backToListBtn.addEventListener('click', goBack);

    const params = new URLSearchParams(window.location.search);
    const taskId = params.get('id');

    if (taskId) {
        await loadTask(taskId);
    } else {
        showNotFound();
    }

    async function loadTask(id) {
        try {
            const task = await api.getTask(id);
            if (!task) {
                showNotFound();
                return;
            }
            populateTask(task);
        } catch (error) {
            console.error('Failed to load task:', error);
            showNotFound();
        }
    }

    function populateTask(task) {
        const titleEl = document.getElementById('taskTitle');
        const priorityEl = document.getElementById('taskPriority');
        const statusEl = document.getElementById('taskStatus');
        const descEl = document.getElementById('taskDesc');
        const deadlineEl = document.getElementById('taskDeadline');
        const locationEl = document.getElementById('taskLocation');
        const assignedByEl = document.getElementById('taskAssignedBy');
        const durationEl = document.getElementById('taskDuration');

        if (titleEl) titleEl.textContent = task.title || task.taskName || 'Untitled Task';
        
        if (priorityEl) {
            const priority = (task.priority || 'medium').toUpperCase();
            priorityEl.textContent = priority;
            priorityEl.className = 'priority-badge ' + (task.priority || 'medium');
        }
        
        if (statusEl) {
            const status = formatStatus(task.status);
            statusEl.textContent = status;
            statusEl.className = 'status-badge ' + (task.status || 'pending');
        }
        
        if (descEl) descEl.textContent = task.description || task.detailedDescription || task.shortDesc || '';
        if (deadlineEl) deadlineEl.textContent = task.deadlineTime || task.deadline || '-';
        if (locationEl) locationEl.textContent = task.location || '-';
        if (assignedByEl) assignedByEl.textContent = task.createdBy ? `User #${task.createdBy}` : '-';
        if (durationEl) durationEl.textContent = task.duration || '-';

        const progressEl = document.getElementById('taskProgress');
        const progressTextEl = document.getElementById('taskProgressText');
        const progress = task.progress || 0;
        if (progressEl) progressEl.style.width = progress + '%';
        if (progressTextEl) progressTextEl.textContent = progress + '% complete';

        const equipContainer = document.getElementById('taskEquipment');
        if (equipContainer) {
            equipContainer.innerHTML = '';
            const equipment = task.equipment || [];
            if (equipment.length > 0) {
                equipment.forEach(function(item) {
                    const chip = document.createElement('span');
                    chip.className = 'chip';
                    chip.textContent = item;
                    equipContainer.appendChild(chip);
                });
            } else {
                equipContainer.innerHTML = '<span class="chip">Manual</span>';
            }
        }

        document.title = (task.title || 'Task') + ' - Details';
    }

    function showNotFound() {
        const titleEl = document.getElementById('taskTitle');
        if (titleEl) titleEl.textContent = 'Task not found';
    }

    function formatStatus(status) {
        const map = { 'pending': 'Pending', 'in-progress': 'In Progress', 'completed': 'Completed' };
        return map[status] || 'Pending';
    }

    const userRole = localStorage.getItem('userRole') || 'Worker';
    const userId = parseInt(localStorage.getItem('userId'));
    api.registerSocket(userRole, userId);

    api.on('tasks:change', async (data) => {
        if (data.data && taskId && data.data.id === parseInt(taskId)) {
            await loadTask(taskId);
        }
    });
});