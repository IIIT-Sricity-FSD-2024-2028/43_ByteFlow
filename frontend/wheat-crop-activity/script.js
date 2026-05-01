document.addEventListener('DOMContentLoaded', async () => {
    console.log('Wheat Crop Activity Loaded');
    
    const params = new URLSearchParams(window.location.search);
    const cropId = params.get('id');
    
    if (cropId) {
        await loadCrop(parseInt(cropId));
    } else {
        await loadFirstCrop();
    }
    
    async function loadFirstCrop() {
        try {
            const crops = await api.getCrops();
            if (crops && crops.length > 0) {
                await loadCrop(crops[0].id);
            } else {
                showNoCropMessage();
            }
        } catch (error) {
            console.error('Failed to load crops:', error);
            showNoCropMessage();
        }
    }
    
    async function loadCrop(id) {
        try {
            const crop = await api.getCrop(id);
            if (crop) {
                populateCropDetails(crop);
                renderTimeline(crop.activities || []);
            } else {
                showNoCropMessage();
            }
        } catch (error) {
            console.error('Failed to load crop:', error);
            showNoCropMessage();
        }
    }
    
    function populateCropDetails(crop) {
        document.getElementById('cropTitle').textContent = crop.name || crop.cropName || 'Unknown Crop';
        document.getElementById('cropSubtitle').textContent = `${crop.variety || 'Standard'} • ${crop.soilType || 'Not specified'}`;
        
        const statusBadge = document.getElementById('cropStatusBadge');
        const status = crop.status || 'Active';
        statusBadge.textContent = status.charAt(0).toUpperCase() + status.slice(1);
        statusBadge.className = `badge badge-${status === 'Active' || status === 'growing' ? 'active' : status}`;
        
        document.getElementById('cropArea').textContent = crop.area ? `${crop.area} acres` : '-';
        document.getElementById('cropSowingDate').textContent = crop.sowingDate || '-';
        document.getElementById('cropHarvestDate').textContent = crop.harvestDate || '-';
        document.getElementById('cropVariety').textContent = crop.variety || '-';
        document.getElementById('cropSoilType').textContent = crop.soilType || '-';
        
        const healthEl = document.getElementById('cropHealth');
        const health = crop.health || 0;
        healthEl.textContent = `${health}%`;
        healthEl.className = `value health-${health >= 70 ? 'good' : health >= 40 ? 'medium' : 'low'}`;

        // Update growth stage and progress bar
        const healthFill = document.querySelector('.health-fill');
        const healthText = document.querySelector('.health-progress .health-value');
        if (healthFill) healthFill.style.width = `${health}%`;
        if (healthText) healthText.textContent = `${health}%`;

        const statValues = document.querySelectorAll('.health-stat .stat-value');
        if (statValues[0]) statValues[0].textContent = crop.growthStage || 'Growing';
        
        // Calculate days remaining
        if (crop.harvestDate) {
            const today = new Date();
            const harvest = new Date(crop.harvestDate);
            const diff = Math.ceil((harvest - today) / (1000 * 60 * 60 * 24));
            if (statValues[1]) statValues[1].textContent = diff > 0 ? `~${diff} days` : 'Ready';
        }
    }

    // WebSocket refresh
    api.on('crops:change', (data) => {
        console.log('Crops changed, refreshing activity view');
        const urlParams = new URLSearchParams(window.location.search);
        const currentId = urlParams.get('id');
        if (currentId) {
            loadCrop(parseInt(currentId));
        } else {
            loadFirstCrop();
        }
    });
    api.registerSocket(api.getRole(), api.getUserId());
    
    function renderTimeline(activities) {
        const container = document.getElementById('timelineList');
        const titleEl = document.getElementById('timelineTitle');
        
        if (!activities || activities.length === 0) {
            container.innerHTML = '<div class="no-activities">No activities recorded yet. Add activities from Crop Planning.</div>';
            return;
        }
        
        titleEl.textContent = `Activity Timeline (${activities.length} activities)`;
        
        container.innerHTML = activities.map((activity, index) => {
            const statusClass = activity.status === 'completed' ? 'completed' : 
                              activity.status === 'in-progress' ? 'in-progress' : 'pending';
            const statusText = activity.status === 'completed' ? 'Done' : 
                             activity.status === 'in-progress' ? 'In Progress' : 'Pending';
            
            return `
                <div class="timeline-item">
                    <div class="timeline-dot"></div>
                    <div class="timeline-card">
                        <div class="timeline-header">
                            <h4>${activity.name || activity.title || 'Activity ' + (index + 1)}</h4>
                            <span class="status ${statusClass}">${statusText}</span>
                        </div>
                        <p class="timeline-meta">${activity.date || activity.startDate || '-'} ${activity.endDate ? ' - ' + activity.endDate : ''}</p>
                        ${activity.description ? `<p class="timeline-desc">${activity.description}</p>` : ''}
                        ${activity.equipment ? `<div class="timeline-box"><span>Equipment</span><p>${Array.isArray(activity.equipment) ? activity.equipment.join(', ') : activity.equipment}</p></div>` : ''}
                        ${activity.inputs ? `<div class="timeline-box"><span>Inputs</span><p>${activity.inputs}</p></div>` : ''}
                        ${activity.cost ? `<div class="timeline-box"><span>Cost</span><p>₹${activity.cost}</p></div>` : ''}
                        ${activity.priority ? `<span class="priority">● Priority: ${activity.priority}</span>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }
    
    function showNoCropMessage() {
        document.getElementById('cropTitle').textContent = 'Welcome to Crop Activity';
        document.getElementById('cropSubtitle').textContent = 'Select a crop from Crop Planning';
        document.getElementById('timelineList').innerHTML = '<div class="no-activities">No crop data available</div>';
    }
});