/**
 * Create Task Page - CRUD Integration
 * Uses localStorage to store tasks (shared with tasks-allotment)
 */

document.addEventListener('DOMContentLoaded', function() {
    // Get tasks from localStorage (shared with tasks-allotment)
    function getTasks() {
        const tasksJson = localStorage.getItem('tasks');
        return tasksJson ? JSON.parse(tasksJson) : [];
    }

    function saveTasks(tasks) {
        localStorage.setItem('tasks', JSON.stringify(tasks));
    }

    // Form submission
    const form = document.getElementById('taskForm');
    const submitBtn = document.getElementById('submitBtn');
    const cancelBtn = document.querySelector('.cancel-btn');

    if (submitBtn) {
        submitBtn.addEventListener('click', function(e) {
            e.preventDefault();
            createTask();
        });
    }

    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            createTask();
        });
    }

    // Create task function
    function createTask() {
        const taskTitle = document.getElementById('taskTitle').value.trim();
        const shortDesc = document.getElementById('shortDesc').value.trim();

        if (!taskTitle) {
            alert('Task title is required!');
            return;
        }
        if (!shortDesc) {
            alert('Short description is required!');
            return;
        }

        const tasks = getTasks();

        const newTask = {
            id: Date.now(),
            title: taskTitle,
            shortDesc: shortDesc,
            status: document.getElementById('status').value,
            priority: document.getElementById('priority').value,
            fieldLocation: document.getElementById('fieldLocation').value.trim(),
            detailedDesc: document.getElementById('detailedDesc').value.trim(),
            equipment: document.getElementById('equipment').value.trim(),
            distance: document.getElementById('distance').value,
            fieldSize: document.getElementById('fieldSize').value,
            deadlineDate: document.getElementById('deadlineDate').value,
            deadlineTime: document.getElementById('deadlineTime').value,
            duration: document.getElementById('duration').value,
            assignedWorkers: [],
            currentWorkers: document.getElementById('currentWorkers').value || 0,
            totalWorkers: document.getElementById('totalWorkers').value || 1,
            createdAt: new Date().toISOString()
        };

        tasks.push(newTask);
        saveTasks(tasks);

        alert('Task created successfully!');
        window.location.href = '../tasks-allotment/index.html';
    }

    // Cancel button
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            window.location.href = '../tasks-allotment/index.html';
        });
    }

    // Add button functionality for equipment
    const addBtn = document.querySelector('.add-btn');
    if (addBtn) {
        addBtn.addEventListener('click', function() {
            const input = document.getElementById('equipment');
            if (input.value.trim()) {
                alert('Equipment added: ' + input.value);
                input.value = '';
            }
        });
    }

    // Assign workers button
    const assignBtn = document.querySelector('.assign-workers-btn');
    if (assignBtn) {
        assignBtn.addEventListener('click', function() {
            alert('Worker assignment modal would open here');
        });
    }
});
