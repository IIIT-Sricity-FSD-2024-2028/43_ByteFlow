document.addEventListener('DOMContentLoaded', function() {
    const approveButtons = document.querySelectorAll('.approve');
    approveButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const leaveItem = this.closest('.leave-item');
            const badge = leaveItem.querySelector('.badge');
            if (badge) {
                badge.textContent = 'Approved';
                badge.className = 'badge green';
            }
            const actionsDiv = leaveItem.querySelector('.actions');
            if (actionsDiv) actionsDiv.remove();
        });
    });

    const rejectButtons = document.querySelectorAll('.reject');
    rejectButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const leaveItem = this.closest('.leave-item');
            const badge = leaveItem.querySelector('.badge');
            if (badge) {
                badge.textContent = 'Rejected';
                badge.className = 'badge red';
            }
            const actionsDiv = leaveItem.querySelector('.actions');
            if (actionsDiv) actionsDiv.remove();
        });
    });
});
