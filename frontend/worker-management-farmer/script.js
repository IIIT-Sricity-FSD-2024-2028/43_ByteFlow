document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const filterBtns = document.querySelectorAll('.filter-btn');
    
    if (searchInput) {
        searchInput.addEventListener('input', function(e) {
            const searchTerm = e.target.value.toLowerCase();
            const workerCards = document.querySelectorAll('.worker-card');
            workerCards.forEach(card => {
                const name = card.querySelector('.worker-name')?.textContent.toLowerCase() || '';
                const role = card.querySelector('.worker-role')?.textContent.toLowerCase() || '';
                if (name.includes(searchTerm) || role.includes(searchTerm)) {
                    card.style.display = 'block';
                } else {
                    card.style.display = 'none';
                }
            });
        });
    }
    
    if (filterBtns.length > 0) {
        filterBtns.forEach(btn => {
            btn.addEventListener('click', function() {
                filterBtns.forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                
                const filter = this.textContent.toLowerCase();
                const workerCards = document.querySelectorAll('.worker-card');
                workerCards.forEach(card => {
                    if (filter === 'all') {
                        card.style.display = 'block';
                    } else if (filter === 'active') {
                        card.style.display = card.querySelector('.worker-status.active') ? 'block' : 'none';
                    } else if (filter === 'inactive') {
                        card.style.display = card.querySelector('.worker-status.inactive, .worker-status.on-leave') ? 'block' : 'none';
                    }
                });
            });
        });
    }
});