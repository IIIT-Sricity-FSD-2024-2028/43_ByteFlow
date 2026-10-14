document.addEventListener('DOMContentLoaded', async function() {
    const params = new URLSearchParams(window.location.search);
    const workerId = params.get('id');
    
    if (!workerId) {
        await dialog.error('No worker ID provided', { title: 'Error' });
        window.location.href = '../worker-management-farmer/index.html';
        return;
    }

    try {
        const worker = await api.getUser(workerId);
        if (!worker) throw new Error('Worker not found');
        
        renderWorkerInfo(worker);
        
        const tasks = await api.getWorkerTasks(workerId);
        renderWorkerTasks(tasks);
        
        const attendance = await api.getAttendance(workerId);
        renderAttendanceStats(attendance, worker);

    } catch (error) {
        console.error('Error loading worker details:', error);
        await dialog.error('Failed to load worker details', { title: 'Error' });
    }
});

function renderWorkerInfo(worker) {
    const name = worker.name || (worker.firstName + ' ' + worker.lastName);
    const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    
    document.querySelector('.profile-avatar').textContent = initials;
    document.querySelector('.profile-name').textContent = name;
    
    const statusBadge = document.querySelector('.status-badge');
    statusBadge.textContent = worker.status || 'Active';
    statusBadge.className = `status-badge ${worker.status?.toLowerCase() || 'active'}`;
    
    const joinedDate = worker.createdAt ? new Date(worker.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'January 15, 2024';
    document.querySelector('.profile-subtitle').textContent = `${worker.role || 'Worker'} • Joined ${joinedDate}`;
    
    // Personal Info
    const infoValues = document.querySelectorAll('.info-value');
    if (infoValues.length >= 4) {
        infoValues[0].textContent = worker.phone || worker.phoneNumber || 'N/A';
        infoValues[1].textContent = worker.email || 'N/A';
        infoValues[2].textContent = worker.address || 'Village Ramapuram';
        infoValues[3].textContent = worker.cityState || 'Namakkal, Tamil Nadu';
    }
    
    // Employment Details
    const panelValues = document.querySelectorAll('.panel-info-value');
    if (panelValues.length >= 5) {
        panelValues[0].textContent = worker.role || 'Worker';
        panelValues[1].textContent = (worker.experience || '8') + ' years';
        panelValues[2].textContent = '₹' + (worker.salary || '500') + '/day';
        panelValues[3].textContent = worker.workingHours || '6:00 AM - 2:00 PM';
        panelValues[4].textContent = worker.field || 'Main Field';
    }
}

function renderWorkerTasks(tasks) {
    const taskList = document.querySelector('.task-list');
    if (!taskList) return;
    
    if (!tasks || tasks.length === 0) {
        taskList.innerHTML = '<p class="no-data">No active tasks assigned.</p>';
        document.querySelectorAll('.stat-value')[0].textContent = '0';
        return;
    }
    
    const activeTasks = tasks.filter(t => t.status === 'in-progress' || t.status === 'pending');
    const completedTasks = tasks.filter(t => t.status === 'completed');
    
    document.querySelectorAll('.stat-value')[0].textContent = activeTasks.length;
    document.querySelectorAll('.stat-value')[1].textContent = completedTasks.length;
    
    taskList.innerHTML = activeTasks.map(task => `
        <div class="task-item">
            <div class="task-info">
                <span class="task-name">${task.title || task.taskName}</span>
                <div class="task-badges">
                    <span class="badge badge-${task.status}">${task.status === 'in-progress' ? 'In Progress' : 'Pending'}</span>
                    <span class="badge badge-${task.priority || 'medium'}">${task.priority || 'Medium'}</span>
                </div>
            </div>
            <span class="task-deadline">Due: ${task.deadline || task.dueDate || 'N/A'}</span>
        </div>
    `).join('');
}

function renderAttendanceStats(attendance, worker) {
    const attendanceValue = document.querySelectorAll('.stat-value')[2];
    if (attendanceValue) {
        const value = worker.attendance || 89;
        attendanceValue.textContent = value + '%';
        if (value >= 90) attendanceValue.classList.add('stat-highlight');
    }
}
