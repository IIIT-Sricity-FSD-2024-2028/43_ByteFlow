const STORAGE_KEY = 'workers_data';

const defaultWorkers = [
    {
        id: 1,
        name: "Ramu Pandu",
        role: "Field Worker",
        field: "Field A",
        phone: "+91 98765 43210",
        status: "active",
        attendance: 98
    },
    {
        id: 2,
        name: "Priya Singh",
        role: "Irrigation Specialist",
        field: "Field B",
        phone: "+91 98765 43211",
        status: "active",
        attendance: 95
    },
    {
        id: 3,
        name: "Amit Patel",
        role: "Harvest Lead",
        field: "Field C",
        phone: "+91 98765 43212",
        status: "on-leave",
        attendance: 88
    },
    {
        id: 4,
        name: "Sita Devi",
        role: "Pest Control",
        field: "Field A",
        phone: "+91 98765 43213",
        status: "active",
        attendance: 92
    },
    {
        id: 5,
        name: "Vikram Roy",
        role: "Machinery Operator",
        field: "Field B",
        phone: "+91 98765 43214",
        status: "active",
        attendance: 94
    }
];

function getWorkers() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        return JSON.parse(stored);
    }
    return [...defaultWorkers];
}

function saveWorkers(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

let workers = getWorkers();

function editWorker(id) {
    window.location.href = `edit-worker.html?id=${id}`;
}

function deleteWorker(id) {
    if (confirm('Are you sure you want to delete this worker?')) {
        workers = workers.filter(w => w.id !== id);
        saveWorkers(workers);
        renderWorkers();
        alert('Worker deleted successfully');
    }
}

function viewWorker(id) {
    window.location.href = `view-worker.html?id=${id}`;
}

function assignTask(id) {
    window.location.href = `../assign-task/index.html?id=${id}`;
}

function renderWorkers() {
    const grid = document.getElementById('workersGrid');
    if (!grid) return;
    
    grid.innerHTML = workers.map(worker => `
        <div class="worker-card ${worker.status === 'on-leave' ? 'on-leave' : ''}">
            <div class="worker-header">
                <div class="worker-avatar">
                    <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect fill='%23${worker.status === 'on-leave' ? 'fff3e0' : 'e8f5e9'}' width='100' height='100'/%3E%3Ctext x='50' y='55' text-anchor='middle' font-size='40' fill='%23${worker.status === 'on-leave' ? 'ff9800' : '2e7d32'}' font-family='Arial'%3E${worker.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0,2)}%3C/text%3E%3C/svg%3E" alt="Worker">
                </div>
                <div class="worker-info">
                    <div class="worker-name-row">
                        <h3 class="worker-name">${worker.name}</h3>
                        <span class="worker-status ${worker.status}">${worker.status === 'on-leave' ? 'On Leave' : 'Active'}</span>
                    </div>
                    <p class="worker-role">${worker.role}</p>
                    <p class="worker-phone">${worker.phone}</p>
                </div>
            </div>
            <div class="worker-divider"></div>
            <div class="worker-body">
                <div class="worker-details-row">
                    <div class="detail-item">
                        <span class="detail-label">Monthly Attendance</span>
                        <span class="detail-value ${worker.attendance >= 90 ? 'attendance-green' : ''}">${worker.attendance}%</span>
                    </div>
                </div>
            </div>
            <div class="worker-actions">
                <button class="btn btn-outline" onclick="assignTask(${worker.id})">Assign Task</button>
                <button class="btn btn-primary" onclick="viewWorker(${worker.id})">View Details</button>
                <button class="btn btn-secondary" onclick="editWorker(${worker.id})">Edit</button>
                <button class="btn btn-danger" onclick="deleteWorker(${worker.id})">Delete</button>
            </div>
        </div>
    `).join('');
}

document.addEventListener('DOMContentLoaded', function() {
    saveWorkers(workers);
    renderWorkers();
});