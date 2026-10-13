document.addEventListener('DOMContentLoaded', function() {
    const tabButtons = document.querySelectorAll('.tab-button');
    const viewGuideButtons = document.querySelectorAll('.view-guide-btn');

    tabButtons.forEach(button => {
        button.addEventListener('click', function() {
            tabButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            
            const tabName = this.textContent.toLowerCase();
            if (tabName === 'diseases') {
                window.location.href = '../disease-guide/index.html';
            } else if (tabName === 'pesticides') {
                window.location.href = '../pesticides/index.html';
            } else if (tabName === 'fertilizers') {
                window.location.href = '../fertilizers/index.html';
            }
        });
    });

    viewGuideButtons.forEach(button => {
        button.addEventListener('click', function() {
            const weedName = this.closest('.weed-card').querySelector('.weed-name').textContent;
            console.log(`View full guide for: ${weedName}`);
            dialog.info(`Full guide for ${weedName} would open here.`, { title: 'Info' });
        });
    });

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

function viewWeedDetail(weedName) {
    const slug = weedName.toLowerCase().replace(/\s+/g, '-');
    window.location.href = `../weed-${slug}/index.html`;
}