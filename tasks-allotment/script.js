document.addEventListener('DOMContentLoaded', () => {
    const createTaskBtn = document.getElementById('createTaskBtn');
    const taskModal = document.getElementById('taskModal');
    const closeModal = document.getElementById('closeModal');
    const cancelBtn = document.getElementById('cancelBtn');
    const taskForm = document.getElementById('taskForm');
    const modalOverlay = document.querySelector('.modal-overlay');
    const tasksList = document.querySelector('.tasks-list');
    const tasksGrid = document.querySelector('.tasks-grid');

    const STORAGE_KEY = 'tasks_data';

    const defaultTasks = [
        {
            id: 1,
            title: 'Plow Field A - Wheat Preparation',
            description: 'Prepare field for wheat sowing using disc plough',
            status: 'in-progress',
            priority: 'high',
            deadline: 'Tomorrow, 6:00 PM',
            location: 'Field A, Section 2',
            workers: ['Ramu', 'Suraj']
        },
        {
            id: 2,
            title: 'Irrigation System Check',
            description: 'Inspect drip irrigation system in Field B',
            status: 'pending',
            priority: 'medium',
            deadline: 'March 28, 2024',
            location: 'Field B, Section 1',
            workers: ['Mohan']
        },
        {
            id: 3,
            title: 'Fertilizer Application',
            description: 'Apply urea fertilizer to wheat crop',
            status: 'completed',
            priority: 'high',
            deadline: 'March 20, 2024',
            location: 'Field C, Section 1',
            workers: ['Ramu', 'Mohan']
        },
        {
            id: 4,
            title: 'Pest Control Spray',
            description: 'Spray pesticides on rice fields',
            status: 'in-progress',
            priority: 'medium',
            deadline: 'March 30, 2024',
            location: 'Field D, Section 1',
            workers: ['Suraj', 'Mohan']
        }
    ];

    function getTasks() {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            return JSON.parse(stored);
        }
        return [...defaultTasks];
    }

    function saveTasks(data) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }

    let tasks = getTasks();

    createTaskBtn.addEventListener('click', () => {
        taskModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    });

    function closeModalHandler() {
        taskModal.classList.remove('active');
        document.body.style.overflow = '';
        taskForm.reset();
    }

    closeModal.addEventListener('click', closeModalHandler);
    cancelBtn.addEventListener('click', closeModalHandler);
    modalOverlay.addEventListener('click', closeModalHandler);

    taskForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const taskTitle = document.getElementById('taskTitle').value;
        const shortDesc = document.getElementById('shortDesc').value;
        const status = document.getElementById('status').value;
        const priority = document.getElementById('priority').value;
        
        const maxId = tasks.reduce((max, t) => t.id > max ? t.id : max, 0);

        const newTask = {
            id: maxId + 1,
            title: taskTitle,
            description: shortDesc,
            status: status,
            priority: priority,
            deadline: 'No deadline',
            location: document.getElementById('fieldLocation').value || 'No location',
            workers: []
        };

        tasks.push(newTask);
        saveTasks(tasks);
        renderTasks();
        
        alert('Task created successfully!');
        closeModalHandler();
    });

    function renderTasks() {
        tasksGrid.innerHTML = tasks.map(task => `
            <div class="task-card" data-id="${task.id}">
                <div class="task-header">
                    <div class="task-info">
                        <h3>${escapeHtml(task.title)}</h3>
                        <p>${escapeHtml(task.description)}</p>
                    </div>
                    <div class="task-badges">
                        <span class="badge ${task.priority}">${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}</span>
                        <span class="badge ${task.status}">${task.status.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}</span>
                    </div>
                </div>
                <div class="task-meta">
                    <span class="meta-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"/>
                            <path d="M12 6v6l4 2"/>
                        </svg>
                        Due: ${task.deadline}
                    </span>
                    <span class="meta-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                            <circle cx="12" cy="10" r="3"/>
                        </svg>
                        ${task.location}
                    </span>
                </div>
                <div class="worker-tags">
                    ${task.workers.length > 0 ? task.workers.map(w => `<span class="worker-tag">${w}</span>`).join('') : '<span class="worker-tag">No workers assigned</span>'}
                </div>
                <div class="task-actions">
                    <button class="action-btn edit" data-id="${task.id}">Edit</button>
                    <button class="action-btn delete" data-id="${task.id}">Delete</button>
                </div>
            </div>
        `).join('');

        bindActionEvents();
    }

    function bindActionEvents() {
        document.querySelectorAll('.action-btn.edit').forEach(btn => {
            btn.addEventListener('click', () => {
                const taskId = parseInt(btn.dataset.id);
                const task = tasks.find(t => t.id === taskId);
                if (task) {
                    alert(`Edit task: ${task.title}`);
                }
            });
        });

        document.querySelectorAll('.action-btn.delete').forEach(btn => {
            btn.addEventListener('click', () => {
                const taskId = parseInt(btn.dataset.id);
                const task = tasks.find(t => t.id === taskId);
                if (task && confirm(`Are you sure you want to delete "${task.title}"?`)) {
                    tasks = tasks.filter(t => t.id !== taskId);
                    saveTasks(tasks);
                    renderTasks();
                    alert('Task deleted successfully');
                }
            });
        });
    }

    const backBtn = document.querySelector('.back-btn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = '../farmer-dashboard/index.html';
        });
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    renderTasks();
});