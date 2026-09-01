document.addEventListener('DOMContentLoaded', function() {
    const backButton = document.querySelector('.back-button');
    const urlParams = new URLSearchParams(window.location.search);
    const weedName = urlParams.get('weed') || 'Phalaris Minor';

    const weedData = {
        'Phalaris Minor': {
            alias: 'Little Seed Canary Grass',
            crop: 'Wheat',
            overview: 'Phalaris minor (Little Seed Canary Grass) is a major grassy weed infesting wheat and other cereal crops. It competes with the crop for nutrients, water, and sunlight, potentially causing significant yield losses if not controlled properly.',
            yieldLoss: 'Up to 50%',
            criticalPeriod: '2-4 weeks after sowing',
            spreadRate: 'Moderate',
            resistanceRisk: 'High',
            leafType: 'Narrow, linear leaves',
            stem: 'Erect, often purple-tinged',
            inflorescence: 'Spike-like panicle',
            height: '30-90 cm',
            roots: 'Fibrous root system',
            lifeCycle: 'Annual',
            stages: [
                { title: 'Germination', desc: 'Seeds germinate 5-15 days after sowing alongside wheat' },
                { title: 'Tillering', desc: 'Plant produces 3-5 tillers within 20-30 days' },
                { title: 'Flowering', desc: 'Panicle emergence 45-60 days after germination' },
                { title: 'Seed Formation', desc: 'Seeds mature 70-90 days after germination' }
            ],
            chemicalControl: [
                'Pre-emergence: Pendimethalin 30% EC @ 1.0-1.5 L/ha',
                'Post-emergence: Clodinafop-propargyl 15% WP @ 400 g/ha',
                'Apply at 25-30 days after sowing',
                'Use adjuvant for better absorption'
            ],
            mechanicalControl: [
                'Hand weeding at 25-30 days stage',
                'Use mechanical weeders between rows',
                'Interculture operations at 45 days',
                'Deep tillage before sowing'
            ],
            culturalControl: [
                'Crop rotation with legumes',
                'Use clean, certified seed',
                'Delayed sowing reduces infestation',
                'Maintain optimum plant population'
            ],
            tips: [
                'Start scouting fields 10 days after sowing',
                'Apply herbicides when weeds are at 2-3 leaf stage',
                'Rotate herbicide modes of action to prevent resistance',
                'Maintain field bunds to prevent seed spread',
                'Harvest wheat before weed seed maturation'
            ]
        },
        'Cyperus Rotundus': {
            alias: 'Purple Nut Sedge',
            crop: 'Rice',
            overview: 'Cyperus rotundus (Purple Nut Sedge) is one of the most troublesome weeds in agricultural fields. Known for its aggressive growth and extensive tuber system, it can reduce crop yields significantly if not managed properly.',
            yieldLoss: 'Up to 40%',
            criticalPeriod: 'Before tuber formation',
            spreadRate: 'High',
            resistanceRisk: 'Medium',
            leafType: 'Dark green, glossy leaves',
            stem: 'Triangular, solid stems',
            inflorescence: 'Umbel-like clusters',
            height: '15-60 cm',
            roots: 'Extensive underground tuber system',
            lifeCycle: 'Perennial',
            stages: [
                { title: 'Sprouting', desc: 'Tubers sprout 7-14 days after favorable conditions' },
                { title: 'Vegetative Growth', desc: 'Rapid leaf and stem development in 2-4 weeks' },
                { title: 'Tuber Formation', desc: 'New tubers form 4-6 weeks after emergence' },
                { title: 'Flowering', desc: 'Flowers appear 6-8 weeks, seeds rarely viable' }
            ],
            chemicalControl: [
                'Post-emergence: Halosulfuron-methyl 75% WG @ 30-40 g/ha',
                'Glyphosate 41% SL @ 1.5-2 L/ha for non-crop areas',
                'Apply before tuber formation for best results',
                'Repeat application after 30 days if needed'
            ],
            mechanicalControl: [
                'Deep plowing to expose tubers to sunlight',
                'Hand pulling before tuber formation',
                'Soil solarization with plastic mulch',
                'Regular cultivation to exhaust tuber reserves'
            ],
            culturalControl: [
                'Dense crop planting to shade out weeds',
                'Mulching with organic materials',
                'Crop rotation with competitive crops',
                'Maintain proper soil moisture'
            ],
            tips: [
                'Focus control before tuber formation',
                'Avoid breaking tubers during weeding',
                'Use mulch to suppress emergence',
                'Monitor field edges for new infestations',
                'Combine chemical and cultural methods'
            ]
        },
        'Echinochloa Crus-Galli': {
            alias: 'Barnyard Grass',
            crop: 'Rice',
            overview: 'Echinochloa crus-galli (Barnyard Grass) is a competitive annual grass weed that can cause substantial yield losses in rice fields. It resembles rice plants early in growth, making identification challenging.',
            yieldLoss: 'Up to 70%',
            criticalPeriod: 'First 30 days after sowing',
            spreadRate: 'High',
            resistanceRisk: 'High',
            leafType: 'Flat, broad leaves with rough margins',
            stem: 'Erect, sometimes purple-tinged base',
            inflorescence: 'Spreading panicle with spikelets',
            height: '60-150 cm',
            roots: 'Fibrous root system',
            lifeCycle: 'Annual',
            stages: [
                { title: 'Germination', desc: 'Seeds germinate 3-7 days after flooding or rain' },
                { title: 'Early Growth', desc: 'Resembles rice seedlings for first 2-3 weeks' },
                { title: 'Tillering', desc: 'Produces 5-10 tillers within 30-45 days' },
                { title: 'Seed Production', desc: 'Each plant produces 1000-5000 seeds' }
            ],
            chemicalControl: [
                'Pre-emergence: Pendimethalin 30% EC @ 1.0 L/ha',
                'Post-emergence: Bispyribac-sodium 10% SC @ 250 ml/ha',
                'Apply at 2-3 leaf stage of weed',
                'Maintain 5cm water level after application'
            ],
            mechanicalControl: [
                'Hand weeding at 20-25 days after transplanting',
                'Use cono weeder between rows',
                'Maintain standing water to suppress germination',
                'Rogue out escaped plants before seed set'
            ],
            culturalControl: [
                'Use healthy, weed-free transplants',
                'Maintain 5-7 cm standing water',
                'Stale seedbed technique before sowing',
                'Crop rotation with upland crops'
            ],
            tips: [
                'Learn to distinguish from rice seedlings',
                'Control within first 30 days for best results',
                'Use water management as primary control',
                'Rotate herbicide modes of action',
                'Clean equipment between fields'
            ]
        },
        'Avena Fatua': {
            alias: 'Wild Oat',
            crop: 'Wheat',
            overview: 'Avena fatua (Wild Oat) is a serious weed in wheat and other cereal crops. It competes aggressively for nutrients and can contaminate grain harvests, reducing quality and market value.',
            yieldLoss: 'Up to 45%',
            criticalPeriod: 'Tillering stage',
            spreadRate: 'Moderate',
            resistanceRisk: 'High',
            leafType: 'Broad, flat leaves with twisted awns',
            stem: 'Erect, hollow stems',
            inflorescence: 'Drooping panicle with large spikelets',
            height: '60-120 cm',
            roots: 'Fibrous root system',
            lifeCycle: 'Annual',
            stages: [
                { title: 'Germination', desc: 'Autumn or spring germination depending on conditions' },
                { title: 'Tillering', desc: 'Produces 2-5 tillers per plant' },
                { title: 'Heading', desc: 'Panicle emergence 6-8 weeks after germination' },
                { title: 'Seed Shatter', desc: 'Seeds shatter before crop harvest, ensuring next season' }
            ],
            chemicalControl: [
                'Post-emergence: Clodinafop-propargyl 15% WP @ 400 g/ha',
                'Sulfosulfuron 75% WG @ 30 g/ha at early tillering',
                'Apply when weeds are at 2-4 leaf stage',
                'Add surfactant for better coverage'
            ],
            mechanicalControl: [
                'Hand weeding before seed set',
                'Use narrow row spacing to compete',
                'Deep plowing to bury seeds',
                'Rogue escaped plants before seed shatter'
            ],
            culturalControl: [
                'Delayed sowing to flush out weeds',
                'Crop rotation with legumes or mustard',
                'Use competitive wheat varieties',
                'Stale seedbed preparation'
            ],
            tips: [
                'Control before seed shatter to prevent spread',
                'Rotate herbicides to prevent resistance',
                'Use certified weed-free seed',
                'Monitor field edges for new patches',
                'Harvest infested areas last to prevent spread'
            ]
        },
        'Parthenium Hysterophorus': {
            alias: 'Carrot Grass, Congress Grass',
            crop: 'Cotton',
            overview: 'Parthenium hysterophorus is a toxic weed that not only competes with crops but also causes health issues in humans and livestock. It is invasive and spreads rapidly if not controlled.',
            yieldLoss: 'Up to 90%',
            criticalPeriod: 'Before flowering',
            spreadRate: 'Very High',
            resistanceRisk: 'Medium',
            leafType: 'Finely divided, fern-like leaves',
            stem: 'Erect, branched, hairy stems',
            inflorescence: 'Small white flower clusters',
            height: '30-150 cm',
            roots: 'Taproot system',
            lifeCycle: 'Annual',
            stages: [
                { title: 'Germination', desc: 'Seeds germinate year-round with moisture' },
                { title: 'Rosette Stage', desc: 'Forms basal rosette within 2-3 weeks' },
                { title: 'Flowering', desc: 'Flowers appear 4-6 weeks after germination' },
                { title: 'Seed Dispersal', desc: 'Each plant produces 10,000-15,000 seeds' }
            ],
            chemicalControl: [
                'Pre-emergence: Atrazine 50% WP @ 500 g/ha',
                'Post-emergence: 2,4-D @ 500 g/ha at rosette stage',
                'Apply before flowering for best control',
                'Wear protective gear during application'
            ],
            mechanicalControl: [
                'Uproot before flowering (wear gloves)',
                'Deep plowing to bury seeds',
                'Repeated mowing to prevent seed set',
                'Burn collected plants safely'
            ],
            culturalControl: [
                'Plant competitive cover crops',
                'Use Cassia sericea as biological suppressor',
                'Maintain healthy crop stand',
                'Prevent soil disturbance in infested areas'
            ],
            tips: [
                'Always wear gloves and mask when handling',
                'Control before flowering to prevent spread',
                'Report new infestations immediately',
                'Do not compost - seeds survive composting',
                'Combine multiple control methods for best results'
            ]
        }
    };

    const displayKey = weedName.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    const data = weedData[displayKey] || weedData['Phalaris Minor'];

    document.querySelector('.weed-title').textContent = displayKey;
    document.querySelector('.weed-alias').textContent = data.alias;
    document.querySelector('.crop-badge').textContent = data.crop;
    document.querySelector('.section-text').textContent = data.overview;

    const identificationGrid = document.querySelector('.identification-grid');
    if (identificationGrid) {
        identificationGrid.innerHTML = `
            <div class="id-item"><span class="id-label">Leaf Type</span><span class="id-value">${data.leafType}</span></div>
            <div class="id-item"><span class="id-label">Stem</span><span class="id-value">${data.stem}</span></div>
            <div class="id-item"><span class="id-label">Inflorescence</span><span class="id-value">${data.inflorescence}</span></div>
            <div class="id-item"><span class="id-label">Height</span><span class="id-value">${data.height}</span></div>
            <div class="id-item"><span class="id-label">Roots</span><span class="id-value">${data.roots}</span></div>
            <div class="id-item"><span class="id-label">Life Cycle</span><span class="id-value">${data.lifeCycle}</span></div>
        `;
    }

    const stagesTimeline = document.querySelector('.stages-timeline');
    if (stagesTimeline && data.stages) {
        stagesTimeline.innerHTML = data.stages.map((s, i) => `
            <div class="stage-item">
                <div class="stage-marker">${i + 1}</div>
                <div class="stage-content"><h4>${s.title}</h4><p>${s.desc}</p></div>
            </div>
        `).join('');
    }

    const methodCards = document.querySelectorAll('.method-card');
    if (methodCards.length >= 3) {
        const updateList = (card, items) => {
            const ul = card.querySelector('.method-list');
            if (ul && items) {
                ul.innerHTML = items.map(item => `<li>${item}</li>`).join('');
            }
        };
        updateList(methodCards[0], data.chemicalControl);
        updateList(methodCards[1], data.mechanicalControl);
        updateList(methodCards[2], data.culturalControl);
    }

    const threatItems = document.querySelectorAll('.threat-item');
    if (threatItems.length >= 4) {
        threatItems[0].querySelector('.threat-value').textContent = data.yieldLoss;
        threatItems[1].querySelector('.threat-value').textContent = data.criticalPeriod;
        const spreadEl = threatItems[2].querySelector('.threat-value');
        spreadEl.textContent = data.spreadRate;
        spreadEl.className = 'threat-value ' + (data.spreadRate === 'Very High' || data.spreadRate === 'High' ? 'high' : data.spreadRate === 'Moderate' ? 'medium' : 'low');
        threatItems[3].querySelector('.threat-value').textContent = data.resistanceRisk;
    }

    const tipsList = document.querySelector('.tips-list');
    if (tipsList && data.tips) {
        tipsList.innerHTML = data.tips.map(tip => `
            <div class="tip-item"><span class="tip-icon">✓</span><p>${tip}</p></div>
        `).join('');
    }

    if (backButton) {
        backButton.addEventListener('click', function() {
            window.location.href = '../../view-guide-weeds/index.html';
        });
    }
});
