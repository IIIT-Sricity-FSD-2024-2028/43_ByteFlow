const container = document.getElementById("task-container");
let tasks = [];
let currentWorkerId = null;

async function getTasks() {
    try {
        const allTasks = await api.getTasks() || [];
        if (currentWorkerId) {
            return allTasks.filter(t => (t.assignedWorkers && t.assignedWorkers.includes(parseInt(currentWorkerId))) || t.workerId === parseInt(currentWorkerId));
        }
        return allTasks;
    } catch (error) {
        console.error('Failed to get tasks:', error);
        return [];
    }
}

async function loadTasks() {
    tasks = await getTasks();

    container.innerHTML = "";

    if (!tasks.length) {
        container.innerHTML = "<p>No tasks yet</p>";
        return;
    }

    tasks.forEach(task => {
        const div = document.createElement("div");
        div.classList.add("task-item");

        div.innerHTML = `
            <div class="task-info">
                <span class="task-name">${task.title || task.taskName}</span>
                <div class="task-badges">
                    <span class="badge badge-${task.status}">${task.status}</span>
                    <span class="badge badge-${task.priority || "low"}">${task.priority || "low"}</span>
                </div>
            </div>

            <span class="task-deadline">
                Due: ${task.dueDate || "N/A"}
            </span>

            <p style="font-size:12px; color:gray; margin-top: 8px;">
                ${task.instructions || task.description || ""}
            </p>

            <div class="task-actions" style="margin-top: 10px; display: flex; gap: 8px;">
                <button class="btn-small" onclick="handleEdit(${task.id})">Edit</button>
                <button class="btn-small btn-danger" onclick="handleDelete(${task.id})">Delete</button>
            </div>
        `;

        container.appendChild(div);
    });
}

async function loadWorkerInfo(id) {
    try {
        const worker = await api.getUser(id);
        if (worker) {
            const name = worker.name || (worker.firstName + ' ' + worker.lastName);
            document.querySelector('.worker-name').textContent = name;
            document.querySelector('.worker-subtitle').textContent = worker.role || 'Worker';
            document.querySelector('.worker-avatar').textContent = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
            
            // Set personal info in side panel
            const infoValues = document.querySelectorAll('.info-value');
            if (infoValues.length >= 2) {
                infoValues[0].textContent = worker.phone || worker.phoneNumber || 'N/A';
                infoValues[1].textContent = worker.email || 'N/A';
            }
            
            const employmentValues = document.querySelectorAll('.right-column .info-value');
            if (employmentValues.length >= 2) {
                employmentValues[0].textContent = worker.role || 'Worker';
                employmentValues[1].textContent = (worker.experience || '3') + ' Years';
            }

            // Set the worker name in the form field and disable it
            const workerInput = document.getElementById('worker');
            if (workerInput) {
                workerInput.value = name;
                workerInput.disabled = true;
            }
        }
    } catch (error) {
        console.error('Failed to load worker info:', error);
    }
}

window.handleAdd = async function () {
    const title = document.getElementById("title").value;
    const dueDate = document.getElementById("dueDate").value;
    const priority = document.getElementById("priority").value;
    const instructions = document.getElementById("instructions").value;

    if (!title.trim()) {
        dialog.warning("Task title required", { title: 'Required' });
        return;
    }

    if (!currentWorkerId) {
        dialog.warning("No worker selected", { title: 'Required' });
        return;
    }

    try {
        await api.createTask({
            title,
            taskName: title,
            workerId: parseInt(currentWorkerId),
            dueDate,
            priority,
            instructions,
            description: instructions,
            status: "pending"
        });

        clearForm();
        await loadTasks();
        await dialog.success('Task assigned successfully!', { title: 'Success' });
    } catch (error) {
        console.error('Failed to add task:', error);
        await dialog.error('Failed to add task. Please try again.', { title: 'Error' });
    }
};

window.handleDelete = async function (id) {
    const confirmed = await dialog.confirm('Delete this task?', {
        title: 'Delete Task',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        destructive: true
    });
    if (!confirmed) return;

    try {
        await api.deleteTask(id);
        await loadTasks();
    } catch (error) {
        console.error('Failed to delete task:', error);
        await dialog.error('Failed to delete task. Please try again.', { title: 'Error' });
    }
};

window.handleEdit = async function (id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    const newTitle = await dialog.prompt("Edit title:", task.title, { title: 'Edit Task' });
    if (!newTitle || !newTitle.trim()) return;

    try {
        await api.updateTask(id, { title: newTitle });
        await loadTasks();
    } catch (error) {
        console.error('Failed to update task:', error);
        await dialog.error('Failed to update task. Please try again.', { title: 'Error' });
    }
};

function clearForm() {
    const titleInput = document.getElementById("title");
    const dueDateInput = document.getElementById("dueDate");
    const instructionsInput = document.getElementById("instructions");

    if (titleInput) titleInput.value = "";
    if (dueDateInput) dueDateInput.value = "";
    if (instructionsInput) instructionsInput.value = "";
}

document.addEventListener('DOMContentLoaded', async function() {
    const params = new URLSearchParams(window.location.search);
    currentWorkerId = params.get('workerId') || params.get('id');
    
    if (currentWorkerId) {
        await loadWorkerInfo(currentWorkerId);
    }
    
    await loadTasks();
    
    api.on('tasks:change', () => loadTasks());
});

setInterval(loadTasks, 30000);
