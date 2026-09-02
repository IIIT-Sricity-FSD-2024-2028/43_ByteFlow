let isLoadingWorkers = false;

async function getWorkers() {
    try {
        api.invalidateCacheFor('/users');
        const workers = await api.getUsersByRole('Worker');
        return workers || [];
    } catch (error) {
        console.error('Failed to fetch workers:', error);
        return [];
    }
}

async function refreshWorkers() {
    if (isLoadingWorkers) return;
    isLoadingWorkers = true;
    showWorkersLoading(true);
    try {
        await renderWorkers();
    } catch (error) {
        console.error('Failed to render workers:', error);
    }
    try {
        await loadPendingRequests();
    } catch (error) {
        console.error('Failed to load pending requests:', error);
        showPendingRequestsError('Failed to load pending requests');
    } finally {
        isLoadingWorkers = false;
        showWorkersLoading(false);
    }
}

async function loadPendingRequests() {
    const container = document.getElementById('pendingRequestsList');
    const section = document.getElementById('pendingRequestsSection');
    if (container) {
        container.innerHTML = '<div class="loading"><p>Loading pending requests...</p></div>';
    }
    try {
        const pendingRequests = await api.getFarmerPendingRequests();
        renderPendingRequests(pendingRequests || []);
    } catch (error) {
        console.error('Failed to load pending requests:', error);
        throw error;
    }
}

function showPendingRequestsError(message) {
    const container = document.getElementById('pendingRequestsList');
    const section = document.getElementById('pendingRequestsSection');
    if (container) {
        container.innerHTML = `<div class="error"><p>${message}</p><button onclick="loadPendingRequests()">Retry</button></div>`;
    }
    if (section) {
        section.style.display = 'block';
    }
}

function renderPendingRequests(requests) {
    const container = document.getElementById('pendingRequestsList');
    const badge = document.getElementById('pendingCountBadge');
    const section = document.getElementById('pendingRequestsSection');

    if (!container) return;

    if (requests.length === 0) {
        section.style.display = 'none';
        container.innerHTML = '';
        return;
    }

    section.style.display = 'block';
    badge.style.display = 'inline-block';
    badge.textContent = `${requests.length} pending`;

    container.innerHTML = requests.map(req => {
        const initials = (req.workerName || 'W').split(' ').map(n => n[0] || '').join('').toUpperCase().slice(0, 2);
        return `
            <div class="pending-request-card">
                <div class="pending-request-info">
                    <div class="pending-request-avatar">${initials}</div>
                    <div class="pending-request-details">
                        <h3>${escapeHtml(req.workerName || 'Unknown Worker')}</h3>
                        <p>${escapeHtml(req.workerEmail || req.workerPhone || 'No contact info')}</p>
                    </div>
                </div>
                <div class="pending-request-actions">
                    <button class="btn btn-success" onclick="respondToWorkerRequest(${req.id}, 'accepted')">Accept</button>
                    <button class="btn btn-danger" onclick="respondToWorkerRequest(${req.id}, 'rejected')">Reject</button>
                </div>
            </div>
        `;
    }).join('');
}

window.respondToWorkerRequest = async function(requestId, status) {
    try {
        const result = await api.respondToWorkerRequest(requestId, status);
        showToast(status === 'accepted' ? 'Worker accepted!' : 'Worker rejected.', 'success');
        await loadPendingRequests();
        await renderWorkers();
    } catch (error) {
        console.error('Failed to respond:', error);
        showToast(error.message || 'Failed to respond. Please try again.', 'error');
    }
};

function showWorkersLoading(show) {
    const grid = document.getElementById('workersGrid');
    if (!grid) return;
    if (show) {
        grid.innerHTML = '<div class="loading"><p>Loading workers...</p></div>';
    }
}

function showWorkersError(message) {
    const grid = document.getElementById('workersGrid');
    if (grid) {
        grid.innerHTML = `<div class="error"><p>${message}</p><button onclick="refreshWorkers()">Retry</button></div>`;
    }
}

