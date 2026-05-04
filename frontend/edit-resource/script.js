document.addEventListener('DOMContentLoaded', async function() {
    const saveResourceBtn = document.getElementById('saveResourceBtn');
    const urlParams = new URLSearchParams(window.location.search);
    const id = urlParams.get('id');

    if (!id) {
        alert('No resource ID provided');
        window.location.href = '../resource-management/index.html';
        return;
    }

    let currentResource = null;

    try {
        currentResource = await api.getResource(id);
        if (!currentResource) {
            alert('Resource not found');
            window.location.href = '../resource-management/index.html';
            return;
        }

        // Pre-fill the form
        document.getElementById('resourceType').value = currentResource.type;
        document.getElementById('resourceName').value = currentResource.name;
        document.getElementById('resourceQuantity').value = currentResource.quantity;
        document.getElementById('resourceUnit').value = currentResource.unit;
        document.getElementById('resourceThreshold').value = currentResource.threshold;
        document.getElementById('resourceLocation').value = currentResource.location || '';
        document.getElementById('resourceNotes').value = currentResource.notes || '';

    } catch (error) {
        console.error('Failed to fetch resource:', error);
        alert('Failed to load resource data.');
    }

    if (saveResourceBtn) {
        saveResourceBtn.addEventListener('click', async function() {
            const type = document.getElementById('resourceType').value;
            const name = document.getElementById('resourceName').value.trim();
            const quantity = parseInt(document.getElementById('resourceQuantity').value) || 0;
            const unit = document.getElementById('resourceUnit').value.trim() || 'units';
            const threshold = parseInt(document.getElementById('resourceThreshold').value) || 0;
            const location = document.getElementById('resourceLocation').value.trim();
            const notes = document.getElementById('resourceNotes').value.trim();
            
            let errors = [];
            
            if (!type) errors.push('Please select a resource type');
            if (!name) errors.push('Please enter a resource name');
            if (quantity < 0) errors.push('Please enter a valid quantity');
            
            if (errors.length > 0) {
                alert(errors.join('\n'));
                return;
            }

            const updatedResource = {
                name: name,
                type: type,
                quantity: quantity,
                unit: unit,
                threshold: threshold,
                location: location || undefined,
                notes: notes || undefined,
                status: quantity <= threshold ? 'low' : 'good'
            };

            try {
                await api.updateResource(id, updatedResource);
                alert('Resource updated successfully!');
                window.location.href = '../resource-management/index.html';
            } catch (error) {
                console.error('Failed to update resource:', error);
                alert('Failed to update resource. Please try again.');
            }
        });
    }

    console.log('Edit Resource page loaded for ID:', id);
});
