// Edit Task Page JavaScript
let taskId = null;

async function loadTask() {
    const params = new URLSearchParams(window.location.search);
    taskId = params.get('id');

    if (!taskId) {
        await dialog.error('No task specified', { title: 'Error' });
        window.location.href = '../tasks-allotment/index.html';
        return;
    }

    try {
        const task = await api.getTask(parseInt(taskId));
        if (!task) {
            await dialog.error('Task not found', { title: 'Error' });
            window.location.href = '../tasks-allotment/index.html';
            return;
        }

        document.getElementById('taskTitle').value = task.title || '';
        document.getElementById('shortDesc').value = task.description || '';
        document.getElementById('status').value = task.status || 'pending';
        document.getElementById('priority').value = task.priority || 'low';
        document.getElementById('detailedDesc').value = task.detailedDescription || '';
        document.getElementById('equipment').value = (task.equipment || []).join(', ');
        document.getElementById('distance').value = task.distance || '';
        document.getElementById('fieldSize').value = task.fieldSize || '';
        document.getElementById('deadlineDate').value = task.deadline || '';
        document.getElementById('deadlineTime').value = task.dealLineTime || '';
        document.getElementById('duration').value = task.duration || '';
        document.getElementById('currentWorkers').value = task.currentWorkers || '';
        document.getElementById('totalWorkers').value = task.totalWorkers || '';
    } catch (error) {
        console.error('Failed to load task:', error);
        await dialog.error('Failed to load task details', { title: 'Error' });
        window.location.href = '../tasks-allotment/index.html';
    }
}

async function saveTask() {
    if (!taskId) {
        await dialog.error('No task loaded', { title: 'Error' });
        return;
    }

    const taskData = {
        title: document.getElementById('taskTitle').value,
        description: document.getElementById('shortDesc').value,
        status: document.getElementById('status').value,
        priority: document.getElementById('priority').value,
        detailedDescription: document.getElementById('detailedDesc').value,
        equipment: document.getElementById('equipment').value.split(',').map(e => e.trim()).filter(e => e),
        distance: document.getElementById('distance').value,
        deadline: document.getElementById('deadlineDate').value,
        deadlineTime: document.getElementById('deadlineTime').value,
        duration: document.getElementById('duration').value,
        fieldSize: document.getElementById('fieldSize').value,
        currentWorkers: parseInt(document.getElementById('currentWorkers').value) || 0,
        totalWorkers: parseInt(document.getElementById('totalWorkers').value) || 1
    };

    try {
        await api.updateTask(parseInt(taskId), taskData);

        const submitBtn = document.querySelector('.submit-btn');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Saved!';
        submitBtn.style.background = '#256327';

        setTimeout(() => {
            submitBtn.textContent = originalText;
            submitBtn.style.background = '';
            window.location.href = '../tasks-allotment/index.html';
        }, 1500);
    } catch (error) {
        console.error('Failed to save task:', error);
        await dialog.error('Failed to save task. Please try again.', { title: 'Error' });
    }
}

async function deleteTask() {
    if (!taskId) return;

    const confirmed = await dialog.confirm('Are you sure you want to delete this task? This action cannot be undone.', {
        title: 'Delete Task',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        destructive: true
    });
    if (!confirmed) return;
    try {
        await api.deleteTask(parseInt(taskId));
        window.location.href = '../tasks-allotment/index.html';
    } catch (error) {
        console.error('Failed to delete task:', error);
        await dialog.error('Failed to delete task. Please try again.', { title: 'Error' });
    }
}

document.addEventListener('DOMContentLoaded', async function() {
    api.registerSocket('Supervisor');
    
    api.on('tasks:change', async (data) => {
        if (data.data.id === parseInt(taskId)) {
            await loadTask();
        }
    });
    
    await loadTask();

    const addBtn = document.querySelector('.add-btn');
    if (addBtn) {
        addBtn.addEventListener('click', function() {
            const input = document.getElementById('equipment');
            if (input.value.trim()) {
                const tagsContainer = document.querySelector('.equipment-tags');
                const newTag = document.createElement('span');
                newTag.className = 'equipment-tag';
                newTag.innerHTML = `${input.value} <span class="tag-remove">×</span>`;
                tagsContainer.appendChild(newTag);

                newTag.querySelector('.tag-remove').addEventListener('click', function() {
                    newTag.remove();
                });

                input.value = '';
            }
        });
    }

    const removeBtns = document.querySelectorAll('.remove-btn');
    removeBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            this.closest('.worker-item').remove();
        });
    });

    const assignBtn = document.querySelector('.assign-workers-btn');
    if (assignBtn) {
        assignBtn.addEventListener('click', function() {
            await dialog.info('Worker assignment modal would open here', { title: 'Info' });
        });
    }

    const deleteBtn = document.querySelector('.delete-btn');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', deleteTask);
    }

    const tagRemoves = document.querySelectorAll('.tag-remove');
    tagRemoves.forEach(btn => {
        btn.addEventListener('click', function() {
            this.closest('.equipment-tag').remove();
        });
    });
});

window.saveTask = saveTask;
window.deleteTask = deleteTask;