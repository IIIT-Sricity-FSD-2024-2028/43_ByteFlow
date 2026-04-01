document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('fertilizerForm');
    const backButton = document.querySelector('.back-button');

    if (backButton) {
        backButton.addEventListener('click', function() {
            window.location.href = '../fertilizers/index.html';
        });
    }

    form.addEventListener('submit', function(e) {
        e.preventDefault();

        const formData = {
            id: Date.now(),
            name: document.getElementById('fertilizerName').value.trim(),
            type: document.getElementById('fertilizerType').value,
            nutrientContent: document.getElementById('nutrientContent').value.trim(),
            suitableCrops: document.getElementById('suitableCrops').value.trim(),
            applicationMethod: document.getElementById('applicationMethod').value,
            dosage: document.getElementById('dosage').value.trim(),
            timing: document.getElementById('timing').value.trim(),
            cropsStage: document.getElementById('crops').value.trim(),
            description: document.getElementById('description').value.trim(),
            createdAt: new Date().toISOString()
        };

        if (!formData.name || !formData.type) {
            alert('Please fill in required fields (Name and Type)');
            return;
        }

        const fertilizers = JSON.parse(localStorage.getItem('customFertilizers') || '[]');
        fertilizers.push(formData);
        localStorage.setItem('customFertilizers', JSON.stringify(fertilizers));

        alert('Fertilizer added successfully!');
        window.location.href = '../fertilizers/index.html';
    });
});
