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
    charCount.textContent = len;
    if (len >= 20) {
      this.closest('.form-group').classList.remove('has-error');
    }
  });

  document.querySelectorAll('select, .form-input').forEach(function(el) {
    el.addEventListener('change', function() {
      if (this.value) this.closest('.form-group').classList.remove('has-error');
    });
  });

  submitBtn.addEventListener('click', function() {
    let valid = true;

    const type = document.getElementById('issueType');
    if (!type.value) { type.closest('.form-group').classList.add('has-error'); valid = false; }

    const title = document.getElementById('issueTitle');
    if (!title.value.trim()) { title.closest('.form-group').classList.add('has-error'); valid = false; }

    const location = document.getElementById('issueLocation');
    if (!location.value.trim()) { location.closest('.form-group').classList.add('has-error'); valid = false; }

    const priority = document.getElementById('issuePriority');
    if (!priority.value) { priority.closest('.form-group').classList.add('has-error'); valid = false; }

    const desc = issueDesc.value.trim();
    if (desc.length < 20) { issueDesc.closest('.form-group').classList.add('has-error'); valid = false; }

    if (!valid) return;

    console.log('Issue reported:', {
      type: type.value, title: title.value, location: location.value,
      priority: priority.value, description: desc
    });

    toast.classList.add('show');
    setTimeout(function() { toast.classList.remove('show'); setTimeout(goBack, 300); }, 2000);
  });
});
