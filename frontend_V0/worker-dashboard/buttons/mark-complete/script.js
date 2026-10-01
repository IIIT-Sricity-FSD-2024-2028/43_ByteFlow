document.addEventListener('DOMContentLoaded', async function() {
    const backBtn = document.getElementById('backBtn');
    const cancelBtn = document.getElementById('cancelBtn');
    const completeBtn = document.getElementById('completeBtn');
    const toast = document.getElementById('toast');

    function goBack() {
        window.location.href = '../../index.html';
    }

    if (backBtn) backBtn.addEventListener('click', goBack);
    if (cancelBtn) cancelBtn.addEventListener('click', goBack);

    const params = new URLSearchParams(window.location.search);
    const taskId = params.get('id');

    if (taskId) {
        await loadTask(taskId);
    }

    async function loadTask(id) {
        try {
            const task = await api.getTask(id);
            if (!task) return;
            populateTask(task);
        } catch (error) {
            console.error('Failed to load task:', error);
        }
    }

    function populateTask(task) {
        const titleEl = document.getElementById('taskTitle');
        const priorityEl = document.getElementById('taskPriority');
        
        if (titleEl) titleEl.textContent = task.title || task.taskName || 'Untitled Task';
        if (priorityEl) {
            const priority = (task.priority || 'medium').toUpperCase();
            priorityEl.textContent = priority;
            priorityEl.className = 'priority-badge ' + (task.priority || 'medium');
        }
    }

    if (completeBtn) {
        completeBtn.addEventListener('click', async function() {
            if (!taskId) return;
            
            const checked = document.querySelectorAll('#checklist input:checked');
            if (checked.length < 2) {
                await dialog.warning('Please complete at least 2 checklist items before marking as complete.', { title: 'Required' });
                return;
            }
            
            try {
                await api.updateTaskStatus(parseInt(taskId), 'completed');
                if (toast) {
                    toast.classList.add('show');
                    setTimeout(function() {
                        toast.classList.remove('show');
                        setTimeout(goBack, 300);
                    }, 2000);
                } else {
                    goBack();
                }
            } catch (error) {
                console.error('Failed to complete task:', error);
                await dialog.error('Failed to complete task. Please try again.', { title: 'Error' });
            }
        });
    }

    const userRole = localStorage.getItem('userRole') || 'Worker';
    const userId = parseInt(localStorage.getItem('userId'));
    api.registerSocket(userRole, userId);
});