/**
 * Resource Management Script
 * Handles loading, rendering, and CRUD operations for resources
 */

async function getResources() {
    try {
        const resources = await api.getResources();
        console.log('Resources loaded:', resources);
        return resources || [];
    } catch (error) {
        console.error('Failed to fetch resources:', error);
        const tableBody = document.getElementById('resourcesGrid');
        if (tableBody) {
            tableBody.innerHTML = `<div class="error">Failed to load resources: ${error.message} <button onclick="renderResources()">Retry</button></div>`;
        }
        return [];
    }
}

async function renderResources() {
    const tableBody = document.getElementById('resourcesGrid');
    if (!tableBody) return;
    
    try {
        const resources = await getResources();
        
        if (resources.length === 0) {
            tableBody.innerHTML = '<div class="no-resources">No resources found. Add a new resource to get started.</div>';
            return;
        }
        
        tableBody.innerHTML = resources.map(resource => {
            const statusClass = resource.status === 'low' ? 'status-low' : 'status-good';
            const statusText = resource.status === 'low' ? 'Low' : 'Good';
            
            return `
                <div class="resource-card" data-resource-id="${resource.id}">
                    <div class="card-header">
                        <h3 class="resource-name">${resource.name}</h3>
                        <span class="status-badge ${statusClass}">${statusText}</span>
                    </div>
                    <div class="card-body">
                        <p class="resource-meta">
                            <strong>Category:</strong> <span class="category-badge">${resource.type}</span>
                        </p>
                        <p class="resource-meta">
                            <strong>Stock Level:</strong> <span class="stock-value">${resource.quantity} ${resource.unit}</span>
                            <span class="stock-threshold">(Threshold: ${resource.threshold})</span>
                        </p>
                    </div>
                    <div class="card-actions">
                        <button class="action-btn view-btn" onclick="viewResourceDetails(${resource.id})">View</button>
                        <button class="action-btn edit-btn" onclick="editResource(${resource.id})">Edit</button>
                        <button class="action-btn delete-btn" onclick="deleteResource(${resource.id})">Delete</button>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Failed to render resources:', error);
        tableBody.innerHTML = '<div class="error">Failed to load resources <button onclick="renderResources()">Retry</button></div>';
    }
}

async function viewResourceDetails(id) {
    try {
        const resource = await api.getResource(id);
        if (resource) {
            // Filter out internal fields and format keys for display
            const displayFields = Object.entries(resource)
                .filter(([key, value]) => !['id', 'createdAt', 'updatedAt', 'userId'].includes(key) && value !== null && value !== '')
                .map(([key, value]) => {
                    const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
                    return `<div class="detail-row"><span class="detail-label">${label}:</span> <span class="detail-value">${value}</span></div>`;
                }).join('');

            const detailsHtml = `
                <div class="view-modal-content">
                    <div class="modal-header">
                        <h3>Resource Details</h3>
                        <button class="close-btn" onclick="document.getElementById('viewDetailsModal').remove()">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div class="details-list">
                            ${displayFields}
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button class="btn-close" onclick="document.getElementById('viewDetailsModal').remove()">Close</button>
                    </div>
                </div>
            `;
            
            const modal = document.createElement('div');
            modal.id = 'viewDetailsModal';
            modal.className = 'modal-overlay-custom';
            modal.innerHTML = detailsHtml;
            document.body.appendChild(modal);
            
            modal.addEventListener('click', function(e) {
                if (e.target === modal) modal.remove();
            });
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
    const confirmed = await dialog.confirm('Are you sure you want to delete this resource?', {
        title: 'Delete Resource',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        destructive: true
    });
    if (!confirmed) return;
    
    const row = document.querySelector(`div[data-resource-id="${id}"]`);
    if (row) {
        row.style.opacity = '0.5';
        row.style.pointerEvents = 'none';
    }

    try {
        await api.deleteResource(id);
        if (row) row.remove();
        showToast('Resource deleted successfully!');
        
        const tableBody = document.getElementById('resourcesGrid');
        if (tableBody && tableBody.children.length === 0) {
            await renderResources();
        }
    } catch (error) {
        console.error('Failed to delete resource:', error);
        if (row) {
            row.style.opacity = '1';
            row.style.pointerEvents = 'auto';
        }
        showToast('Failed to delete resource. ' + (error.message || 'Please try again.'), 'error');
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

    const closeBtn = toast.querySelector('.toast-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => toast.remove());
    }
}

document.addEventListener('DOMContentLoaded', async function() {
    // Initialize socket connection for real-time updates
    try {
        await api.ensureSocketConnected();
        console.log('Socket connected for resource management');
    } catch (e) {
        console.warn('Socket connection failed, real-time updates may be delayed');
    }

    await renderResources();
    
    // WebSocket real-time updates
    api.on('resources:change', ({ action, data }) => {
        console.log('Resource change received:', action, data);
        renderResources();
    });
    
    const role = api.getRole();
    const userId = api.getUserId();
    if (role && userId) {
        api.registerSocket(role, userId);
    }
    
    // Fallback polling every 60 seconds
    setInterval(() => {
        console.log('Auto-refreshing resources...');
        renderResources();
    }, 60000);
});
