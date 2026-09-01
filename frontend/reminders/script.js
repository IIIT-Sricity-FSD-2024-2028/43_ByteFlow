document.addEventListener('DOMContentLoaded', function() {
    const addReminderBtn = document.getElementById('addReminderBtn');
    
    if (addReminderBtn) {
        addReminderBtn.addEventListener('click', function() {
            dialog.info('Add Reminder modal would open here', { title: 'Info' });
        });
    }
});
