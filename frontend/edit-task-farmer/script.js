document.addEventListener('DOMContentLoaded', async function() {
    const userRole = localStorage.getItem('userRole') || 'Farmer';
    const userId = parseInt(localStorage.getItem('userId'));
    api.registerSocket(userRole, userId);
    
    const params = new URLSearchParams(window.location.search);
    const taskId = params.get('id');
    
    if (taskId) {
        await loadTask(taskId);
        setupWebSocket(taskId);
    } else {
        document.querySelector('.page-title').textContent = 'Task not found';
    }

    async function loadTask(id) {
        try {
            const task = await api.getTask(id);
            if (!task) {
                document.querySelector('.page-title').textContent = 'Task not found';
                return;
            }
            populateForm(task);
        } catch (error) {
            console.error('Failed to load task:', error);
        }
    }

    function populateForm(task) {
        document.getElementById('taskTitle').value = task.title || task.taskName || '';
        document.getElementById('shortDesc').value = task.description || task.shortDesc || '';
        
        const statusSelect = document.getElementById('status');
        if (statusSelect) {
            statusSelect.value = task.status || 'pending';
        }
        
        const prioritySelect = document.getElementById('priority');
        if (prioritySelect) {
            prioritySelect.value = task.priority || 'medium';
        }
        
        const deadlineInput = document.getElementById('deadline');
        if (deadlineInput && task.deadline) {
            deadlineInput.value = task.deadline;
        }
        
        const locationInput = document.getElementById('location');
        if (locationInput) {
            locationInput.value = task.location || '';
        }
        
        const descTextarea = document.getElementById('detailedDesc');
        if (descTextarea) {
            descTextarea.value = task.detailedDescription || task.description || '';
        }
    }

    function setupWebSocket(taskId) {
        api.on('tasks:change', async (data) => {
            if (data.data && data.data.id === parseInt(taskId)) {
                await loadTask(taskId);
            }
        });
    }

    const saveBtn = document.getElementById('saveChangesBtn');
    if (saveBtn) {
        saveBtn.addEventListener('click', async function() {
            if (!taskId) return;
            
            const updateData = {
                title: document.getElementById('taskTitle').value,
                description: document.getElementById('shortDesc').value,
                status: document.getElementById('status')?.value,
                priority: document.getElementById('priority')?.value,
                deadline: document.getElementById('deadline')?.value,
                location: document.getElementById('location')?.value,
                detailedDescription: document.getElementById('detailedDesc')?.value
            };
            
            try {
                await api.updateTask(parseInt(taskId), updateData);
                showToast('Task updated successfully!');
                setTimeout(() => {
                    window.location.href = `../task-details-farmer/index.html?id=${taskId}`;
                }, 1500);
            } catch (error) {
                console.error('Failed to update task:', error);
                showToast('Failed to update task', 'error');
            }
        });
    }

    function showToast(message, type = 'success') {
        const toast = document.querySelector('.toast');
        if (toast) {
            toast.textContent = message;
            toast.className = `toast toast-${type}`;
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 3000);
        } else {
            alert(message);
        }
    }
});