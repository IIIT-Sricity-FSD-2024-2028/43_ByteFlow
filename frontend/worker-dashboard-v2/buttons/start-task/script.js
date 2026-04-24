document.addEventListener('DOMContentLoaded', function() {
  const backBtn = document.getElementById('backBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  const startBtn = document.getElementById('startBtn');
  const toast = document.getElementById('toast');

  function goBack() { window.location.href = '../../index.html'; }

  backBtn.addEventListener('click', goBack);
  cancelBtn.addEventListener('click', goBack);

  startBtn.addEventListener('click', function() {
    const checked = document.querySelectorAll('#equipmentCheck input:checked');
    if (checked.length === 0) {
      alert('Please confirm you have at least one piece of required equipment.');
      return;
    }
    const notes = document.getElementById('startNotes').value.trim();
    console.log('Task started:', { equipment: Array.from(checked).map(function(c){return c.value;}), notes: notes });
    toast.classList.add('show');
    setTimeout(function() { toast.classList.remove('show'); setTimeout(goBack, 300); }, 2000);
  });
});
