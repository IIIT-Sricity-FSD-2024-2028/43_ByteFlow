document.addEventListener('DOMContentLoaded', async function() {
    const backBtn = document.getElementById('backBtn');
    const cancelBtn = document.getElementById('cancelBtn');
    const submitBtn = document.getElementById('submitBtn');
    const progressPercent = document.getElementById('progressPercent');
    const progressValue = document.getElementById('progressValue');
    const progressBar = document.getElementById('progressBar');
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
        
        const currentProgress = task.progress || 0;
        if (progressPercent) progressPercent.value = currentProgress;
        if (progressValue) progressValue.textContent = currentProgress + '%';
        if (progressBar) progressBar.style.width = currentProgress + '%';
    }

    if (progressPercent) {
        progressPercent.addEventListener('input', function() {
            const val = this.value;
            if (progressValue) progressValue.textContent = val + '%';
            if (progressBar) progressBar.style.width = val + '%';
        });
    }

    if (submitBtn) {
        submitBtn.addEventListener('click', async function() {
            if (!taskId) return;
            
            const notes = document.getElementById('progressNotes')?.value.trim() || '';
            const status = document.getElementById('progressStatus')?.value;
            const progress = progressPercent?.value || 0;

            try {
                await api.updateTask(parseInt(taskId), { progress: parseInt(progress), status: status });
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
                console.error('Failed to update progress:', error);
                await dialog.error('Failed to update progress. Please try again.', { title: 'Error' });
            }
        });
    }

    const userRole = localStorage.getItem('userRole') || 'Worker';
    const userId = parseInt(localStorage.getItem('userId'));
    api.registerSocket(userRole, userId);
});