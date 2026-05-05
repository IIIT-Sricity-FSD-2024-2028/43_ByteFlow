let isSubmitting = false;

document.addEventListener('DOMContentLoaded', function() {
  const backBtn = document.getElementById('backBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  const submitBtn = document.getElementById('submitBtn');
  const toast = document.getElementById('toast');
  const issueDesc = document.getElementById('issueDescription');
  const charCount = document.getElementById('charCount');

  function goBack() { window.location.href = '../index.html'; }

  backBtn.addEventListener('click', goBack);
  cancelBtn.addEventListener('click', goBack);

  issueDesc.addEventListener('input', function() {
    const len = this.value.length;
    if (charCount) charCount.textContent = len;
    if (len >= 20) {
      this.closest('.form-group').classList.remove('has-error');
    }
  });

  document.querySelectorAll('select, .form-input').forEach(function(el) {
    el.addEventListener('change', function() {
      if (this.value) this.closest('.form-group').classList.remove('has-error');
    });
  });

  submitBtn.addEventListener('click', async function() {
    if (isSubmitting) return;
    
    let valid = true;
    
    const type = document.getElementById('issueType');
    if (!type.value) { 
      type.closest('.form-group').classList.add('has-error'); 
      valid = false; 
    }
    
    const title = document.getElementById('issueTitle');
    if (!title.value.trim()) { 
      title.closest('.form-group').classList.add('has-error'); 
      valid = false; 
    }
    
    const location = document.getElementById('issueLocation');
    if (!location.value.trim()) { 
      location.closest('.form-group').classList.add('has-error'); 
      valid = false; 
    }
    
    const priority = document.getElementById('issuePriority');
    if (!priority.value) { 
      priority.closest('.form-group').classList.add('has-error'); 
      valid = false; 
    }
    
    const desc = issueDesc.value.trim();
    if (desc.length < 20) { 
      issueDesc.closest('.form-group').classList.add('has-error'); 
      valid = false; 
    }
    
    if (!valid) return;
    
    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';
    
    try {
      const workerId = parseInt(localStorage.getItem('userId'));
      const issueData = {
        title: title.value.trim(),
        description: desc,
        category: type.value,
        priority: priority.value,
        location: location.value.trim(),
        status: 'open',
        reportedBy: workerId
      };
      
      const result = await api.createIssue(issueData);
      console.log('Issue reported via API:', issueData);
      
      // Emit socket event to notify farmer
      try {
        await api.ensureSocketConnected();
        api.emit('issues:change', {
          action: 'create',
          data: result,
          reportedBy: workerId
        });
      } catch (e) {
        console.log('Socket notification failed, farmer dashboard will sync via polling');
      }
      
      showToast('Issue reported successfully!');
      setTimeout(goBack, 2000);
        } catch (error) {
            console.error('Failed to report issue:', error);
            const errorMsg = error?.message || error?.response?.data?.message || 'Unknown error';
            showToast('Failed to report issue: ' + errorMsg, 'error');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Submit Report';
        }
  });

  function showToast(message, type = 'success') {
    if (!toast) return;
    
    toast.textContent = message;
    
    toast.classList.add('show');
    setTimeout(function() { 
      toast.classList.remove('show'); 
    }, 3000);
  }
});