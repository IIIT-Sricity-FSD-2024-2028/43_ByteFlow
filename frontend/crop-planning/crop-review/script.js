document.addEventListener('DOMContentLoaded', async function () {
    const params = new URLSearchParams(window.location.search);
    const cropId = params.get('id');
    
    if (!cropId) {
        document.querySelector('.crop-details-page').innerHTML = '<div style="text-align:center;padding:40px;"><h2>No crop specified</h2><p>Please select a crop from the Crop Planning page.</p><button onclick="window.location.href=\'../index.html\'">Go Back</button></div>';
        return;
    }
    
    try {
        let crop = await api.getCrop(parseInt(cropId));
        
        if (crop) {
            populateCropDetails(crop);
        } else {
            crop = await getCropFromBackendFallback(cropId);
            if (crop) {
                populateCropDetails(crop);
            } else {
                document.querySelector('.crop-details-page').innerHTML = '<div style="text-align:center;padding:40px;"><h2>Crop not found</h2><p>The selected crop could not be found.</p><button onclick="window.location.href=\'../index.html\'">Go Back</button></div>';
            }
        }
    } catch (error) {
        console.error('Failed to load crop:', error);
        const crop = await getCropFromBackendFallback(cropId);
        if (crop) {
            populateCropDetails(crop);
        } else {
            document.querySelector('.crop-details-page').innerHTML = '<div style="text-align:center;padding:40px;"><h2>Crop not found</h2><p>The selected crop could not be found.</p><button onclick="window.location.href=\'../index.html\'">Go Back</button></div>';
        }
    }

    const manageBtn = document.getElementById('manageCropBtn');
    const editBtn = document.getElementById('editCropBtn');

    if (editBtn && cropId) {
        editBtn.onclick = function() {
            window.location.href = '../../plan-new-crop/index.html?edit=' + cropId;
        };
    }

    if (manageBtn && cropId) {
        manageBtn.onclick = function() {
            window.location.href = '../../modify-crop-timeline/index.html?id=' + cropId;
        };
    }
});

async function getCropFromBackendFallback(cropId) {
    try {
        const crops = await api.getCrops();
        return crops.find(c => c.id === parseInt(cropId) || c.id === cropId);
    } catch (error) {
        console.error('Failed to fetch crops:', error);
        return null;
    }
}

function populateCropDetails(crop) {
    const cropTitle = document.getElementById('cropTitle');
    if (cropTitle) cropTitle.textContent = (crop.name || crop.cropName) + ' Details';
    
    const cropName = document.getElementById('cropName');
    if (cropName) cropName.textContent = crop.name || crop.cropName;
    
    const cropArea = document.getElementById('cropArea');
    if (cropArea) cropArea.textContent = crop.area ? crop.area + ' acres' : (crop.areaInAcres || 'N/A');
    
    const cropStatus = document.getElementById('cropStatus');
    if (cropStatus) {
        cropStatus.textContent = crop.status || 'growing';
        const statusClass = crop.status === 'harvested' ? 'badge-harvested' : 
                        crop.status === 'ready' ? 'badge-ready' : 'badge-growing';
        cropStatus.className = 'badge ' + statusClass;
    }

    const sowingDate = document.getElementById('sowingDate');
    const harvestDate = document.getElementById('harvestDate');
    
    if (sowingDate) sowingDate.textContent = crop.sowingDate || crop.plantingDate || 'N/A';
    if (harvestDate) harvestDate.textContent = crop.harvestDate || 'N/A';

    if (sowingDate && harvestDate) {
        const sowing = new Date(crop.sowingDate || crop.plantingDate);
        const harvest = new Date(crop.harvestDate);
        const daysDiff = Math.ceil((harvest - sowing) / (1000 * 60 * 60 * 24));
        const growthDuration = document.getElementById('growthDuration');
        if (growthDuration) growthDuration.textContent = daysDiff > 0 ? daysDiff + ' days' : 'N/A';

        const today = new Date();
        const daysRemaining = Math.ceil((harvest - today) / (1000 * 60 * 60 * 24));
        const daysRemEl = document.getElementById('daysRemaining');
        if (daysRemEl) daysRemEl.textContent = daysRemaining > 0 ? daysRemaining + ' days' : 'Ready';
    }

    const healthPath = document.getElementById('healthPath');
    const healthValue = crop.health || crop.healthStatus || 85;
    if (healthPath) healthPath.setAttribute('stroke-dasharray', healthValue + ', 100');
    
    const healthPercent = document.getElementById('healthPercent');
    if (healthPercent) healthPercent.textContent = healthValue + '%';

    const growthStage = document.getElementById('growthStage');
    if (growthStage) growthStage.textContent = crop.growthStage || (crop.status === 'harvested' ? 'Harvested' : 'Growing');

    const lastInspection = document.getElementById('lastInspection');
    if (lastInspection) lastInspection.textContent = crop.lastInspection || new Date().toISOString().split('T')[0];

    const fieldArea = document.getElementById('fieldArea');
    if (fieldArea) fieldArea.textContent = crop.area ? crop.area + ' acres' : (crop.areaInAcres || 'N/A');

    const fieldLocation = document.getElementById('fieldLocation');
    if (fieldLocation) fieldLocation.textContent = crop.field || crop.fieldLocation || 'Not specified';

    const soilType = document.getElementById('soilType');
    if (soilType) soilType.textContent = crop.soilType || 'Not specified';

    const irrigationMethod = document.getElementById('irrigationMethod');
    if (irrigationMethod) irrigationMethod.textContent = crop.irrigationType || crop.irrigationMethod || 'Not specified';

    const cropSeason = document.getElementById('cropSeason');
    if (cropSeason) cropSeason.textContent = crop.season || 'Not specified';

    const cropCategory = document.getElementById('cropCategory');
    if (cropCategory) cropCategory.textContent = crop.category || 'Cereal';

    const cropVariety = document.getElementById('cropVariety');
    if (cropVariety) cropVariety.textContent = crop.variety || 'Not specified';

    const expectedYield = document.getElementById('expectedYield');
    if (expectedYield) expectedYield.textContent = crop.expectedYield || 'Not specified';

    const activitiesList = document.getElementById('activitiesList');
    if (activitiesList) {
        activitiesList.innerHTML = '';
        
        const activities = crop.activities || [
            { name: 'Initial Planting', date: crop.sowingDate || crop.plantingDate, type: 'inspection' }
        ];
        
        activities.forEach(activity => {
            const activityItem = document.createElement('div');
            activityItem.className = 'activity-item';
            activityItem.innerHTML = `
                <div class="activity-icon activity-${activity.type || 'inspection'}"></div>
                <div class="activity-details">
                    <span class="activity-name">${activity.name}</span>
                    <span class="activity-date">${activity.date}</span>
                </div>
                <span class="activity-status completed">Completed</span>
            `;
            activitiesList.appendChild(activityItem);
        });
    }
}