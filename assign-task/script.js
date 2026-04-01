document.addEventListener('DOMContentLoaded', function() {
    const STORAGE_KEY = 'workers_data';
    const TASKS_KEY = 'tasks_data';
    
    const params = new URLSearchParams(window.location.search);
    let workerId = params.get('workerId') || params.get('id');
    
    let currentWorker = null;
    
    if (workerId) {
        const workers = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
        currentWorker = workers.find(w => w.id === parseInt(workerId));
        
        if (currentWorker) {
            const initials = currentWorker.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
            const statusText = currentWorker.status === 'on-leave' ? 'On Leave' : 'Active';
            const statusClass = currentWorker.status === 'on-leave' ? 'on-leave' : 'active';
            
            document.querySelector('.worker-avatar').textContent = initials;
            document.querySelector('.worker-name').textContent = currentWorker.name;
            
            const statusBadge = document.querySelector('.worker-status');
            statusBadge.textContent = statusText;
            statusBadge.className = 'worker-status ' + statusClass;
            
            document.querySelector('.worker-subtitle').textContent = (currentWorker.role || 'Worker') + ' • Joined January 15, 2024';
            
            const workerSelect = document.getElementById('assignTo');
            if (workerSelect) {
                workerSelect.innerHTML = `<option value="${currentWorker.id}">${currentWorker.name}</option>`;
                workerSelect.disabled = true;
            }
            
            loadWorkerTasks(currentWorker.id);
        }
    }
    
    function loadWorkerTasks(workerId) {
        const tasks = JSON.parse(localStorage.getItem(TASKS_KEY)) || [];
        const workerTasks = tasks.filter(t => t.workerId == workerId);
        
        const activeCount = workerTasks.filter(t => t.status === 'in-progress' || t.status === 'pending').length;
        const completedCount = workerTasks.filter(t => t.status === 'completed').length;
        
        const summaryCards = document.querySelector('.summary-cards');
        if (summaryCards) {
            const cards = summaryCards.querySelectorAll('.summary-card');
            if (cards[0]) cards[0].querySelector('.summary-value').textContent = activeCount;
            if (cards[1]) cards[1].querySelector('.summary-value').textContent = completedCount;
        }
        
        const tasksList = document.querySelector('.tasks-list');
        if (tasksList) {
            if (workerTasks.length === 0) {
                tasksList.innerHTML = '<div class="no-tasks">No tasks assigned yet</div>';
            } else {
                tasksList.innerHTML = workerTasks.map(task => `
                    <div class="task-item">
                        <div class="task-info">
                            <span class="task-name">${task.taskName}</span>
                            <div class="task-badges">
                                <span class="badge badge-${task.status}">${task.status === 'in-progress' ? 'In Progress' : task.status === 'pending' ? 'Pending' : 'Completed'}</span>
                                <span class="badge badge-${task.priority}">${task.priority || 'Medium'}</span>
                            </div>
                        </div>
                        <span class="task-deadline">Due: ${task.dueDate || 'Not set'}</span>
                    </div>
                `).join('');
            }
        }
    }
    
    const assignBtn = document.querySelector('.btn-primary');
    if (assignBtn) {
        assignBtn.addEventListener('click', function() {
            const taskName = document.getElementById('selectTask').value;
            const workerSelect = document.getElementById('assignTo').value;
            const dueDate = document.getElementById('dueDate').value;
            const priority = document.getElementById('priority').value;
            const instructions = document.getElementById('instructions').value;
            
            if (taskName === 'Select a task...' || !dueDate) {
                alert('Please select a task and due date');
                return;
            }
            
            if (!workerSelect) {
                alert('No worker selected');
                return;
            }
            
            const tasks = JSON.parse(localStorage.getItem(TASKS_KEY)) || [];
            
            const newTask = {
                id: Date.now(),
                workerId: parseInt(workerSelect),
                taskName: taskName,
                dueDate: dueDate,
                priority: priority,
                instructions: instructions,
                status: 'pending',
                createdAt: new Date().toISOString()
            };
            
            tasks.push(newTask);
            localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
            
            assignBtn.textContent = 'Assigned!';
            assignBtn.style.background = '#256327';
            
            setTimeout(() => {
                assignBtn.textContent = 'Assign Task';
                assignBtn.style.background = '';
                window.location.href = '../worker-management-farmer/index.html';
            }, 1500);
        });
    }
    
    console.log('Assign Task page loaded');
});