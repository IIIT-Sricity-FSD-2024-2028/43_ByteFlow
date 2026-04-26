let pesticides = [];

document.addEventListener('DOMContentLoaded', async function() {
    await loadPesticides();

    const tabButtons = document.querySelectorAll('.tab-button');
    const filterButtons = document.querySelectorAll('.filter-button');
    const searchInput = document.querySelector('.search-input');

    tabButtons.forEach(button => {
        button.addEventListener('click', function() {
            tabButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            
            const tabName = this.textContent.toLowerCase();
            if (tabName === 'diseases') {
                window.location.href = '../disease-guide/index.html';
            } else if (tabName === 'fertilizers') {
                window.location.href = '../fertilizers/index.html';
            } else if (tabName === 'weeds') {
                window.location.href = '../view-guide-weeds/index.html';
            }
        });
    });

    filterButtons.forEach(button => {
        button.addEventListener('click', function() {
            filterButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            renderPesticides();
        });
    });

    if (searchInput) {
        searchInput.addEventListener('input', function(e) {
            renderPesticides(e.target.value.toLowerCase());
        });
    }

    api.on('resources:change', ({ action, data }) => {
        console.log('Resource change received:', action, data);
        loadPesticides();
    });
    api.registerSocket('Farmer');

    setInterval(loadPesticides, 30000);

    const backButton = document.querySelector('.back-button');
    if (backButton) {
        backButton.addEventListener('click', function() {
            const source = sessionStorage.getItem('userSource');
            if (source === 'supervisor') {
                window.location.href = '../supervisor-dashboard/index.html';
            } else {
                window.location.href = '../farmer-dashboard/index.html';
            }
        });
    }
});

async function loadPesticides() {
    try {
        pesticides = await api.getPesticides() || [];
        renderPesticides();
    } catch (error) {
        console.error('Failed to load pesticides:', error);
    }
}

function renderPesticides(searchTerm = '') {
    const pesticideList = document.querySelector('.pesticide-list');
    if (!pesticideList) return;

    const activeFilter = document.querySelector('.filter-button.active')?.dataset.filter || 'all';
    
    let filtered = pesticides;
    
    if (activeFilter !== 'all') {
        filtered = filtered.filter(p => p.modeOfAction?.toLowerCase().includes(activeFilter));
    }
    
    if (searchTerm) {
        filtered = filtered.filter(p => 
            p.name?.toLowerCase().includes(searchTerm) ||
            p.brand?.toLowerCase().includes(searchTerm) ||
            p.targetPests?.toLowerCase().includes(searchTerm)
        );
    }

    if (filtered.length === 0) {
        pesticideList.innerHTML = `
            <div class="no-results" style="text-align: center; padding: 40px; color: #666;">
                <p>No pesticides found${searchTerm ? ' matching your search' : ''}</p>
            </div>
        `;
        return;
    }

    const categoryMap = {
        'Contact & Systemic': 'insecticides',
        'Systemic': 'insecticides',
        'Contact': 'insecticides',
        'Pre-emergence': 'herbicides',
        'Post-emergence': 'herbicides',
        'Fungicide': 'fungicides'
    };

    pesticideList.innerHTML = filtered.map(p => {
        const category = getCategory(p.modeOfAction);
        const categoryLabel = getCategoryLabel(category);
        
        return `
            <div class="pesticide-card" data-category="${category}">
                <div class="category-header ${category}">
                    <span class="category-icon">${getCategoryIcon(category)}</span>
                    <h3 class="category-title">${categoryLabel}</h3>
                </div>
                <div class="pesticide-content">
                    <div class="pesticide-header">
                        <div class="pesticide-name-row">
                            <h4 class="pesticide-name">${escapeHtml(p.name || 'Unknown')}</h4>
                            <span class="type-tag ${category}-tag">${categoryLabel}</span>
                        </div>
                        <p class="brand-name">Brand: ${escapeHtml(p.brand || 'N/A')}</p>
                    </div>
                    <div class="pesticide-details">
                        <div class="detail-row">
                            <span class="detail-label">Target Pests:</span>
                            <span class="detail-text">${escapeHtml(p.targetPests || 'N/A')}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Suitable Crops:</span>
                            <span class="detail-text">${escapeHtml(p.suitableCrops || 'N/A')}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Mode of Action:</span>
                            <span class="detail-text">${escapeHtml(p.modeOfAction || 'N/A')}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Dosage:</span>
                            <span class="detail-text">${escapeHtml(p.dosage || 'N/A')}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Pre-Harvest Interval:</span>
                            <span class="detail-text">${escapeHtml(p.preHarvestInterval || 'N/A')}</span>
                        </div>
                        <div class="detail-row">
                            <span class="detail-label">Residual Effect:</span>
                            <span class="detail-text">${escapeHtml(p.residualEffect || 'N/A')}</span>
                        </div>
                    </div>
                    <div class="effectiveness-badge">
                        <span>Effectiveness: ${p.effectiveness || 0}%</span>
                    </div>
                    <button class="safety-button" onclick="viewSafetyData('${escapeHtml(p.name || '')}')">View Safety Data</button>
                </div>
            </div>
        `;
    }).join('');
}

function getCategory(modeOfAction) {
    if (!modeOfAction) return 'insecticides';
    const lower = modeOfAction.toLowerCase();
    if (lower.includes('herbicide') || lower.includes('pre-emergence') || lower.includes('post-emergence')) {
        return 'herbicides';
    }
    if (lower.includes('fungicide')) {
        return 'fungicides';
    }
    return 'insecticides';
}

function getCategoryLabel(category) {
    const labels = {
        'insecticides': 'INSECTICIDE',
        'herbicides': 'HERBICIDE',
        'fungicides': 'FUNGICIDE'
    };
    return labels[category] || 'PESTICIDE';
}

function getCategoryIcon(category) {
    const icons = {
        'insecticides': '🐛',
        'herbicides': '🌾',
        'fungicides': '🍄'
    };
    return icons[category] || '🧪';
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function viewSafetyData(name) {
    alert(`Safety Data Sheet for ${name} would open here.`);
}