document.addEventListener('DOMContentLoaded', function() {
    const addCropBtn = document.querySelector('.add-crop-btn');
    if (addCropBtn) {
        addCropBtn.addEventListener('click', function() {
            window.location.href = '../plan-new-crop/index.html';
        });
    }
    
    // Event delegation for View Details and Manage buttons
    document.querySelector('.crops-grid').addEventListener('click', function(e) {
        const btn = e.target.closest('.btn');
        if (!btn) return;

        const card = btn.closest('.crop-card');
        if (!card) return;

        const cropName = card.querySelector('.crop-name')?.textContent.trim();
        const cropMap = {
            'Wheat': { id: 'wheat', review: './crop-review/index.html', manage: '../modify-crop-timeline/index.html' },
            'Rice': { id: 'rice', review: './crop-review/index.html', manage: '../modify-crop-timeline/index.html' },
            'Corn': { id: 'corn', review: './crop-review/index.html', manage: '../modify-crop-timeline/index.html' },
            'Tomatoes': { id: 'tomatoes', review: './crop-review/index.html', manage: '../modify-crop-timeline/index.html' }
        };

        const crop = cropMap[cropName];
        if (!crop) return;

        if (btn.classList.contains('btn-outline')) {
            window.location.href = `${crop.review}?id=${crop.id}`;
        } else if (btn.classList.contains('btn-primary')) {
            window.location.href = `${crop.manage}?id=${crop.id}`;
        }
    });
    
    loadCrops();
});
    }
    
    // Event delegation for View Details and Manage buttons
    document.querySelector('.crops-grid').addEventListener('click', function(e) {
        const btn = e.target.closest('.btn');
        if (!btn) return;

        const card = btn.closest('.crop-card');
        if (!card) return;

        const cropName = card.querySelector('.crop-name')?.textContent.trim();
        const cropMap = {
            'Wheat': { id: 'wheat', review: './crop-review/index.html', manage: '../modify-crop-timeline/index.html' },
            'Rice': { id: 'rice', review: './crop-review/index.html', manage: '../modify-crop-timeline/index.html' },
            'Corn': { id: 'corn', review: './crop-review/index.html', manage: '../modify-crop-timeline/index.html' },
            'Tomatoes': { id: 'tomatoes', review: './crop-review/index.html', manage: '../modify-crop-timeline/index.html' }
        };

        const crop = cropMap[cropName];
        if (!crop) return;

        if (btn.classList.contains('btn-outline')) {
            window.location.href = `${crop.review}?id=${crop.id}`;
        } else if (btn.classList.contains('btn-primary')) {
            window.location.href = `${crop.manage}?id=${crop.id}`;
        }
    });
    
    loadCrops();
});

function loadCrops() {
    const crops = JSON.parse(localStorage.getItem('crops') || '[]');
    const cropsGrid = document.querySelector('.crops-grid');
    
    if (crops.length === 0) {
        return;
    }
    
    cropsGrid.innerHTML = '';
    
    crops.forEach(crop => {
        const cropCard = createCropCard(crop);
        cropsGrid.appendChild(cropCard);
    });
    
    updateStats(crops);
}

function createCropCard(crop) {
    const card = document.createElement('div');
    card.className = 'crop-card';
    
    const statusClass = crop.status === 'harvested' ? 'badge-harvested' : 
                       crop.status === 'ready' ? 'badge-ready' : 'badge-growing';
    
    const healthPercent = crop.health || Math.floor(Math.random() * 30) + 70;
    
    card.innerHTML = `
        <div class="crop-header">
            <div class="crop-title-row">
                <div class="crop-icon" style="background: ${getCropColor(crop.name)}">${crop.name.charAt(0)}</div>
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
                    <span class="health-value">${healthPercent}%</span>
                </div>
                <div class="health-bar">
                    <div class="health-fill" style="width: ${healthPercent}%"></div>
                </div>
            </div>
            <div class="action-buttons">
                <button class="btn btn-outline" onclick="window.location.href='./crop-review/index.html?id=${crop.id}'">View Details</button>
                <button class="btn btn-primary" onclick="window.location.href='../modify-crop-timeline/index.html?id=${crop.id}'">Manage</button>
            </div>
        </div>
    `;
    
    return card;
}

function getCropColor(name) {
    const colors = {
        'Wheat': '#FCD34D',
        'Rice': '#6EE7B7',
        'Corn': '#FCA5A5',
        'Tomatoes': '#F87171',
        'Cotton': '#E5E7EB',
        'Sugarcane': '#86EFAC',
        'Soybean': '#FDE68A',
        'Potato': '#D9F99D',
        'Onion': '#FCA5A5',
        'Maize': '#FCD34D'
    };
    return colors[name] || '#A78BFA';
}

function updateStats(crops) {
    const totalCrops = crops.length;
    const growing = crops.filter(c => c.status === 'growing').length;
    const ready = crops.filter(c => c.status === 'ready').length;
    const totalArea = crops.reduce((sum, c) => sum + c.area, 0);
    
    const statValues = document.querySelectorAll('.stat-value');
    if (statValues.length >= 4) {
        statValues[0].textContent = totalCrops;
        statValues[1].textContent = growing;
        statValues[2].textContent = ready;
        statValues[3].textContent = `${totalArea} acres`;
    }
}
