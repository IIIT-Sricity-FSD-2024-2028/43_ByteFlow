document.addEventListener('DOMContentLoaded', function() {
    const submitBtn = document.querySelector('.submit-btn');
    if (submitBtn) {
        submitBtn.addEventListener('click', function(e) {
            e.preventDefault();
            const originalText = submitBtn.textContent;
            submitBtn.textContent = 'Saved!';
            submitBtn.style.background = '#256327';
            setTimeout(() => {
                submitBtn.textContent = originalText;
                submitBtn.style.background = '';
                window.location.href = '../tasks-allotment/index.html';
            }, 1500);
        });
    }

    const addBtn = document.querySelector('.add-btn');
    if (addBtn) {
        addBtn.addEventListener('click', function() {
            const input = document.getElementById('equipment');
            if (input.value.trim()) {
                const tagsContainer = document.querySelector('.equipment-tags');
                const newTag = document.createElement('span');
                newTag.className = 'equipment-tag';
                newTag.innerHTML = `${input.value} <span class="tag-remove">×</span>`;
                tagsContainer.appendChild(newTag);
                newTag.querySelector('.tag-remove').addEventListener('click', function() {
                    newTag.remove();
                });
                input.value = '';
            }
        });
    }

    document.querySelectorAll('.remove-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            this.closest('.worker-item').remove();
        });
    });

    const assignBtn = document.querySelector('.assign-workers-btn');
    if (assignBtn) {
        assignBtn.addEventListener('click', function() {
            showToast('Worker assignment modal would open here');
        });
    }

    const deleteBtn = document.querySelector('.delete-btn');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', async function() {
            const confirmed = await dialog.confirm('Are you sure you want to delete this task? This action cannot be undone.', {
                title: 'Delete Task',
                confirmText: 'Delete',
                cancelText: 'Cancel',
                destructive: true
            });
            if (confirmed) {
                showToast('Task deleted successfully!');
                window.location.href = '../tasks-allotment/index.html';
            }
        });
    }

    document.querySelectorAll('.tag-remove').forEach(btn => {
        btn.addEventListener('click', function() {
            this.closest('.equipment-tag').remove();
        });
    });
});
