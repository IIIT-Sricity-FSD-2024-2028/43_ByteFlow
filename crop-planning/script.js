const STORAGE_KEY = 'crops_data';

const defaultCrops = [
    {
        id: 1,
        name: 'Wheat',
        area: 15,
        sowingDate: '2025-11-15',
        harvestDate: '2026-04-20',
        status: 'growing',
        health: 85,
        season: 'Rabi',
        field: 'Field A'
    },
    {
        id: 2,
        name: 'Rice',
        area: 20,
        sowingDate: '2025-06-10',
        harvestDate: '2025-10-15',
        status: 'harvested',
        health: 100,
        season: 'Kharif',
        field: 'Field B'
    },
    {
        id: 3,
        name: 'Corn',
        area: 10,
        sowingDate: '2026-02-01',
        harvestDate: '2026-06-15',
        status: 'growing',
        health: 72,
        season: 'Rabi',
        field: 'Field C'
    },
    {
        id: 4,
        name: 'Tomatoes',
        area: 5,
        sowingDate: '2025-12-01',
        harvestDate: '2026-03-15',
        status: 'ready',
        health: 95,
        season: 'Rabi',
        field: 'Field D'
    }
];

function getCrops() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        return JSON.parse(stored);
    }
    return [...defaultCrops];
}

function saveCrops(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

let crops = getCrops();

function renderCrops() {
    const grid = document.getElementById('cropsGrid');
    if (!grid) return;
    
    crops = getCrops();
    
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
    
    grid.innerHTML = crops.map(crop => {
        const statusClass = crop.status === 'harvested' ? 'badge-harvested' : 
                           crop.status === 'ready' ? 'badge-ready' : 'badge-growing';
        const imgSrc = cropImages[crop.name] || 'wheat.png';
        
        return `
            <div class="crop-card">
                <div class="crop-header">
                    <div class="crop-title-row">
                        <img src="${imgSrc}" width="32" height="32">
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
            <div class="schedule-item schedule-blue">
                <div class="schedule-info">
                    <img src="wheat.png" height="32" width="32">
                    <div class="schedule-details">
                        <span class="schedule-name">Wheat (Rabi)</span>
                        <span class="schedule-date">Planned: Nov 2026</span>
                    </div>
                </div>
                <span class="schedule-badge">Planned</span>
            </div>
            <div class="schedule-item schedule-green">
                <div class="schedule-info">
                    <img src="rice.png" width="32" height="32">
                    <div class="schedule-details">
                        <span class="schedule-name">Rice (Kharif)</span>
                        <span class="schedule-date">Planned: June 2026</span>
                    </div>
                </div>
                <span class="schedule-badge">Planned</span>
            </div>
        `;
    } else {
        list.innerHTML = plannedCrops.map(crop => `
            <div class="schedule-item schedule-blue">
                <div class="schedule-info">
                    <img src="wheat.png" height="32" width="32">
                    <div class="schedule-details">
                        <span class="schedule-name">${crop.name} (${crop.season || 'Rabi'})</span>
                        <span class="schedule-date">Planned: ${crop.sowingDate}</span>
                    </div>
                </div>
                <span class="schedule-badge">Planned</span>
            </div>
        `).join('');
    }
}

function updateStats() {
    const crops = getCrops();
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

function editCrop(id) {
    crops = getCrops();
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
        
        saveCrops(crops);
        renderCrops();
        alert('Crop updated successfully!');
    }
}

function deleteCrop(id) {
    if (confirm('Are you sure you want to delete this crop?')) {
        crops = getCrops();
        crops = crops.filter(c => c.id !== id);
        saveCrops(crops);
        renderCrops();
        alert('Crop deleted successfully!');
    }
}

document.addEventListener('DOMContentLoaded', function() {
    saveCrops(crops);
    renderCrops();
});