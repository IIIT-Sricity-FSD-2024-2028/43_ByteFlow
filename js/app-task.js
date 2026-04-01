const container = document.getElementById("task-container");

// GET TASKS
function getTasks() {
    return JSON.parse(localStorage.getItem("tasks")) || [];
}

// SAVE TASKS
function saveTasks(tasks) {
    localStorage.setItem("tasks", JSON.stringify(tasks));
}

// LOAD TASKS
function loadTasks() {
    const tasks = getTasks();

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
                <span class="task-name">${task.title}</span>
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

// ADD
window.handleAdd = function () {
    const title = document.getElementById("title").value;
    const worker = document.getElementById("worker").value;
    const dueDate = document.getElementById("dueDate").value;
    const priority = document.getElementById("priority").value;
    const instructions = document.getElementById("instructions").value;

    if (!title.trim()) {
        alert("Task title required");
        return;
    }

    const tasks = getTasks();

    const newTask = {
        id: Date.now(), // unique id
        title,
        assignedTo: worker,
        dueDate,
        priority,
        instructions,
        status: "pending"
    };

    tasks.push(newTask);
    saveTasks(tasks);

    clearForm();
    loadTasks();
};

// DELETE
window.handleDelete = function (id) {
    let tasks = getTasks();

    tasks = tasks.filter(task => task.id !== id);

    saveTasks(tasks);
    loadTasks();
};

// EDIT
window.handleEdit = function (id) {
    const tasks = getTasks();
    const task = tasks.find(t => t.id === id);

    const newTitle = prompt("Edit title:", task.title);

    if (!newTitle || !newTitle.trim()) return;

    task.title = newTitle;

    saveTasks(tasks);
    loadTasks();
};

// CLEAR FORM
function clearForm() {
    document.getElementById("title").value = "";
    document.getElementById("worker").value = "";
    document.getElementById("dueDate").value = "";
    document.getElementById("instructions").value = "";
}

// INIT
loadTasks();