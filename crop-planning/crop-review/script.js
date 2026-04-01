document.addEventListener('DOMContentLoaded', function () {
    const params = new URLSearchParams(window.location.search);
    const cropId = params.get('id');

    const cropData = getCropData(cropId);
    if (cropData) {
        populateCropDetails(cropData);
    }

    const manageBtn = document.getElementById('manageCropBtn');
    if (manageBtn && cropId) {
        manageBtn.onclick = function() {
            window.location.href = '../../modify-crop-timeline/index.html';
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
    document.getElementById('cropIcon').src = crop.icon;
    document.getElementById('cropArea').textContent = crop.area;
    
    const statusBadge = document.getElementById('cropStatus');
    statusBadge.textContent = crop.status;
    statusBadge.className = 'badge ' + crop.statusClass;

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
    healthPath.setAttribute('stroke-dasharray', crop.health + ', 100');
    document.getElementById('healthPercent').textContent = crop.health + '%';

    document.getElementById('growthStage').textContent = crop.growthStage;
    document.getElementById('lastInspection').textContent = crop.lastInspection;

    document.getElementById('fieldArea').textContent = crop.area;
    document.getElementById('fieldLocation').textContent = crop.fieldLocation;
    document.getElementById('soilType').textContent = crop.soilType;
    document.getElementById('irrigationMethod').textContent = crop.irrigationMethod || crop.dripMethod || 'N/A';

    document.getElementById('cropSeason').textContent = crop.season;
    document.getElementById('cropCategory').textContent = crop.category;
    document.getElementById('cropVariety').textContent = crop.variety;
    document.getElementById('expectedYield').textContent = crop.expectedYield;

    const activitiesList = document.getElementById('activitiesList');
    activitiesList.innerHTML = '';
    
    crop.activities.forEach(activity => {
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