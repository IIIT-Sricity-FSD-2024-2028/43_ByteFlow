let currentWorker = null;
let workerTasks = [];
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const params = new URLSearchParams(window.location.search);
    let workerId = params.get('workerId') || params.get('id');
    
    if (workerId) {
        await loadWorker(parseInt(workerId));
    }
    
    const assignBtn = document.getElementById('assignBtn');
    if (assignBtn) {
        assignBtn.addEventListener('click', function() {
            assignTask();
        });
    }
    
    console.log('Assign Task page loaded');
});

async function loadWorker(workerId) {
    if (isLoading) return;
    isLoading = true;
    
    try {
        currentWorker = await api.getUser(workerId);
        
        if (!currentWorker) {
            await showToast('Worker not found', 'error');
            window.location.href = '../worker-management-farmer/index.html';
            return;
        }
        
        const name = currentWorker.name || currentWorker.firstName + ' ' + currentWorker.lastName;
        const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        const statusText = currentWorker.status === 'on-leave' ? 'On Leave' : 'Active';
        const statusClass = currentWorker.status === 'on-leave' ? 'on-leave' : 'active';
        
        const workerAvatar = document.querySelector('.worker-avatar');
        const workerName = document.querySelector('.worker-name');
        const workerStatus = document.querySelector('.worker-status');
        const workerSubtitle = document.querySelector('.worker-subtitle');
        
        if (workerAvatar) workerAvatar.textContent = initials;
        if (workerName) workerName.textContent = name;
        if (workerStatus) {
            workerStatus.textContent = statusText;
            workerStatus.className = 'worker-status ' + statusClass;
        }
        if (workerSubtitle) {
            workerSubtitle.textContent = (currentWorker.role || 'Worker') + ' • Joined January 15, 2024';
        }

        // Populate sidebar info
        const workerPhone = document.getElementById('workerPhone');
        const workerEmail = document.getElementById('workerEmail');
        const workerRole = document.getElementById('workerRole');
        if (workerPhone) workerPhone.textContent = currentWorker.phone || 'Not set';
        if (workerEmail) workerEmail.textContent = currentWorker.email || 'Not set';
        if (workerRole) workerRole.textContent = currentWorker.role || 'Worker';
        
        const workerSelect = document.getElementById('assignTo');
        if (workerSelect) {
            workerSelect.value = name;
        }
        
        await loadWorkerTasks(workerId);
        
    } catch (error) {
        console.error('Failed to load worker:', error);
        await showToast('Failed to load worker. Please refresh.', 'error');
    } finally {
        isLoading = false;
    }
}

async function loadWorkerTasks(workerId) {
    try {
        const tasks = await api.getTasks();
        workerTasks = tasks.filter(t => 
            t.assignedWorkers?.includes(workerId) || 
            t.assignedWorkers?.includes(String(workerId)) ||
            t.assignedWorkers?.includes(currentWorker?.name)
        );
        
        const activeCount = workerTasks.filter(t => t.status === 'in-progress' || t.status === 'pending').length;
        const completedCount = workerTasks.filter(t => t.status === 'completed').length;
        
        const summaryCards = document.querySelector('.summary-cards');
        if (summaryCards) {
            const cards = summaryCards.querySelectorAll('.summary-card');
            if (cards[0]) cards[0].querySelector('.summary-value').textContent = activeCount;
            if (cards[1]) cards[1].querySelector('.summary-value').textContent = completedCount;
        }
        
        const tasksList = document.getElementById('task-container');
        if (tasksList) {
            if (workerTasks.length === 0) {
                tasksList.innerHTML = '<div class="no-tasks">No tasks assigned yet</div>';
            } else {
                tasksList.innerHTML = workerTasks.map(task => `
                    <div class="task-item">
                        <div class="task-info">
                            <span class="task-name">${task.taskName || task.title}</span>
                            <div class="task-badges">
                                <span class="badge badge-${task.status}">${task.status === 'in-progress' ? 'In Progress' : task.status === 'pending' ? 'Pending' : 'Completed'}</span>
                                <span class="badge badge-${task.priority || 'medium'}">${task.priority || 'Medium'}</span>
                            </div>
                        </div>
                        <span class="task-deadline">Due: ${task.dueDate || 'Not set'}</span>
                    </div>
                `).join('');
            }
        }
        
    } catch (error) {
        console.error('Failed to load tasks:', error);
    }
}

async function assignTask() {
    const taskName = document.getElementById('selectTask').value;
    const dueDate = document.getElementById('dueDate').value;
    const priority = document.getElementById('priority').value;
    const instructions = document.getElementById('instructions').value;
    
    if (!taskName || !dueDate) {
        await showToast('Please enter a task title and due date', 'error');
        return;
    }
    
    if (!currentWorker) {
        await showToast('No worker loaded', 'error');
        return;
    }
    
    const workerId = parseInt(currentWorker.id);
    if (isNaN(workerId)) {
        await showToast('Invalid worker ID', 'error');
        return;
    }
    
    try {
        const taskData = {
            title: taskName,
            taskName: taskName,
            assignedWorkers: [workerId],
            dueDate: dueDate,
            deadline: dueDate,
            priority: priority,
            instructions: instructions,
            status: 'pending'
        };
        
        console.log('Current worker:', currentWorker);
        console.log('Creating task with data:', JSON.stringify(taskData, null, 2));
        const createdTask = await api.createTask(taskData);
        console.log('Task created successfully:', createdTask);
        
        // Verify the created task has assignedWorkers
        if (!createdTask.assignedWorkers || !createdTask.assignedWorkers.includes(workerId)) {
            console.warn('Created task missing assignedWorkers:', createdTask);
        }
        
        await showToast(`Task assigned to ${currentWorker.name} successfully!`);
        
        // Emit socket event to notify worker about the new task
        try {
            await api.ensureSocketConnected();
            api.emit('tasks:change', { 
                action: 'create', 
                data: createdTask,
                targetUserId: workerId 
            });
        } catch (e) {
            console.log('Socket notification failed, task will sync via polling');
        }
        
        setTimeout(() => {
            window.location.href = '../tasks-allotment/index.html';
        }, 1500);
        
    } catch (error) {
        console.error('Failed to assign task:', error);
        await showToast('Failed to assign task. Please try again.', 'error');
    }
}

function showToast(message, type = 'success') {
    return new Promise(resolve => {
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

        toast.querySelector('.toast-close').addEventListener('click', () => {
            toast.remove();
            resolve();
        });

        resolve();
    });
}