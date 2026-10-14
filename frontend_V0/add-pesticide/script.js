document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('pesticideForm');
    const backButton = document.querySelector('.back-button');

    if (backButton) {
        backButton.addEventListener('click', function() {
            window.location.href = '../pesticides/index.html';
        });
    }

    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        const formData = {
            name: document.getElementById('pesticideName').value.trim(),
            type: 'pesticide',
            brand: document.getElementById('brandName').value.trim(),
            targetPests: document.getElementById('targetPests').value.trim(),
            suitableCrops: document.getElementById('suitableCrops').value.trim(),
            modeOfAction: document.getElementById('modeOfAction').value,
            dosage: document.getElementById('dosage').value.trim(),
            preHarvestInterval: document.getElementById('preHarvestInterval').value,
            residualEffect: document.getElementById('residualEffect').value.trim(),
            notes: document.getElementById('description').value.trim(),
            quantity: 0,
            unit: 'units',
            threshold: 10
        };

        if (!formData.name || !formData.type) {
            await dialog.warning('Please fill in required fields (Name and Type)', { title: 'Required' });
            return;
        }

        try {
            await api.createResource(formData);
            await dialog.success('Pesticide added successfully!', { title: 'Success' });
            window.location.href = '../pesticides/index.html';
        } catch (error) {
            console.error('Failed to save pesticide:', error);
            await dialog.error('Failed to save pesticide. Please try again.', { title: 'Error' });
        }
    });
});
