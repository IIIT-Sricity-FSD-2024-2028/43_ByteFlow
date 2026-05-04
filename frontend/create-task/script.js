/**
 * Create Task Page - API Integration
 */

document.addEventListener('DOMContentLoaded', function() {
    const userRole = localStorage.getItem('userRole') || 'Supervisor';
    api.registerSocket(userRole);
    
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
    async function createTask() {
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

        const newTask = {
            title: taskTitle,
            description: shortDesc,
            status: document.getElementById('status').value,
            priority: document.getElementById('priority').value,
            location: document.getElementById('fieldLocation').value.trim(),
            detailedDescription: document.getElementById('detailedDesc').value.trim(),
            equipment: document.getElementById('equipment').value.trim() ? [document.getElementById('equipment').value.trim()] : [],
            distance: document.getElementById('distance').value,
            fieldSize: document.getElementById('fieldSize').value,
            deadline: document.getElementById('deadlineDate').value,
            deadlineTime: document.getElementById('deadlineTime').value,
            duration: document.getElementById('duration').value,
            totalWorkers: document.getElementById('totalWorkers').value || 1,
            assignedWorkers: window.currentTaskWorkers || []
        };

        try {
            await api.createTask(newTask);
            alert('Task created successfully!');
            window.location.href = '../tasks-allotment/index.html';
        } catch (error) {
            alert('Failed to create task: ' + error.message);
        }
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
