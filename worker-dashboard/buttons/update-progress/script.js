document.addEventListener('DOMContentLoaded', function() {
  const backBtn = document.getElementById('backBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  const submitBtn = document.getElementById('submitBtn');
  const progressPercent = document.getElementById('progressPercent');
  const progressValue = document.getElementById('progressValue');
  const progressBar = document.getElementById('progressBar');
  const toast = document.getElementById('toast');

  function goBack() {
    window.location.href = '../../index.html';
  }

  backBtn.addEventListener('click', goBack);
  cancelBtn.addEventListener('click', goBack);

  progressPercent.addEventListener('input', function() {
    const val = this.value;
    progressValue.textContent = val + '%';
    progressBar.style.width = val + '%';
  });

  submitBtn.addEventListener('click', function() {
    const notes = document.getElementById('progressNotes').value.trim();
    const status = document.getElementById('progressStatus').value;
    const progress = progressPercent.value;

    console.log('Progress update:', { progress: progress, status: status, notes: notes });

    toast.classList.add('show');
    setTimeout(function() {
      toast.classList.remove('show');
      setTimeout(goBack, 300);
    }, 2000);
  });
});
