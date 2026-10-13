document.addEventListener('DOMContentLoaded', async function() {
  const backBtn = document.getElementById('backBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  const startBtn = document.getElementById('startBtn');
  const toast = document.getElementById('toast');

  const params = new URLSearchParams(window.location.search);
  const taskId = params.get('id');

  function goBack() { window.location.href = '../../index.html'; }

  if (backBtn) backBtn.addEventListener('click', goBack);
  if (cancelBtn) cancelBtn.addEventListener('click', goBack);

  if (startBtn) {
    startBtn.addEventListener('click', async function() {
      if (!taskId) {
        await dialog.error('Task ID is missing', { title: 'Error' });
        return;
      }

      const checked = document.querySelectorAll('#equipmentCheck input:checked');
      if (checked.length === 0) {
        await dialog.warning('Please confirm you have at least one piece of required equipment.', { title: 'Required' });
        return;
      }
      
      const notes = document.getElementById('startNotes')?.value.trim() || '';
      const equipment = Array.from(checked).map(c => c.value);

      try {
        // Update status to in-progress
        await api.updateTaskStatus(parseInt(taskId), 'in-progress');
        
        // Optionally update task with notes and equipment if needed, 
        // but status update is the primary action.
        console.log('Task started:', { taskId, equipment, notes });
        
        if (toast) {
          toast.classList.add('show');
          setTimeout(function() { 
            toast.classList.remove('show'); 
            setTimeout(goBack, 300); 
          }, 2000);
        } else {
          goBack();
        }
      } catch (error) {
        console.error('Failed to start task:', error);
        await dialog.error('Failed to start task. Please try again.', { title: 'Error' });
      }
    });
  }

  const userRole = localStorage.getItem('userRole') || 'Worker';
  const userId = parseInt(localStorage.getItem('userId'));
  api.registerSocket(userRole, userId);
});
