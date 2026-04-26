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
                populateCrop(crop);
            } else {
                showNoCropMessage();
            }
        } catch (error) {
            console.error('Failed to load crop:', error);
            showNoCropMessage();
        }
    }
    
    function populateCrop(crop) {
        const cropTitle = document.getElementById('cropTitle');
        const cropSubtitle = document.getElementById('cropSubtitle');
        const cropStatusBadge = document.getElementById('cropStatusBadge');
        
        if (cropTitle) {
            const name = crop.name || crop.cropName || 'Unknown Crop';
            const season = crop.season || 'Rabi';
            cropTitle.textContent = `${name} - ${season}`;
        }
        
        if (cropSubtitle) {
            const variety = crop.variety || 'Standard';
            const soil = crop.soilType || 'Not specified';
            cropSubtitle.textContent = `${variety} • ${soil}`;
        }
        
        if (cropStatusBadge) {
            const status = crop.status || 'Active';
            cropStatusBadge.textContent = status.charAt(0).toUpperCase() + status.slice(1);
            cropStatusBadge.className = `badge badge-${status === 'Active' || status === 'growing' ? 'active' : status}`;
        }
    }
    
    function showNoCropMessage() {
        const cropTitle = document.getElementById('cropTitle');
        const cropSubtitle = document.getElementById('cropSubtitle');
        
        if (cropTitle) cropTitle.textContent = 'Welcome to Crop Activity';
        if (cropSubtitle) cropSubtitle.textContent = 'Select a crop from Crop Planning';
    }
});