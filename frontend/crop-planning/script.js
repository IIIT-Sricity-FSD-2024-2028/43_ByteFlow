async function getCrops() {
    try {
        const userId = localStorage.getItem('userId');
        const userRole = localStorage.getItem('userRole');
        console.log('getCrops - userId:', userId, 'userRole:', userRole);
        
        const crops = await api.getCrops();
        console.log('getCrops - result:', crops);
        return crops || [];
    } catch (error) {
        console.error('getCrops error:', error);
        return [];
    }
}

const cropImages = {
    'Wheat': 'wheat.png',
    'Rice': 'rice.png',
    'Corn': 'corn.png',
    'Tomatoes': 'tomato.png',
    'Cotton': 'cotton.png',
    'Sugarcane': 'sugarcane.png',
    'Potatoes': 'potato.png',
    'Onions': 'onion.png'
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

let crops = [];
let isLoading = false;

async function renderCrops() {
    const grid = document.getElementById('cropsGrid');
    if (!grid) return;
    
    try {
        console.log('renderCrops - calling getCrops');
        grid.innerHTML = '<div class="loading"><p>Loading crops...</p></div>';
        crops = await getCrops();
        console.log('renderCrops - crops length:', crops.length);
    } catch (error) {
        console.error('renderCrops failed:', error);
        grid.innerHTML = '<div class="error"><p>Failed to load crops. <button onclick="renderCrops()">Retry</button></p></div>';
        return;
    }
    
    if (crops.length === 0) {
        grid.innerHTML = '<div class="no-crops">No crops found. Add a new crop to get started.</div>';
        return;
    }
    
    grid.innerHTML = crops.map(crop => {
        const statusClass = crop.status === 'harvested' ? 'badge-harvested' : 
                           crop.status === 'ready' ? 'badge-ready' : 'badge-growing';
        const cropName = crop.name || crop.cropName || 'Unnamed Crop';
        const imgSrc = cropImages[cropName] || '';
        const emoji = cropEmojis[cropName] || '🌱';
        const health = crop.health !== undefined ? crop.health : 100;
        
        return `
            <div class="crop-card">
                <div class="crop-header">
                    <div class="crop-title-row">
                        ${imgSrc ? `<img src="${imgSrc}" width="32" height="32">` : `<span style="font-size: 24px;">${emoji}</span>`}
                        <h3 class="crop-name">${cropName}</h3>
                        <span class="crop-area">${crop.area || 0} acres</span>
                    </div>
                    <span class="badge ${statusClass}">${crop.status || 'planned'}</span>
                </div>
                <div class="crop-body">
                    <div class="date-row">
                        <div class="date-item">
                            <span class="date-label">Sowing Date</span>
                            <span class="date-value">${crop.sowingDate || crop.plantingDate || 'N/A'}</span>
                        </div>
                        <div class="date-item">
                            <span class="date-label">Harvest Date</span>
                            <span class="date-value">${crop.harvestDate || 'N/A'}</span>
                        </div>
                    </div>
                    <div class="health-row">
                        <div class="health-info">
                            <span class="health-label">Crop Health</span>
                            <span class="health-value">${health}%</span>
                        </div>
                        <div class="health-bar">
                            <div class="health-fill" style="width: ${health}%"></div>
                        </div>
                    </div>
                    <div class="action-buttons">
                        <button class="btn btn-outline" onclick="viewCrop('${crop.id}')">View Details</button>
                        <button class="btn btn-primary" onclick="editCrop('${crop.id}')">Edit</button>
                        <button class="btn btn-danger" onclick="deleteCrop('${crop.id}')">Delete</button>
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
        list.innerHTML = plannedCrops.map(crop => {
            const imgSrc = cropImages[crop.name] || cropImages[crop.cropName] || 'wheat.png';
            return `
                <div class="schedule-item schedule-blue">
                    <div class="schedule-info">
                        <img src="${imgSrc}" height="32" width="32">
                        <div class="schedule-details">
                            <span class="schedule-name">${crop.name || crop.cropName} (${crop.season || 'Rabi'})</span>
                            <span class="schedule-date">Planned: ${crop.sowingDate || 'Not set'}</span>
                        </div>
                    </div>
                    <span class="schedule-badge">Planned</span>
                </div>
            `;
        }).join('');
    }
}

function updateStats() {
    const totalCrops = crops.length;
    const growing = crops.filter(c => c.status === 'growing').length;
    const ready = crops.filter(c => c.status === 'ready').length;
    const totalArea = crops.reduce((sum, c) => sum + (c.area || 0), 0);
    
    const statTotal = document.getElementById('stat-total');
    const statGrowing = document.getElementById('stat-growing');
    const statReady = document.getElementById('stat-ready');
    const statArea = document.getElementById('stat-area');
    
    if (statTotal) statTotal.textContent = totalCrops;
    if (statGrowing) statGrowing.textContent = growing;
    if (statReady) statReady.textContent = ready;
    if (statArea) statArea.textContent = `${totalArea} acres`;
}

function viewCrop(id) {
    window.location.href = '../crop-planning/crop-review/index.html?id=' + id;
}

async function editCrop(id) {
    window.location.href = '../plan-new-crop/index.html?edit=' + id;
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

document.addEventListener('DOMContentLoaded', function() {
    console.log('Crop Planning page loaded');
    
    // Force load userId from localStorage
    const storedUserId = localStorage.getItem('userId');
    const storedRole = localStorage.getItem('userRole');
    console.log('Stored - userId:', storedUserId, 'role:', storedRole);
    
    if (!storedUserId || !storedRole) {
        console.log('Not logged in, redirecting');
        window.location.href = '../farmer-login/index.html';
        return;
    }
    
    renderCrops();
    
    // WebSocket auto-refresh
    api.on('crops:change', ({ action, data }) => {
        console.log('crops:change event received');
        refreshCrops();
    });
    api.registerSocket(api.getRole(), api.getUserId());
    
    // Auto refresh every 30 seconds
    setInterval(() => {
        console.log('Auto-refresh crops');
        refreshCrops();
    }, 30000);
});