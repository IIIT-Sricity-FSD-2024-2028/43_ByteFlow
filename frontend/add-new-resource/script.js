document.addEventListener('DOMContentLoaded', function() {
    const addResourceBtn = document.getElementById('addResourceBtn');
    
    if (addResourceBtn) {
        addResourceBtn.addEventListener('click', async function() {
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
                await dialog.warning(errors.join('\n'), { title: 'Validation Error' });
                return;
            }
            // Map frontend type to backend enum
            const typeMap = {
                'seeds': 'seeds',
                'fertilizer': 'fertilizer',
                'pesticide': 'pesticide',
                'equipment': 'equipment',
                'water': 'water',
                'fuel': 'fuel',
                'other': 'other'
            };
            const backendType = typeMap[type] || 'other';

            const newResource = {
                name: name,
                type: backendType,
                quantity: quantity,
                unit: unit,
                threshold: threshold,
                location: location,
                notes: notes || undefined
            };

            try {
                await api.createResource(newResource);
                if (api.connected && api.socket) {
                    api.socket.emit('resources:change', { action: 'create', data: newResource });
                }
                await dialog.success('Resource added successfully!', { title: 'Success' });
                window.location.href = '../resource-management/index.html';
            } catch (error) {
                console.error('Failed to create resource:', error);
                await dialog.error('Failed to add resource. Please try again.', { title: 'Error' });
            }
            });
            }

            console.log('Add New Resource page loaded');
            });