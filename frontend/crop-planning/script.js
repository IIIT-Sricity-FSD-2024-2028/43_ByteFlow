async function getCrops() {
    try {
        const crops = await api.getCrops();
        return crops || [];
    } catch (error) {
        console.error('Failed to fetch crops:', error);
        return [];
    }
}

let crops = [];
let isLoading = false;

async function renderCrops() {
    const grid = document.getElementById('cropsGrid');
    if (!grid) return;
    
    crops = await getCrops();
    
    if (crops.length === 0) {
        grid.innerHTML = '<div class="no-crops">No crops found. Add a new crop to get started.</div>';
        return;
    }
    
    const cropImages = {
        'Wheat': 'wheat.png',
        'Rice': 'rice.png',
        'Corn': 'corn.png',
        'Tomatoes': 'tomato.png'
    };
    const cropEmojis = {
        'Wheat': '🌾',
        'Rice': '🍚',
        'Corn': '🌽',
        'Tomatoes': '🍅',
        'Cotton': '🧵',
        'Sugarcane': '🎋',
        'Potatoes': '🥔',
        'Onions': '🧅'
    };
    
    grid.innerHTML = crops.map(crop => {
        const statusClass = crop.status === 'harvested' ? 'badge-harvested' : 
                           crop.status === 'ready' ? 'badge-ready' : 'badge-growing';
        const imgSrc = cropImages[crop.name] || '';
        const emoji = cropEmojis[crop.name] || '🌱';
        
        return `
            <div class="crop-card">
                <div class="crop-header">
                    <div class="crop-title-row">
                        ${imgSrc ? `<img src="${imgSrc}" width="32" height="32">` : `<span style="font-size: 24px;">${emoji}</span>`}
                        <h3 class="crop-name">${crop.name}</h3>
                        <span class="crop-area">${crop.area} acres</span>
                    </div>
                    <span class="badge ${statusClass}">${crop.status}</span>
                </div>
                <div class="crop-body">
                    <div class="date-row">
                        <div class="date-item">
                            <span class="date-label">Sowing Date</span>
                            <span class="date-value">${crop.sowingDate}</span>
                        </div>
                        <div class="date-item">
                            <span class="date-label">Harvest Date</span>
                            <span class="date-value">${crop.harvestDate}</span>
                        </div>
                    </div>
                    <div class="health-row">
                        <div class="health-info">
                            <span class="health-label">Crop Health</span>
                            <span class="health-value">${crop.health}%</span>
                        </div>
                        <div class="health-bar">
                            <div class="health-fill" style="width: ${crop.health}%"></div>
                        </div>
                    </div>
                    <div class="action-buttons">
                        <button class="btn btn-outline" onclick="viewCrop(${crop.id})">View Details</button>
                        <button class="btn btn-primary" onclick="editCrop(${crop.id})">Edit</button>
                        <button class="btn btn-danger" onclick="deleteCrop(${crop.id})">Delete</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    renderSchedule();
    updateStats();
}

function renderSchedule() {
    const list = document.getElementById('scheduleList');
    if (!list) return;

    const plannedCrops = crops.filter(c => c.status === 'planned');

    if (plannedCrops.length === 0) {
        list.innerHTML = `
            <div class="no-schedule" style="text-align: center; padding: 20px; color: #666;">
                <p>No crops planned yet. Add a new crop to get started.</p>
            </div>
        `;
    } else {
        list.innerHTML = plannedCrops.map(crop => `
            <div class="schedule-item schedule-blue">
                <div class="schedule-info">
                    <img src="wheat.png" height="32" width="32">
                    <div class="schedule-details">
                        <span class="schedule-name">${crop.name} (${crop.season || 'Rabi'})</span>
                        <span class="schedule-date">Planned: ${crop.sowingDate || 'Not set'}</span>
                    </div>
                </div>
                <span class="schedule-badge">Planned</span>
            </div>
        `).join('');
    }
}

function updateStats() {
    // Use the already fetched crops array
    const totalCrops = crops.length;
    const growing = crops.filter(c => c.status === 'growing').length;
    const ready = crops.filter(c => c.status === 'ready').length;
    const totalArea = crops.reduce((sum, c) => sum + (c.area || 0), 0);
    
    const statValues = document.querySelectorAll('.stat-value');
    if (statValues.length >= 4) {
        statValues[0].textContent = totalCrops;
        statValues[1].textContent = growing;
        statValues[2].textContent = ready;
        statValues[3].textContent = `${totalArea} acres`;
    }
}

function viewCrop(id) {
    window.location.href = `./crop-review/index.html?id=${id}`;
}

async function editCrop(id) {
    crops = await getCrops();
    const crop = crops.find(c => c.id === id);
    if (crop) {
        const newName = prompt('Enter crop name:', crop.name);
        if (newName === null) return;
        
        const newArea = prompt('Enter area (acres):', crop.area);
        if (newArea === null) return;
        
        const newSeason = prompt('Enter season (Kharif/Rabi/Zaid):', crop.season || 'Rabi');
        if (newSeason === null) return;
        
        const newField = prompt('Enter field:', crop.field || 'Field A');
        if (newField === null) return;
        
        const newSowing = prompt('Enter sowing date (YYYY-MM-DD):', crop.sowingDate);
        if (newSowing === null) return;
        
        const newHarvest = prompt('Enter harvest date (YYYY-MM-DD):', crop.harvestDate);
        if (newHarvest === null) return;
        
        const newStatus = prompt('Enter status (growing/ready/harvested/planned):', crop.status);
        if (newStatus === null) return;
        
        const newHealth = prompt('Enter health (%):', crop.health);
        if (newHealth === null) return;
        
        crop.name = newName;
        crop.area = parseInt(newArea) || 0;
        crop.season = newSeason;
        crop.field = newField;
        crop.sowingDate = newSowing;
        crop.harvestDate = newHarvest;
        crop.status = newStatus;
        crop.health = parseInt(newHealth) || 0;
        
        await api.updateCrop(id, crop);
        renderCrops();
        alert('Crop updated successfully!');
    }
}

async function deleteCrop(id) {
    try {
        await api.deleteCrop(id);
        await renderCrops();
        alert('Crop deleted successfully!');
    } catch (error) {
        handleApiError(error, 'delete');
    }
}

async function refreshCrops() {
    if (isLoading) return;
    isLoading = true;
    showLoading(true);
    try {
        await renderCrops();
    } finally {
        isLoading = false;
        showLoading(false);
    }
}

function showLoading(show) {
    const grid = document.getElementById('cropsGrid');
    if (!grid) return;
    if (show) {
        grid.innerHTML = '<div class="loading"><p>Loading crops...</p></div>';
    }
}

function showError(message) {
    const grid = document.getElementById('cropsGrid');
    if (grid) {
        grid.innerHTML = `<div class="error"><p>${message}</p><button onclick="refreshCrops()">Retry</button></div>`;
    }
}

async function handleApiError(error, operation = 'fetch') {
    console.error(`Failed to ${operation} crops:`, error);
    showError(`Failed to ${operation} crops. Please try again.`);
}

if (confirm('Are you sure you want to delete this crop?')) {
    try {
        await api.deleteCrop(id);
        await renderCrops();
        alert('Crop deleted successfully!');
    } catch (error) {
        handleApiError(error, 'delete');
    }
}

document.addEventListener('DOMContentLoaded', function() {
    renderCrops();
    
    // WebSocket auto-refresh on crop changes
    api.on('crops:change', ({ action, data }) => {
        console.log('Crop change received:', action, data);
        refreshCrops();
    });
    api.registerSocket('Farmer');
    
    // Fallback polling every 30 seconds
    setInterval(() => {
        console.log('Auto-refreshing crops...');
        refreshCrops();
    }, 30000);
});