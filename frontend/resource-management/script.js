const STORAGE_KEY = 'resources_data';

const defaultResources = [
    {
        id: 1,
        name: 'NPK Fertilizer',
        type: 'fertilizer',
        quantity: 150,
        unit: 'kg',
        threshold: 200,
        status: 'low',
        location: 'Storage Room A'
    },
    {
        id: 2,
        name: 'Irrigation Pipes',
        type: 'equipment',
        quantity: 300,
        unit: 'meters',
        threshold: 500,
        status: 'low',
        location: 'Equipment Shed'
    },
    {
        id: 3,
        name: 'Wheat Seeds',
        type: 'seeds',
        quantity: 500,
        unit: 'kg',
        threshold: 100,
        status: 'good',
        location: 'Seed Store'
    },
    {
        id: 4,
        name: 'Tractor',
        type: 'equipment',
        quantity: 2,
        unit: 'units',
        threshold: 1,
        status: 'good',
        location: 'Vehicle Shed'
    },
    {
        id: 5,
        name: 'Water Tank Capacity',
        type: 'water',
        quantity: 5000,
        unit: 'liters',
        threshold: 3000,
        status: 'good',
        location: 'Water Storage'
    }
];

function getResources() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        return JSON.parse(stored);
    }
    return [...defaultResources];
}

function saveResources(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

let resources = getResources();

function renderResources() {
    const grid = document.getElementById('resourcesGrid');
    if (!grid) return;
    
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
                        <button class="update-stock-btn" onclick="viewResource(${resource.id})">View</button>
                        <button class="edit-btn" onclick="editResource(${resource.id})">Edit</button>
                        <button class="delete-btn" onclick="deleteResource(${resource.id})">Delete</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function addResource(resource) {
    const maxId = resources.reduce((max, r) => r.id > max ? r.id : max, 0);
    resources.push({
        ...resource,
        id: maxId + 1
    });
    saveResources(resources);
    renderResources();
}

function viewResource(id) {
    const resource = resources.find(r => r.id === id);
    if (resource) {
        alert(`Resource Details:\n\nName: ${resource.name}\nType: ${resource.type}\nQuantity: ${resource.quantity} ${resource.unit}\nThreshold: ${resource.threshold} ${resource.unit}\nStatus: ${resource.status}\nLocation: ${resource.location}`);
    }
}

function editResource(id) {
    const resource = resources.find(r => r.id === id);
    if (resource) {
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
        
        resource.name = newName;
        resource.type = newType;
        resource.quantity = quantity;
        resource.threshold = threshold;
        resource.unit = newUnit;
        resource.location = newLocation;
        resource.status = quantity <= threshold ? 'low' : 'good';
        
        saveResources(resources);
        renderResources();
        alert('Resource updated successfully!');
    }
}

function deleteResource(id) {
    if (confirm('Are you sure you want to delete this resource?')) {
        resources = resources.filter(r => r.id !== id);
        saveResources(resources);
        renderResources();
        alert('Resource deleted successfully!');
    }
}

function updateStock(id) {
    const resource = resources.find(r => r.id === id);
    if (resource) {
        const newQuantity = prompt(`Update quantity for ${resource.name}:`, resource.quantity);
        if (newQuantity === null) return;
        
        const quantity = parseInt(newQuantity) || 0;
        resource.quantity = quantity;
        resource.status = quantity <= resource.threshold ? 'low' : 'good';
        
        saveResources(resources);
        renderResources();
        alert('Stock updated successfully!');
    }
}

document.addEventListener('DOMContentLoaded', function() {
    saveResources(resources);
    renderResources();
});