document.addEventListener('DOMContentLoaded', function() {
    const tabButtons = document.querySelectorAll('.tab-button');
    const viewGuideButtons = document.querySelectorAll('.view-guide-btn');

    tabButtons.forEach(function(button) {
        button.addEventListener('click', function() {
            tabButtons.forEach(function(btn) { btn.classList.remove('active'); });
            this.classList.add('active');
            var tabName = this.textContent.toLowerCase();
            if (tabName === 'pesticides') {
                window.location.href = '../pesticides/index.html';
            } else if (tabName === 'fertilizers') {
                window.location.href = '../fertilizers/index.html';
            } else if (tabName === 'weeds') {
                window.location.href = '../view-guide-weeds/index.html';
            }
        });
    });

    viewGuideButtons.forEach(function(button) {
        button.addEventListener('click', function() {
            var diseaseName = this.closest('.disease-card').querySelector('.disease-name').textContent;
            console.log('View full guide for: ' + diseaseName);
            viewDiseaseDetail(diseaseName);
        });
    });

    var backButton = document.querySelector('.back-button');
    if (backButton) {
        backButton.addEventListener('click', function() {
            var source = sessionStorage.getItem('userSource');
            if (source === 'supervisor') {
                window.location.href = '../supervisor-dashboard/index.html';
            } else {
                window.location.href = '../farmer-dashboard/index.html';
            }
        });
    }
});

function viewDiseaseDetail(diseaseName) {
    var slug = diseaseName.toLowerCase().replace(/\s+/g, '-');
    window.location.href = '../disease-' + slug + '/index.html';
}
