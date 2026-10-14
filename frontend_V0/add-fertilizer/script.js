document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('fertilizerForm');
    const backButton = document.querySelector('.back-button');

    if (backButton) {
        backButton.addEventListener('click', function() {
            window.location.href = '../fertilizers/index.html';
        });
    }

    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        const formData = {
            name: document.getElementById('fertilizerName').value.trim(),
            type: 'fertilizer',
            nutrientContent: document.getElementById('nutrientContent').value.trim(),
            suitableCrops: document.getElementById('suitableCrops').value.trim(),
            applicationMethod: document.getElementById('applicationMethod').value,
            dosage: document.getElementById('dosage').value.trim(),
            timing: document.getElementById('timing').value.trim(),
            cropsStage: document.getElementById('crops').value.trim(),
            notes: document.getElementById('description').value.trim(),
            quantity: 0,
            unit: 'kg',
            threshold: 100
        };

        if (!formData.name || !formData.type) {
            await dialog.warning('Please fill in required fields (Name and Type)', { title: 'Required' });
            return;
        }

        try {
            await api.createResource(formData);
            await dialog.success('Fertilizer added successfully!', { title: 'Success' });
            window.location.href = '../fertilizers/index.html';
        } catch (error) {
            console.error('Failed to save fertilizer:', error);
            await dialog.error('Failed to save fertilizer. Please try again.', { title: 'Error' });
        }
    });
});
