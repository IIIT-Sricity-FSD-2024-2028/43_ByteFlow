document.addEventListener('DOMContentLoaded', function () {
    const STORAGE_KEY = 'crops_data';
    
    const params = new URLSearchParams(window.location.search);
    const cropId = params.get('id');
    
    if (!cropId) {
        document.querySelector('.crop-details-page').innerHTML = '<div style="text-align:center;padding:40px;"><h2>No crop specified</h2><p>Please select a crop from the Crop Planning page.</p><button onclick="window.location.href=\'../index.html\'">Go Back</button></div>';
        return;
    }
    
    const crops = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    const crop = crops.find(c => c.id === parseInt(cropId));
    
    if (crop) {
        populateCropDetails(crop);
    } else {
        const cropData = getCropData(cropId);
        if (cropData) {
            populateCropDetails(cropData);
        } else {
            document.querySelector('.crop-details-page').innerHTML = '<div style="text-align:center;padding:40px;"><h2>Crop not found</h2><p>The selected crop could not be found.</p><button onclick="window.location.href=\'../index.html\'">Go Back</button></div>';
        }
    }

    const manageBtn = document.getElementById('manageCropBtn');
    if (manageBtn && cropId) {
        manageBtn.onclick = function() {
            window.location.href = '../../modify-crop-timeline/index.html?id=' + cropId;
        };
    }
});

function getCropData(cropId) {
    const crops = {
        wheat: {
            id: 'wheat',
            name: 'Wheat',
            icon: '../crop-planning/Assets/wheat.png',
            area: '15 acres',
            status: 'growing',
            statusClass: 'badge-growing',
            sowingDate: '2025-11-15',
            harvestDate: '2026-04-20',
            health: 85,
            growthStage: 'Vegetative',
            lastInspection: '2026-03-01',
            fieldLocation: 'North Field - Plot A',
            soilType: 'Loamy',
            irrigationMethod: 'Drip Irrigation',
            season: 'Rabi',
            category: 'Cereal',
            variety: 'HD-2967',
            expectedYield: '45 quintals/acre',
            activities: [
                { name: 'Fertilizer Application', date: '2026-02-28', type: 'fertilizer' },
                { name: 'Irrigation', date: '2026-02-25', type: 'irrigation' },
                { name: 'Pest Control', date: '2026-02-20', type: 'pest' },
                { name: 'Field Inspection', date: '2026-03-01', type: 'inspection' }
            ]
        },
        rice: {
            id: 'rice',
            name: 'Rice',
            icon: '../crop-planning/Assets/rice.png',
            area: '20 acres',
            status: 'harvested',
            statusClass: 'badge-harvested',
            sowingDate: '2025-06-10',
            harvestDate: '2025-10-15',
            health: 100,
            growthStage: 'Harvested',
            lastInspection: '2025-10-14',
            fieldLocation: 'South Field - Plot B',
            soilType: 'Clay',
            irrigationMethod: 'Flood Irrigation',
            season: 'Kharif',
            category: 'Cereal',
            variety: 'Pusa Basmati-1',
            expectedYield: '30 quintals/acre',
            activities: [
                { name: 'Harvesting', date: '2025-10-15', type: 'inspection' },
                { name: 'Field Clearing', date: '2025-10-18', type: 'fertilizer' },
                { name: 'Post-Harvest Storage', date: '2025-10-20', type: 'irrigation' }
            ]
        },
        corn: {
            id: 'corn',
            name: 'Corn',
            icon: '../crop-planning/Assets/corn.png',
            area: '10 acres',
            status: 'growing',
            statusClass: 'badge-growing',
            sowingDate: '2026-02-01',
            harvestDate: '2026-06-15',
            health: 72,
            growthStage: 'Vegetative',
            lastInspection: '2026-03-10',
            fieldLocation: 'East Field - Plot C',
            soilType: 'Sandy Loam',
            irrigationMethod: 'Sprinkler',
            season: 'Zaid',
            category: 'Cereal',
            variety: 'DKC-9081',
            expectedYield: '50 quintals/acre',
            activities: [
                { name: 'Fertilizer Application', date: '2026-02-15', type: 'fertilizer' },
                { name: 'Irrigation', date: '2026-02-20', type: 'irrigation' },
                { name: 'Pest Monitoring', date: '2026-03-05', type: 'pest' }
            ]
        },
        tomatoes: {
            id: 'tomatoes',
            name: 'Tomatoes',
            icon: '../crop-planning/Assets/tomato.png',
            area: '5 acres',
            status: 'ready',
            statusClass: 'badge-ready',
            sowingDate: '2025-12-01',
            harvestDate: '2026-03-15',
            health: 95,
            growthStage: 'Ready for Harvest',
            lastInspection: '2026-03-12',
            fieldLocation: 'Greenhouse - Section A',
            soilType: 'Loamy',
            dripMethod: 'Drip Irrigation',
            season: 'Winter',
            category: 'Vegetable',
            variety: 'Roma',
            expectedYield: '150 quintals/acre',
            activities: [
                { name: 'Harvest Ready Check', date: '2026-03-12', type: 'inspection' },
                { name: 'Irrigation', date: '2026-03-10', type: 'irrigation' },
                { name: 'Pest Control', date: '2026-03-05', type: 'pest' }
            ]
        }
    };

    return crops[cropId] || null;
}

