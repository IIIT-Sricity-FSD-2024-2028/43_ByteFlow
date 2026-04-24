document.addEventListener('DOMContentLoaded', function() {
    const archiveBtn = document.getElementById('archiveBtn');
    const viewDetailsBtns = document.querySelectorAll('.btn-view-details');
    const takeActionBtns = document.querySelectorAll('.btn-take-action');
    const dismissBtns = document.querySelectorAll('.btn-dismiss');
    const warningCards = document.querySelectorAll('.warning-card');

    const warningMap = [
        { id: 'heavy-rain', title: 'Heavy Rain Expected' },
        { id: 'fertilizer-low', title: 'Fertilizer Stock Low' },
        { id: 'aphid-risk', title: 'Aphid Infestation Risk' },
        { id: 'payment-due', title: 'Payment Due Soon' }
    ];

    viewDetailsBtns.forEach((btn, index) => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const warningId = warningMap[index].id;
            window.location.href = `./view-details/index.html?id=${warningId}`;
        });
    });

    takeActionBtns.forEach((btn, index) => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const warningId = warningMap[index].id;
            window.location.href = `./take-action/index.html?id=${warningId}`;
        });
    });

    dismissBtns.forEach((btn, index) => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const card = this.closest('.warning-card');
            if (card.classList.contains('cleared')) {
                card.classList.remove('cleared');
                showNotification('Alert restored.', 'info');
            } else {
                card.classList.add('cleared');
                showNotification('Alert dismissed. Use "Archive Cleared Alerts" to remove.', 'success');
            }
            updateSummaryCounts();
        });
    });

    if (archiveBtn) {
        archiveBtn.addEventListener('click', function() {
            const clearedCards = document.querySelectorAll('.warning-card.cleared');
            if (clearedCards.length === 0) {
                showNotification('No cleared alerts to archive.', 'info');
                return;
            }

            clearedCards.forEach(card => {
                card.style.transition = 'all 0.3s ease';
                card.style.opacity = '0';
                card.style.transform = 'translateX(-20px)';
                setTimeout(() => card.remove(), 300);
            });

            updateSummaryCounts();
            showNotification(`${clearedCards.length} alert(s) archived successfully.`, 'success');
        });
    }

    warningCards.forEach((card, index) => {
        card.addEventListener('click', function(e) {
            if (e.target.closest('.btn-view-details') || e.target.closest('.btn-take-action') || e.target.closest('.btn-dismiss')) return;
            const warningId = warningMap[index].id;
            window.location.href = `./view-details/index.html?id=${warningId}`;
        });
    });

    function updateSummaryCounts() {
        const allCards = document.querySelectorAll('.warning-card:not(.cleared)');
        let highCount = 0, mediumCount = 0, lowCount = 0;

        allCards.forEach(card => {
            const label = card.querySelector('.priority-label');
            if (label) {
                if (label.classList.contains('high')) highCount++;
                else if (label.classList.contains('medium')) mediumCount++;
                else lowCount++;
            }
        });

        const summaryCards = document.querySelectorAll('.summary-card');
        if (summaryCards[0]) summaryCards[0].querySelector('.summary-count').textContent = highCount;
        if (summaryCards[1]) summaryCards[1].querySelector('.summary-count').textContent = mediumCount;
        if (summaryCards[2]) summaryCards[2].querySelector('.summary-count').textContent = lowCount;
    }

    function showNotification(message, type) {
        const existing = document.querySelector('.notification-toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = `notification-toast notification-${type}`;
        toast.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                ${type === 'success'
                    ? '<path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>'
                    : type === 'info'
                    ? '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'
                    : '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>'}
            </svg>
            <span>${message}</span>
        `;

        Object.assign(toast.style, {
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 20px',
            borderRadius: '10px',
            background: type === 'success' ? '#10B981' : type === 'info' ? '#3B82F6' : '#EF4444',
            color: 'white',
            fontSize: '14px',
            fontWeight: '500',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            zIndex: '9999',
            animation: 'slideInRight 0.3s ease'
        });

        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(20px)';
            toast.style.transition = 'all 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
});
