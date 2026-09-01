document.addEventListener('DOMContentLoaded', function() {
    const tabButtons = document.querySelectorAll('.tab-button');
    const actionButtons = document.querySelectorAll('.action-button');

    tabButtons.forEach(button => {
        button.addEventListener('click', function() {
            const tabName = this.textContent.toLowerCase();
            
            if (tabName === 'diseases') {
                return;
            }
            
            tabButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            
            if (tabName === 'pesticides') {
                window.location.href = '../pesticides/index.html';
            } else if (tabName === 'fertilizers') {
                window.location.href = '../fertilizers/index.html';
            } else if (tabName === 'weeds') {
                window.location.href = '../view-guide-weeds/index.html';
            }
        });
    });

    actionButtons.forEach(button => {
        button.addEventListener('click', function() {
            const buttonText = this.textContent;
            const diseaseCard = this.closest('.disease-card');
            const diseaseName = diseaseCard.querySelector('.disease-name').textContent;
            
            if (buttonText === 'View Full Guide') {
                let url;
                if (diseaseName === 'Leaf Rust') {
                    url = '../disease-leaf-rust/index.html';
                } else if (diseaseName === 'Bacterial Blight') {
                    url = '../disease-bacterial-blight/index.html';
                } else if (diseaseName === 'Corn Smut') {
                    url = '../disease-corn-smut/index.html';
                }
                window.location.href = url;
            }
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