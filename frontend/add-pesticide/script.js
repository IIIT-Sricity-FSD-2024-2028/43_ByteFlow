document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('pesticideForm');
    const backButton = document.querySelector('.back-button');

    if (backButton) {
        backButton.addEventListener('click', function() {
            window.location.href = '../pesticides/index.html';
        });
    }

    form.addEventListener('submit', function(e) {
        e.preventDefault();

        const formData = {
            id: Date.now(),
            name: document.getElementById('pesticideName').value.trim(),
            type: document.getElementById('pesticideType').value,
            brand: document.getElementById('brandName').value.trim(),
            targetPests: document.getElementById('targetPests').value.trim(),
            suitableCrops: document.getElementById('suitableCrops').value.trim(),
            modeOfAction: document.getElementById('modeOfAction').value,
            dosage: document.getElementById('dosage').value.trim(),
            preHarvestInterval: document.getElementById('preHarvestInterval').value,
            residualEffect: document.getElementById('residualEffect').value.trim(),
            description: document.getElementById('description').value.trim(),
            createdAt: new Date().toISOString()
        };

        if (!formData.name || !formData.type) {
            alert('Please fill in required fields (Name and Type)');
            return;
        }

        const pesticides = JSON.parse(localStorage.getItem('customPesticides') || '[]');
        pesticides.push(formData);
        localStorage.setItem('customPesticides', JSON.stringify(pesticides));

        alert('Pesticide added successfully!');
        window.location.href = '../pesticides/index.html';
    });
});