function populateCropDetails(crop) {
    document.getElementById('cropTitle').textContent = crop.name + ' Details';
    document.getElementById('cropName').textContent = crop.name;
    
    const cropArea = crop.area + ' acres' || crop.area;
    document.getElementById('cropArea').textContent = cropArea;
    
    const statusBadge = document.getElementById('cropStatus');
    statusBadge.textContent = crop.status;
    
    const statusClass = crop.status === 'harvested' ? 'badge-harvested' : 
                       crop.status === 'ready' ? 'badge-ready' : 'badge-growing';
    statusBadge.className = 'badge ' + statusClass;

    document.getElementById('sowingDate').textContent = crop.sowingDate;
    document.getElementById('harvestDate').textContent = crop.harvestDate;

    const sowingDate = new Date(crop.sowingDate);
    const harvestDate = new Date(crop.harvestDate);
    const daysDiff = Math.ceil((harvestDate - sowingDate) / (1000 * 60 * 60 * 24));
    document.getElementById('growthDuration').textContent = daysDiff + ' days';

    const today = new Date();
    const daysRemaining = Math.ceil((harvestDate - today) / (1000 * 60 * 60 * 24));
    document.getElementById('daysRemaining').textContent = daysRemaining > 0 ? daysRemaining + ' days' : 'Ready';

    const healthPath = document.getElementById('healthPath');
    const healthValue = crop.health || 85;
    healthPath.setAttribute('stroke-dasharray', healthValue + ', 100');
    document.getElementById('healthPercent').textContent = healthValue + '%';

    document.getElementById('growthStage').textContent = crop.growthStage || (crop.status === 'harvested' ? 'Harvested' : 'Growing');
    document.getElementById('lastInspection').textContent = crop.lastInspection || new Date().toISOString().split('T')[0];

    document.getElementById('fieldArea').textContent = cropArea;
    document.getElementById('fieldLocation').textContent = crop.field || crop.fieldLocation || 'Not specified';
    document.getElementById('soilType').textContent = crop.soilType || 'Not specified';
    document.getElementById('irrigationMethod').textContent = crop.irrigationType || crop.irrigationMethod || 'Not specified';

    document.getElementById('cropSeason').textContent = crop.season || 'Not specified';
    document.getElementById('cropCategory').textContent = crop.category || 'Cereal';
    document.getElementById('cropVariety').textContent = crop.variety || 'Not specified';
    document.getElementById('expectedYield').textContent = crop.expectedYield || 'Not specified';

    const activitiesList = document.getElementById('activitiesList');
    activitiesList.innerHTML = '';
    
    const activities = crop.activities || [
        { name: 'Initial Planting', date: crop.sowingDate, type: 'inspection' }
    ];
    
    activities.forEach(activity => {
        const activityItem = document.createElement('div');
        activityItem.className = 'activity-item';
        activityItem.innerHTML = `
            <div class="activity-icon activity-${activity.type}"></div>
            <div class="activity-details">
                <span class="activity-name">${activity.name}</span>
                <span class="activity-date">${activity.date}</span>
            </div>
            <span class="activity-status completed">Completed</span>
        `;
        activitiesList.appendChild(activityItem);
    });
}