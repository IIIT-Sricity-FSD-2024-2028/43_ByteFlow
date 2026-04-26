const container = document.getElementById("task-container");
let tasks = [];

async function getTasks() {
    try {
        return await api.getTasks() || [];
    } catch (error) {
        console.error('Failed to get tasks:', error);
        return [];
    }
}

async function saveTasks() {
    console.log('Tasks synced with backend');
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
                    <span class="badge">${task.status}</span>
                    <span class="badge">${task.priority || "low"}</span>
                </div>
            </div>

            <span class="task-deadline">
                Due: ${task.dueDate || "N/A"}
            </span>

            <p style="font-size:12px; color:gray;">
                ${task.instructions || ""}
            </p>

            <div>
                <button onclick="handleEdit(${task.id})">Edit</button>
                <button onclick="handleDelete(${task.id})">Delete</button>
            </div>
        `;

        container.appendChild(div);
    });
}

window.handleAdd = async function () {
    const title = document.getElementById("title").value;
    const worker = document.getElementById("worker").value;
    const dueDate = document.getElementById("dueDate").value;
    const priority = document.getElementById("priority").value;
    const instructions = document.getElementById("instructions").value;

    if (!title.trim()) {
        alert("Task title required");
        return;
    }

    try {
        await api.createTask({
            title,
            taskName: title,
            assignedTo: worker,
            dueDate,
            priority,
            instructions,
            status: "pending"
        });

        clearForm();
        await loadTasks();
    } catch (error) {
        console.error('Failed to add task:', error);
        alert('Failed to add task. Please try again.');
    }
};

window.handleDelete = async function (id) {
    if (!confirm('Delete this task?')) return;

    try {
        await api.deleteTask(id);
        await loadTasks();
    } catch (error) {
        console.error('Failed to delete task:', error);
        alert('Failed to delete task. Please try again.');
    }
};

window.handleEdit = async function (id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    const newTitle = prompt("Edit title:", task.title);

    if (!newTitle || !newTitle.trim()) return;

    try {
        await api.updateTask(id, { title: newTitle });
        await loadTasks();
    } catch (error) {
        console.error('Failed to update task:', error);
        alert('Failed to update task. Please try again.');
    }
};

function clearForm() {
    const titleInput = document.getElementById("title");
    const workerInput = document.getElementById("worker");
    const dueDateInput = document.getElementById("dueDate");
    const instructionsInput = document.getElementById("instructions");

    if (titleInput) titleInput.value = "";
    if (workerInput) workerInput.value = "";
    if (dueDateInput) dueDateInput.value = "";
    if (instructionsInput) instructionsInput.value = "";
}

setInterval(loadTasks, 30000);
loadTasks();