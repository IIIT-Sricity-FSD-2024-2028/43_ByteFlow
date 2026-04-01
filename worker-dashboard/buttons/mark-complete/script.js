document.addEventListener('DOMContentLoaded', function() {
  const backBtn = document.getElementById('backBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  const completeBtn = document.getElementById('completeBtn');
  const toast = document.getElementById('toast');

  function goBack() { window.location.href = '../../index.html'; }

  backBtn.addEventListener('click', goBack);
  cancelBtn.addEventListener('click', goBack);

  completeBtn.addEventListener('click', function() {
    const checked = document.querySelectorAll('#checklist input:checked');
    if (checked.length < 2) {
      alert('Please complete at least 2 checklist items before marking as complete.');
      return;
    }
    const notes = document.getElementById('completionNotes').value.trim();
    console.log('Task completed:', { checklist: Array.from(checked).map(function(c){return c.value;}), notes: notes });
    toast.classList.add('show');
    setTimeout(function() { toast.classList.remove('show'); setTimeout(goBack, 300); }, 2000);
  });
});
