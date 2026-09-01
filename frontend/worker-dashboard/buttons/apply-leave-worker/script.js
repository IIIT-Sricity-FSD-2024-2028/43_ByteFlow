document.addEventListener('DOMContentLoaded', function() {
  const backBtn = document.getElementById('backBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  const leaveForm = document.getElementById('leaveForm');

  if (backBtn) {
    backBtn.addEventListener('click', function() {
      window.location.href = '../../attendance/index.html';
    });
  }

  if (cancelBtn) {
    cancelBtn.addEventListener('click', function() {
      window.location.href = '../../attendance/index.html';
    });
  }

  if (leaveForm) {
    leaveForm.addEventListener('submit', function(e) {
      e.preventDefault();
      await dialog.success('Leave request submitted successfully!', { title: 'Success' });
      window.location.href = '../../attendance/index.html';
    });
  }
});
