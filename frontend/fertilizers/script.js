let fertilizers = [];

document.addEventListener('DOMContentLoaded', async function() {
    await loadFertilizers();

    const tabButtons = document.querySelectorAll('.tab-button');
    const filterButtons = document.querySelectorAll('.filter-button');

    tabButtons.forEach(button => {
        button.addEventListener('click', function() {
            tabButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            
            const tabName = this.textContent.toLowerCase();
            if (tabName === 'diseases') {
                window.location.href = '../disease-guide/index.html';
            } else if (tabName === 'pesticides') {
                window.location.href = '../pesticides/index.html';
            } else if (tabName === 'weeds') {
                window.location.href = '../view-guide-weeds/index.html';
            }
        });
    });

    filterButtons.forEach(button => {
        button.addEventListener('click', function() {
            filterButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            renderFertilizers();
        });
    });

    api.on('resources:change', ({ action, data }) => {
        console.log('Resource change received:', action, data);
        loadFertilizers();
    });
    api.registerSocket('Farmer');

    setInterval(loadFertilizers, 30000);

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

async function loadFertilizers() {
    try {
        fertilizers = await api.getFertilizers() || [];
        renderFertilizers();
    } catch (error) {
        console.error('Failed to load fertilizers:', error);
    }
}

function renderFertilizers() {
    const categoriesContainer = document.querySelector('.fertilizer-categories');
    if (!categoriesContainer) return;

    const activeFilter = document.querySelector('.filter-button.active')?.dataset.filter || 'all';
    
    let filtered = fertilizers;

    if (filtered.length === 0) {
        categoriesContainer.innerHTML = `
            <div class="no-results" style="text-align: center; padding: 40px; color: #666;">
                <p>No fertilizers found</p>
            </div>
        `;
        return;
    }

    const grouped = {};
    filtered.forEach(f => {
        const category = getCategory(f.nutrientContent, f.applicationMethod);
        if (!grouped[category]) grouped[category] = [];
        grouped[category].push(f);
    });

    const categoryConfigs = {
        'nitrogen': { label: 'NITROGEN', icon: '🌱', class: 'nitrogen' },
        'phosphorus': { label: 'PHOSPHORUS', icon: '🌿', class: 'phosphorus' },
        'potassium': { label: 'POTASSIUM', icon: '🍂', class: 'potassium' },
        'complex': { label: 'COMPLEX FERTILIZERS', icon: '⚗️', class: 'complex' },
        'micronutrient': { label: 'MICRONUTRIENTS', icon: '🔬', class: 'micronutrient' },
        'organic': { label: 'ORGANIC FERTILIZERS', icon: '🌾', class: 'organic' }
    };

    let html = '';
    for (const [category, items] of Object.entries(grouped)) {
        const config = categoryConfigs[category] || { label: category.toUpperCase(), icon: '⚗️', class: category };
        
        html += `
            <div class="category-card" data-category="${category}">
                <div class="category-header ${config.class}">
                    <span class="category-icon">${config.icon}</span>
                    <h3 class="category-title">${config.label}</h3>
                </div>
                <div class="fertilizer-list">
                    ${items.map(f => `
                        <article class="fertilizer-item">
                            <div class="fertilizer-header">
                                <div class="fertilizer-name-row">
                                    <h4 class="fertilizer-name">${escapeHtml(f.name || 'Unknown')}</h4>
                                    <span class="nutrient-tag ${config.class}-tag">${config.label.split(' ')[0]}</span>
                                </div>
                                <p class="fertilizer-formula">Formula: ${escapeHtml(f.nutrientContent || 'N/A')}</p>
                            </div>
                            <div class="nutrients-info">
                                <span class="nutrients-label">Nutrients: ${escapeHtml(f.nutrientContent || 'N/A')}</span>
                            </div>
                            <div class="fertilizer-details">
                                <div class="detail-row">
                                    <span class="detail-label">Purpose:</span>
                                    <span class="detail-text">${escapeHtml(f.cropsStage || 'General purpose')}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Suitable Crops:</span>
                                    <span class="detail-text">${escapeHtml(f.suitableCrops || 'N/A')}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Application Method:</span>
                                    <span class="detail-text">${escapeHtml(f.applicationMethod || 'N/A')}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Dosage:</span>
                                    <span class="detail-text">${escapeHtml(f.dosage || 'N/A')}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Application Timing:</span>
                                    <span class="detail-text">${escapeHtml(f.timing || 'N/A')}</span>
                                </div>
                                <div class="detail-row">
                                    <span class="detail-label">Suitable Soil:</span>
                                    <span class="detail-text">${escapeHtml(f.notes || 'All soil types')}</span>
                                </div>
                            </div>
                            <button class="guide-button" onclick="viewFertilizerDetail('${escapeHtml(f.name || '')}')">View Guide</button>
                        </article>
                    `).join('')}
                </div>
            </div>
        `;
    }

    categoriesContainer.innerHTML = html;
}

function getCategory(nutrientContent, applicationMethod) {
    if (!nutrientContent) return 'complex';
    const lower = nutrientContent.toLowerCase();
    if (lower.includes('zn') || lower.includes('iron') || lower.includes('boron') || lower.includes('micronutrient')) {
        return 'micronutrient';
    }
    if (lower.includes('organic') || lower.includes('vermi') || lower.includes('compost')) {
        return 'organic';
    }
    if (lower.includes('n-p') || lower.includes('npk') || (lower.includes('10') && lower.includes('26'))) {
        return 'complex';
    }
    if (lower.includes('k') || lower.includes('potash') || lower.includes('k₂o')) {
        return 'potassium';
    }
    if (lower.includes('p') || lower.includes('phosph')) {
        return 'phosphorus';
    }
    if (lower.includes('n') || lower.includes('urea') || lower.includes('nitrogen')) {
        return 'nitrogen';
    }
    return 'complex';
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function viewApplicationGuide(name) {
    dialog.info(`Application Guide for ${name} would open here.`, { title: 'Info' });
}

function viewFertilizerDetail(name) {
    let slug = name.toLowerCase().trim();
    const mappings = {
        'urea': 'urea',
        'dap (diammonium phosphate)': 'dap-diammonium-phosphate',
        'dap diammonium phosphate': 'dap-diammonium-phosphate',
        'mop (muriate of potash)': 'mop-muriate-of-potash',
        'mop muriate of potash': 'mop-muriate-of-potash',
        'npk 10-26-26': 'npk-10-26-26',
        'zinc sulphate': 'zinc-sulphate',
        'vermicompost': 'vermicompost'
    };
    if (mappings[slug]) {
        window.location.href = `../fertilizer-${mappings[slug]}/index.html`;
    } else {
        slug = slug.replace(/[()]/g, '').replace(/\s+/g, '-').replace(/^-|-$/g, '');
        window.location.href = `../fertilizer-${slug}/index.html`;
    }
}