function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function handleWorkersApiError(error, operation = 'fetch') {
    console.error(`Failed to ${operation} workers:`, error);
    showWorkersError(`Failed to ${operation} workers. Please try again.`);
}

function viewWorker(id) {
    window.location.href = `view-worker.html?id=${id}`;
}

async function renderWorkers() {
    const grid = document.getElementById('workersGrid');
    if (!grid) return;
    
    try {
        const workers = await getWorkers();
        
        const totalWorkers = workers.length;
        const activeWorkers = workers.filter(w => w.status === 'active').length;
        const onLeaveWorkers = workers.filter(w => w.status === 'pending').length;
        const avgAttendance = workers.length > 0 
            ? Math.round(workers.reduce((sum, w) => sum + (w.attendance || 0), 0) / workers.length) 
            : 0;

        document.getElementById('totalWorkers').textContent = totalWorkers;
        document.getElementById('activeToday').textContent = activeWorkers;
        document.getElementById('onLeave').textContent = onLeaveWorkers;
        
        const attendanceBar = document.querySelector('.attendance-fill');
        const attendanceValue = document.querySelector('.stat-value');
        if (attendanceValue) attendanceValue.textContent = avgAttendance + '%';
        if (attendanceBar) attendanceBar.style.width = avgAttendance + '%';
        
        if (workers.length === 0) {
            grid.innerHTML = '<div class="no-workers">No workers found. Add a new worker to get started.</div>';
            return;
        }
        
        grid.innerHTML = workers.map(worker => {
            const statusClass = worker.status === 'pending' ? 'on-leave' : (worker.status === 'active' ? 'active' : 'inactive');
            const statusText = worker.status === 'pending' ? 'On Leave' : (worker.status === 'active' ? 'Active' : 'Inactive');
            const initials = (worker.name || 'UN').split(' ').map(n => n[0] || '').join('').toUpperCase().slice(0, 2);
            const bgColor = statusClass === 'on-leave' ? 'fff3e0' : 'e8f5e9';
            const textColor = statusClass === 'on-leave' ? 'ff9800' : '2e7d32';
            const attendanceClass = (worker.attendance || 0) >= 90 ? 'attendance-green' : '';
            
            return `
                <div class="worker-card ${statusClass}">
                    <div class="worker-header">
                        <div class="worker-avatar">
                            <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect fill='%23${bgColor}' width='100' height='100'/%3E%3Ctext x='50' y='55' text-anchor='middle' font-size='40' fill='%23${textColor}' font-family='Arial'%3E${initials}%3C/text%3E%3C/svg%3E" alt="Worker">
                        </div>
                        <div class="worker-info">
                            <div class="worker-name-row">
                                <h3 class="worker-name">${worker.name || 'Unknown'}</h3>
                                <span class="worker-status ${statusClass}">${statusText}</span>
                            </div>
                            <p class="worker-role">${worker.role || 'Worker'}</p>
                            <p class="worker-phone">${worker.phone || worker.phoneNumber || 'N/A'}</p>
                        </div>
                    </div>
                    <div class="worker-divider"></div>
                    <div class="worker-body">
                        <div class="worker-details-row">
                            <div class="detail-item">
                                <span class="detail-label">Monthly Attendance</span>
                                <span class="detail-value ${attendanceClass}">${worker.attendance || 0}%</span>
                            </div>
                        </div>
                    </div>
                    <div class="worker-actions">
                        <button class="btn btn-outline" onclick="window.location.href='../assign-task/index.html?workerId=${worker.id}'">Assign Task</button>
                        <button class="btn btn-primary" onclick="viewWorker(${worker.id})">View Details</button>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        handleWorkersApiError(error, 'load');
    }
}

document.addEventListener('DOMContentLoaded', function() {
    refreshWorkers();
    
    api.on('users:change', ({ action, data }) => {
        console.log('User change received:', action, data);
        refreshWorkers();
    });
    
    setInterval(() => {
        console.log('Auto-refreshing workers...');
        refreshWorkers();
    }, 30000);
});