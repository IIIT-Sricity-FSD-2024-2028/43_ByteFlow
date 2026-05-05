async function getResources() {
    try {
        const resources = await api.getResources();
        console.log('Resources loaded:', resources);
        return resources || [];
    } catch (error) {
        console.error('Failed to fetch resources:', error);
        const grid = document.getElementById('resourcesGrid');
        if (grid) {
            grid.innerHTML = `<div class="error"><p>Failed to load resources: ${error.message}</p><button onclick="renderResources()">Retry</button></div>`;
        }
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
            
            const userRole = api.getRole();
            const canManage = ['Farmer', 'Supervisor', 'Superuser'].includes(userRole);
            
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
                            ${canManage ? `
                                <button class="update-stock-btn" onclick="updateStock(${resource.id})">Update Stock</button>
                                <button class="edit-btn" onclick="editResource(${resource.id})">Edit</button>
                                <button class="delete-btn" onclick="deleteResource(${resource.id})">Delete</button>
                            ` : '<button class="view-btn" onclick="viewResource(' + resource.id + ')">View Details</button>'}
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

function editResource(id) {
    window.location.href = `../edit-resource/index.html?id=${id}`;
}

async function deleteResource(id) {
    if (!confirm('Are you sure you want to delete this resource?')) return;
    
    // Find the card element and hide it immediately for optimistic UI
    const cards = document.querySelectorAll('.resource-card');
    let targetCard = null;
    
    // Search for the card containing the delete button with this id
    for (const card of cards) {
        const deleteBtn = card.querySelector(`.delete-btn[onclick*="${id}"]`);
        if (deleteBtn) {
            targetCard = card;
            break;
        }
    }
    
    if (targetCard) {
        targetCard.style.opacity = '0.5';
        targetCard.style.pointerEvents = 'none';
    }

    try {
        await api.deleteResource(id);
        if (targetCard) targetCard.remove();
        showToast('Resource deleted successfully!');
        
        // Check if there are any cards left, if not, re-render to show "No resources" message
        if (document.querySelectorAll('.resource-card').length === 0) {
            await renderResources();
        }
    } catch (error) {
        console.error('Failed to delete resource:', error);
        if (targetCard) {
            targetCard.style.opacity = '1';
            targetCard.style.pointerEvents = 'auto';
        }
        showToast('Failed to delete resource. ' + (error.message || 'Please try again.'), 'error');
    }
}

let currentUpdateResourceId = null;

function adjustQuantity(change) {
    const input = document.getElementById('newQuantity');
    if (!input) return;
    const current = parseInt(input.value) ||0;
    const newVal = Math.max(0, current + change);
    input.value = newVal;
}

function closeUpdateStockModal() {
    const modal = document.getElementById('updateStockModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }
    currentUpdateResourceId = null;
}

async function confirmStockUpdate() {
    if (!currentUpdateResourceId) return;
    
    const newQuantity = parseInt(document.getElementById('newQuantity').value) ||0;
    
    try {
        const resource = await api.getResource(currentUpdateResourceId);
        await api.updateResource(currentUpdateResourceId, {
            quantity: newQuantity,
            status: newQuantity <= resource.threshold ? 'low' : 'good'
        });
        
        closeUpdateStockModal();
        await renderResources();
        showToast('Stock updated successfully!');
    } catch (error) {
        console.error('Failed to update stock:', error);
        showToast('Failed to update stock. Please try again.', 'error');
    }
}

// Make functions globally available
window.adjustQuantity = adjustQuantity;
window.confirmStockUpdate = confirmStockUpdate;
window.closeUpdateStockModal = closeUpdateStockModal;

async function updateStock(id) {
    try {
        const resource = await api.getResource(id);
        if (!resource) {
            showToast('Resource not found', 'error');
            return;
        }
        
        currentUpdateResourceId = id;
        
        // Populate modal with resource info
        const resourceInfo = document.getElementById('updateResourceInfo');
        const quantityInput = document.getElementById('newQuantity');
        const unitLabel = document.getElementById('quantityUnit');
        
        if (resourceInfo) {
            resourceInfo.innerHTML = `
                <div class="resource-name">${resource.name}</div>
                <div class="current-stock">Current Stock: ${resource.quantity} ${resource.unit}</div>
            `;
        }
        if (quantityInput) quantityInput.value = resource.quantity;
        if (unitLabel) unitLabel.textContent = resource.unit || '';
        
        // Show modal
        const modal = document.getElementById('updateStockModal');
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    } catch (error) {
        console.error('Failed to open update modal:', error);
        showToast('Failed to load resource details.', 'error');
    }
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