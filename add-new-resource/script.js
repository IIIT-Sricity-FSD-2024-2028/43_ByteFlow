document.addEventListener('DOMContentLoaded', function() {
    const STORAGE_KEY = 'resources_data';
    
    const addResourceBtn = document.getElementById('addResourceBtn');
    const resourceForm = document.getElementById('resourceForm');
    
    if (addResourceBtn) {
        addResourceBtn.addEventListener('click', function() {
            const type = document.getElementById('resourceType').value;
            const name = document.getElementById('resourceName').value.trim();
            const quantity = parseInt(document.getElementById('resourceQuantity').value) || 0;
            const unit = document.getElementById('resourceUnit').value.trim() || 'units';
            const threshold = parseInt(document.getElementById('resourceThreshold').value) || 0;
            const location = document.getElementById('resourceLocation').value.trim() || 'Not specified';
            const notes = document.getElementById('resourceNotes').value.trim();
            
            let errors = [];
            
            if (!type) {
                errors.push('Please select a resource type');
            }
            
            if (!name) {
                errors.push('Please enter a resource name');
            }
            
            if (quantity <= 0) {
                errors.push('Please enter a valid quantity');
            }
            
            if (errors.length > 0) {
                alert(errors.join('\n'));
                return;
            }
            
            const resources = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
            
            const maxId = resources.reduce((max, r) => r.id > max ? r.id : max, 0);
            
            const newResource = {
                id: maxId + 1,
                name: name,
                type: type,
                quantity: quantity,
                unit: unit,
                threshold: threshold,
                location: location,
                notes: notes,
                status: quantity <= threshold ? 'low' : 'good'
            };
            
            resources.push(newResource);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(resources));
            
            alert('Resource added successfully!');
            window.location.href = '../resource-management/index.html';
        });
    }
    
    console.log('Add New Resource page loaded');
});