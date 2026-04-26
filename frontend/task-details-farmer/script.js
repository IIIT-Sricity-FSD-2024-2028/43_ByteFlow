document.addEventListener('DOMContentLoaded', async function() {
    const params = new URLSearchParams(window.location.search);
    const taskId = params.get('id');

    if (taskId) {
        await loadTask(taskId);
        setupWebSocket(taskId);
    } else {
        document.getElementById('taskTitle').textContent = 'Task not found';
    }

    async function loadTask(id) {
        try {
            const task = await api.getTask(id);
            if (!task) {
                document.getElementById('taskTitle').textContent = 'Task not found';
                return;
            }
            populateTask(task);
        } catch (error) {
            console.error('Failed to load task:', error);
            document.getElementById('taskTitle').textContent = 'Failed to load task';
        }
    }

    function populateTask(task) {
        document.getElementById('taskTitle').textContent = task.title || task.taskName || 'Untitled Task';
        document.getElementById('taskDescription').textContent = task.description || task.detailedDescription || task.shortDesc || '';
        
        const statusBadge = document.getElementById('taskStatusBadge');
        statusBadge.textContent = formatStatus(task.status);
        statusBadge.className = `badge badge-${task.status === 'completed' ? 'completed' : task.status === 'in-progress' ? 'in-progress' : 'pending'}`;
        
        const priorityBadge = document.getElementById('taskPriorityBadge');
        const priority = (task.priority || 'medium').toUpperCase();
        priorityBadge.textContent = priority;
        priorityBadge.className = `badge badge-${task.priority || 'medium'}`;
        
        document.getElementById('taskArea').textContent = task.fieldSize || '-';
        document.getElementById('taskWorkers').textContent = `${task.currentWorkers || 0}/${task.totalWorkers || 1}`;
        document.getElementById('taskDeadline').textContent = task.deadlineTime || task.deadline || '-';
        document.getElementById('taskLocation').textContent = task.location || '-';
        document.getElementById('taskDetailDesc').textContent = task.detailedDescription || task.description || 'No description';
        
        const equipmentContainer = document.getElementById('taskEquipment');
        if (task.equipment && task.equipment.length > 0) {
            equipmentContainer.innerHTML = task.equipment.map(eq => `<span class="equipment-tag">${eq}</span>`).join('');
        } else {
            equipmentContainer.innerHTML = '<span class="equipment-tag">Manual</span>';
        }
        
        const progress = task.progress || 0;
        document.getElementById('taskProgress').textContent = `${progress}%`;
        document.getElementById('taskProgressBar').style.width = `${progress}%`;
    }

    function formatStatus(status) {
        const map = { 'pending': 'Pending', 'in-progress': 'In Progress', 'completed': 'Completed' };
        return map[status] || 'Pending';
    }

    function setupWebSocket(taskId) {
        const userRole = localStorage.getItem('userRole') || 'Farmer';
        const userId = parseInt(localStorage.getItem('userId'));
        api.registerSocket(userRole, userId);
        
        api.on('tasks:change', async (data) => {
            if (data.data && data.data.id === parseInt(taskId)) {
                await loadTask(taskId);
            }
        });
    }

    const saveNoteBtn = document.querySelector('.save-note-btn');
    if (saveNoteBtn) {
        saveNoteBtn.addEventListener('click', function() {
            const noteText = document.querySelector('.notes-textarea').value;
            if (noteText.trim()) {
                saveNoteBtn.textContent = 'Saved!';
                saveNoteBtn.style.background = '#256327';
                setTimeout(() => {
                    saveNoteBtn.textContent = 'Save Note';
                    saveNoteBtn.style.background = '';
                }, 1500);
            }
        });
    }
    
    const assignWorkersBtn = document.querySelector('.assign-workers-btn');
    if (assignWorkersBtn) {
        assignWorkersBtn.addEventListener('click', function() {
            alert('Worker assignment modal would open here');
        });
    }
});