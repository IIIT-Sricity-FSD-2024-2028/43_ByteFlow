document.addEventListener('DOMContentLoaded', function() {
    const backButton = document.querySelector('.back-button');
    const searchInput = document.querySelector('.search-input');
    const herbicideCards = document.querySelectorAll('.herbicide-card');
    const viewDetailsBtns = document.querySelectorAll('.view-details');
    const buyNowBtns = document.querySelectorAll('.buy-now');

    const urlParams = new URLSearchParams(window.location.search);
    const weedName = urlParams.get('weed') || 'Phalaris Minor';

    document.querySelector('.target-weed-name').textContent = weedName;

    const herbicidesByWeed = {
        'Phalaris Minor': ['Clodinafop Propargyl', 'Pendimethalin', 'Sulfosulfuron', 'Fenoxaprop Ethyl'],
        'Cyperus Rotundus': ['Halosulfuron Methyl', 'Bentazone', '2,4-D', 'Glyphosate'],
        'Echinochloa Crus-Galli': ['Bispyribac Sodium', 'Oxadiargyl', 'Pretilachlor', 'Pyrazosulfuron'],
        'Parthenium Hysterophorus': ['2,4-D', 'Glyphosate', 'Metsulfuron Methyl', 'Triclopyr'],
        'Avena Fatua': ['Clodinafop Propargyl', 'Pinoxaden', 'Mesotrione', 'Flucarbazone']
    };

    const herbicidesData = {
        'Clodinafop Propargyl': {
            type: 'Post-Emergence',
            brands: 'Topik, Devrinol, Grasper',
            dosage: '400 g/ha',
            applicationTime: '25-30 days after sowing',
            modeOfAction: 'ACCase Inhibitor',
            effectiveness: '95%'
        },
        'Pendimethalin': {
            type: 'Pre-Emergence',
            brands: 'Stomp, Hammer, Pentagon',
            dosage: '1.0-1.5 L/ha',
            applicationTime: 'Immediately after sowing',
            modeOfAction: 'Microtubule Inhibitor',
            effectiveness: '90%'
        },
        'Sulfosulfuron': {
            type: 'Post-Emergence',
            brands: 'Monosulfuron, Sandeep, Ricer',
            dosage: '25 g/ha',
            applicationTime: '30-35 days after sowing',
            modeOfAction: 'ALS Inhibitor',
            effectiveness: '85%'
        },
        'Fenoxaprop Ethyl': {
            type: 'Post-Emergence',
            brands: 'Whip, Puma, Fenox',
            dosage: '60-80 g/ha',
            applicationTime: '25-35 days after sowing',
            modeOfAction: 'ACCase Inhibitor',
            effectiveness: '88%'
        },
        'Halosulfuron Methyl': {
            type: 'Post-Emergence',
            brands: 'Sedgehammer, Manage',
            dosage: '75 g/ha',
            applicationTime: '20-25 days after sowing',
            modeOfAction: 'ALS Inhibitor',
            effectiveness: '85%'
        },
        '2,4-D': {
            type: 'Post-Emergence',
            brands: 'Weedone, Amine 4',
            dosage: '1.0-1.5 L/ha',
            applicationTime: '25-30 days after sowing',
            modeOfAction: 'Synthetic Auxin',
            effectiveness: '80%'
        },
        'Glyphosate': {
            type: 'Post-Emergence',
            brands: 'Roundup, Glycel, Touchdown',
            dosage: '1.5-2.0 L/ha',
            applicationTime: 'Before crop sowing',
            modeOfAction: 'EPSP Synthase Inhibitor',
            effectiveness: '90%'
        },
        'Bispyribac Sodium': {
            type: 'Post-Emergence',
            brands: 'Nominee, Taipan',
            dosage: '250 ml/ha',
            applicationTime: '15-20 days after sowing',
            modeOfAction: 'ALS Inhibitor',
            effectiveness: '92%'
        }
    };

    if (searchInput) {
        searchInput.addEventListener('input', function(e) {
            const searchTerm = e.target.value.toLowerCase();
            
            herbicideCards.forEach(card => {
                const cardText = card.textContent.toLowerCase();
                
                if (cardText.includes(searchTerm)) {
                    card.style.display = 'flex';
                } else {
                    card.style.display = 'none';
                }
            });
        });
    }

    viewDetailsBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const herbicideName = this.closest('.herbicide-card').querySelector('.herbicide-name').textContent;
            dialog.info(`Detailed information about ${herbicideName}:\n\n- View safety data sheet\n- Check application guidelines\n- Review environmental impact`);
        });
    });

    buyNowBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const herbicideName = this.closest('.herbicide-card').querySelector('.herbicide-name').textContent;
            dialog.info(`Finding suppliers for ${herbicideName}...\n\nThis feature will connect you with authorized dealers in your area.`, { title: 'Info' });
        });
    });

    if (backButton) {
        backButton.addEventListener('click', function() {
            window.location.href = '../index.html';
        });
    }
});
