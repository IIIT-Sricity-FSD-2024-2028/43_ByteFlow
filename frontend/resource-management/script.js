async function getResources() {
    try {
        const resources = await api.getResources();
        return resources || [];
    } catch (error) {
        console.error('Failed to fetch resources:', error);
        return [];
    }
}

async function renderResources() {
    const grid = document.getElementById('resourcesGrid');
    if (!grid) return;
    
    try {
        const resources = await getResources();
        
        if (resources.length === 0) {
            grid.innerHTML = '<div class="no-resources">No resources found. Add a new resource to get started.</div>';
            return;
        }
        
        grid.innerHTML = resources.map(resource => {
            const statusClass = resource.status === 'low' ? 'status-low' : 'status-good';
            const statusText = resource.status === 'low' ? 'low' : 'good';
            
            return `
                <div class="resource-card">
                    <div class="card-header">
                        <div class="card-title-group">
                            <h3 class="card-title">${resource.name}</h3>
                            <span class="category-badge">${resource.type}</span>
                        </div>
                        <span class="status-badge ${statusClass}">${statusText}</span>
                    </div>
                    <div class="card-content">
                        <div class="stock-info">
                            <div class="stock-item">
                                <span class="stock-label">Current Stock</span>
                                <span class="stock-value">${resource.quantity} ${resource.unit}</span>
                            </div>
                            <div class="stock-item">
                                <span class="stock-label">Threshold</span>
                                <span class="stock-threshold">${resource.threshold} ${resource.unit}</span>
                            </div>
                        </div>
                        <div class="card-actions">
                            <button class="update-stock-btn" onclick="updateStock(${resource.id})">Update Stock</button>
                            <button class="edit-btn" onclick="editResource(${resource.id})">Edit</button>
                            <button class="delete-btn" onclick="deleteResource(${resource.id})">Delete</button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Failed to render resources:', error);
        grid.innerHTML = '<div class="error"><p>Failed to load resources</p><button onclick="renderResources()">Retry</button></div>';
    }
}

async function addResource(resource) {
    try {
        await api.createResource(resource);
        await renderResources();
        showToast('Resource added successfully!');
    } catch (error) {
        console.error('Failed to add resource:', error);
        showToast('Failed to add resource. Please try again.', 'error');
    }
}

async function viewResource(id) {
    try {
        const resource = await api.getResource(id);
        if (resource) {
            alert(`Resource Details:\n\nName: ${resource.name}\nType: ${resource.type}\nQuantity: ${resource.quantity} ${resource.unit}\nThreshold: ${resource.threshold} ${resource.unit}\nStatus: ${resource.status}\nLocation: ${resource.location}`);
        }
    } catch (error) {
        console.error('Failed to get resource:', error);
        showToast('Failed to load resource details.', 'error');
    }
}

async function editResource(id) {
    try {
        const resource = await api.getResource(id);
        if (!resource) {
            showToast('Resource not found', 'error');
            return;
        }
        
        const newName = prompt('Enter resource name:', resource.name);
        if (newName === null) return;
        
        const newType = prompt('Enter resource type:', resource.type);
        if (newType === null) return;
        
        const newQuantity = prompt('Enter quantity:', resource.quantity);
        if (newQuantity === null) return;
        
        const newThreshold = prompt('Enter threshold:', resource.threshold);
        if (newThreshold === null) return;
        
        const newUnit = prompt('Enter unit (kg, liters, meters, units):', resource.unit);
        if (newUnit === null) return;
        
        const newLocation = prompt('Enter location:', resource.location);
        if (newLocation === null) return;
        
        const quantity = parseInt(newQuantity) || 0;
        const threshold = parseInt(newThreshold) || 0;
        
        await api.updateResource(id, {
            name: newName,
            type: newType,
            quantity,
            threshold,
            unit: newUnit,
            location: newLocation,
            status: quantity <= threshold ? 'low' : 'good'
        });
        
        await renderResources();
        showToast('Resource updated successfully!');
    } catch (error) {
        console.error('Failed to update resource:', error);
        showToast('Failed to update resource. Please try again.', 'error');
    }
}

async function updateStock(id) {
    try {
        const resource = await api.getResource(id);
        if (!resource) {
            showToast('Resource not found', 'error');
            return;
        }
        
        const newQuantity = prompt('Enter new quantity:', resource.quantity);
        if (newQuantity === null) return;
        
        const quantity = parseInt(newQuantity) || 0;
        
        await api.updateResource(id, {
            quantity: quantity,
            status: quantity <= resource.threshold ? 'low' : 'good'
        });
        
        await renderResources();
        showToast('Stock updated successfully!');
    } catch (error) {
        console.error('Failed to update stock:', error);
        showToast('Failed to update stock. Please try again.', 'error');
    }
}

async function deleteResource(id) {
    if (!confirm('Are you sure you want to delete this resource?')) return;
    
    try {
        await api.deleteResource(id);
        await renderResources();
        showToast('Resource deleted successfully!');
    } catch (error) {
        console.error('Failed to delete resource:', error);
        showToast('Failed to delete resource. Please try again.', 'error');
    }
}

async function updateStock(id) {
    try {
        const resource = await api.getResource(id);
        if (!resource) {
            showToast('Resource not found', 'error');
            return;
        }
        
        const newQuantity = prompt(`Update quantity for ${resource.name}:`, resource.quantity);
        if (newQuantity === null) return;
        
        const quantity = parseInt(newQuantity) || 0;
        
        await api.updateResource(id, {
            quantity,
            status: quantity <= resource.threshold ? 'low' : 'good'
        });
        
        await renderResources();
        showToast('Stock updated successfully!');
    } catch (error) {
        console.error('Failed to update stock:', error);
        showToast('Failed to update stock. Please try again.', 'error');
    }
}

function showToast(message, type = 'success') {
    const existingToast = document.querySelector('.toast');
    if (existingToast) existingToast.remove();

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${message}</span><button class="toast-close">&times;</button>`;
    document.body.appendChild(toast);

    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);

    toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
}

document.addEventListener('DOMContentLoaded', async function() {
    await renderResources();
    
    // WebSocket real-time updates
    api.on('resources:change', ({ action, data }) => {
        console.log('Resource change received:', action, data);
        renderResources();
    });
    api.registerSocket(api.getRole(), api.getUserId());
    
    // Fallback polling every 30 seconds
    setInterval(() => {
        console.log('Auto-refreshing resources...');
        renderResources();
    }, 30000);
});