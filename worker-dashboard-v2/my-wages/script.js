document.addEventListener('DOMContentLoaded', function() {
  const backBtn = document.getElementById('backBtn');
  const monthFilter = document.getElementById('monthFilter');

  backBtn.addEventListener('click', function() {
    window.location.href = '../index.html';
  });

  monthFilter.addEventListener('change', function() {
    console.log('Filter changed to:', this.value);
  });
});
