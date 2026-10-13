document.addEventListener('DOMContentLoaded', function() {
    const backBtn = document.querySelector('.back-btn');
    const viewAllBtn = document.querySelector('.view-all-btn');
    const pageBtns = document.querySelectorAll('.page-btn');
    const filterBtn = document.querySelector('.filter-btn');
    const sortBtn = document.querySelector('.sort-btn');

    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../supervisor-dashboard/index.html';
        });
    }

    if (viewAllBtn) {
        viewAllBtn.addEventListener('click', function() {
            dialog.info('Viewing all critical actions...', { title: 'Info' });
        });
    }

    pageBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const action = this.textContent.trim();
            console.log(`Pagination: ${action}`);
        });
    });

    if (filterBtn) {
        filterBtn.addEventListener('click', function() {
            dialog.info('Filter options would open here', { title: 'Info' });
        });
    }

    if (sortBtn) {
        sortBtn.addEventListener('click', function() {
            dialog.info('Sort options would open here', { title: 'Info' });
        });
    }
});
