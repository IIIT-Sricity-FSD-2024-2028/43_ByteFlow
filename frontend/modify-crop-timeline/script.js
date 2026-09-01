document.addEventListener('DOMContentLoaded', async function() {
    const params = new URLSearchParams(window.location.search);
    const cropId = params.get('id');

    if (!cropId) {
        const crops = await api.getCrops();
        if (crops && crops.length > 0) {
            window.location.href = `?id=${crops[0].id}`;
            return;
        }
        showNoCropMessage();
        return;
    }

    await loadCropTimeline(cropId);
    attachEventHandlers();

    async function loadCropTimeline(id) {
        try {
            const crop = await api.getCrop(id);
            if (crop) {
                populateForm(crop);
            } else {
                showNoCropMessage();
            }
        } catch (error) {
            console.error('Failed to load crop:', error);
            showNoCropMessage();
        }
    }

    function populateForm(crop) {
        const activityInput = document.getElementById('activityInput');
        const dateInput = document.getElementById('dateInput');
        const statusSelect = document.getElementById('statusSelect');
        const notesInput = document.getElementById('notesInput');
        const cropIdInput = document.getElementById('cropId');

        const act = (crop.activities && crop.activities.length > 0) ? crop.activities[crop.activities.length - 1] : {};
        if (activityInput) activityInput.value = act.name || '';
        if (dateInput) dateInput.value = act.date || crop.sowingDate || '';
        if (statusSelect) statusSelect.value = act.status || 'pending';
        if (notesInput) notesInput.value = act.notes || crop.notes || '';
        if (cropIdInput) cropIdInput.value = crop.id;
    }

    function showNoCropMessage() {
        const form = document.querySelector('.timeline-form');
        if (form) {
            form.innerHTML = '<p>No crops found. Please add a crop first.</p>';
        }
    }

    function attachEventHandlers() {
        const saveBtn = document.getElementById('saveBtn');
        const cancelBtn = document.getElementById('cancelBtn');

        if (saveBtn) {
            saveBtn.addEventListener('click', async function() {
                const cropIdVal = document.getElementById('cropId')?.value;
                if (!cropIdVal) return;

                const activity = document.getElementById('activityInput')?.value;
                const scheduledDate = document.getElementById('dateInput')?.value;
                const status = document.getElementById('statusSelect')?.value;
                const notes = document.getElementById('notesInput')?.value;

                try {
                    const cropData = await api.getCrop(parseInt(cropIdVal));
                    const newActivity = { name: activity, date: scheduledDate, status, notes };
                    const activities = cropData.activities || [];
                    activities.push(newActivity);
                    await api.updateCrop(parseInt(cropIdVal), { activities, notes });
                    window.location.href = '../crop-planning/index.html';
                } catch (error) {
                    console.error('Failed to update crop:', error);
                    await dialog.error('Failed to update crop timeline', { title: 'Error' });
                }
            });
        }

        if (cancelBtn) {
            cancelBtn.addEventListener('click', function() {
                window.location.href = '../crop-planning/index.html';
            });
        }
    }
});