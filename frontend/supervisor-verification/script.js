document.addEventListener('DOMContentLoaded', async function() {
  const userId = localStorage.getItem('userId');
  const userRole = localStorage.getItem('userRole');
  let userName = localStorage.getItem('userName') || 'Supervisor';

  // Fix duplicated name parts (e.g. "Hemanth Hemanth" -> "Hemanth")
  const nameParts = userName.trim().split(/\s+/);
  if (nameParts.length >= 2) {
    const uniqueParts = [];
    nameParts.forEach(part => {
      if (!uniqueParts.some(p => p.toLowerCase() === part.toLowerCase())) {
        uniqueParts.push(part);
      }
    });
    userName = uniqueParts.join(' ');
  }

  const userNameDisplay = document.getElementById('userNameDisplay');
  if (userNameDisplay) userNameDisplay.textContent = userName;

  // Logout handler
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', function() {
      localStorage.clear();
      window.location.href = '../global/index.html';
    });
  }

  // Go to Dashboard button
  const goToDashboardBtn = document.getElementById('goToDashboardBtn');
  if (goToDashboardBtn) {
    goToDashboardBtn.addEventListener('click', function() {
      localStorage.setItem('userStatus', 'VERIFIED');
      window.location.href = '../supervisor-dashboard/index.html';
    });
  }

  // File Upload State
  let uploadedDocuments = [];

  const addDocBtn = document.getElementById('addDocBtn');
  const docTypeSelect = document.getElementById('docType');
  const docFileInput = document.getElementById('docFile');
  const uploadedFilesContainer = document.getElementById('uploadedFilesContainer');

  if (addDocBtn) {
    addDocBtn.addEventListener('click', function() {
      const file = docFileInput.files[0];
      if (!file) {
        alert('Please choose a file to upload.');
        return;
      }

      // Check max file size (15MB)
      const MAX_FILE_SIZE = 15 * 1024 * 1024;
      if (file.size > MAX_FILE_SIZE) {
        alert(`The selected file "${file.name}" is too large (${(file.size / (1024 * 1024)).toFixed(1)}MB). Please choose a file smaller than 15MB.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = function(e) {
        const fileData = {
          name: file.name,
          type: docTypeSelect.value,
          typeLabel: docTypeSelect.options[docTypeSelect.selectedIndex].text,
          url: e.target.result // Base64 data URL
        };

        uploadedDocuments.push(fileData);
        docFileInput.value = '';
        renderUploadedFiles();
      };
      reader.readAsDataURL(file);
    });
  }

  function renderUploadedFiles() {
    if (!uploadedFilesContainer) return;

    if (uploadedDocuments.length === 0) {
      uploadedFilesContainer.innerHTML = '<p class="no-docs-text">No documents added yet. Select a file above and click "Add Document".</p>';
      return;
    }

    uploadedFilesContainer.innerHTML = uploadedDocuments.map((doc, idx) => `
      <div class="file-item">
        <div class="file-info">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          <div>
            <div class="file-name">${escapeHtml(doc.name)}</div>
            <span class="file-badge">${escapeHtml(doc.typeLabel || doc.type)}</span>
          </div>
        </div>
        <button type="button" class="btn-remove-file" onclick="removeDocument(${idx})" title="Remove">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    `).join('');
  }

  window.removeDocument = function(index) {
    uploadedDocuments.splice(index, 1);
    renderUploadedFiles();
  };

  // Form Submit Handler
  const verificationForm = document.getElementById('verificationForm');
  if (verificationForm) {
    verificationForm.addEventListener('submit', async function(e) {
      e.preventDefault();

      if (uploadedDocuments.length === 0) {
        alert('Please add at least one verification document (e.g. Government ID or Educational Certificate).');
        return;
      }

      const education = {
        highestQualification: document.getElementById('highestQualification').value.trim(),
        institution: document.getElementById('institution').value.trim(),
        fieldOfStudy: document.getElementById('fieldOfStudy').value.trim(),
        graduationYear: document.getElementById('graduationYear').value.trim(),
        certifications: document.getElementById('certifications').value.trim()
      };

      const experience = {
        previousEmployers: document.getElementById('previousEmployers').value.trim(),
        yearsOfExperience: document.getElementById('yearsOfExperience').value.trim(),
        skills: document.getElementById('skills').value.trim()
      };

      const payload = {
        documents: uploadedDocuments,
        education,
        experience
      };

      const submitBtn = document.getElementById('submitBtn');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';
      }

      try {
        const response = await api.request('/verifications/submit', {
          method: 'POST',
          body: JSON.stringify(payload)
        });

        localStorage.setItem('userStatus', 'PENDING_VERIFICATION');

        showStatusView({
          status: 'PENDING_VERIFICATION',
          documents: uploadedDocuments,
          education,
          experience
        });

      } catch (err) {
        console.error('Verification submission failed:', err);
        alert(err.message || 'Failed to submit verification request. Please try again.');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            Submit Verification Request
          `;
        }
      }
    });
  }

  // Load Existing Verification Status
  await checkVerificationStatus();

  async function checkVerificationStatus() {
    try {
      const record = await api.request('/verifications/my-status');
      if (record) {
        if (record.status) {
          localStorage.setItem('userStatus', record.status);
        }
        showStatusView(record);
      }
    } catch (err) {
      console.log('No existing verification record found yet.');
    }
  }

  function showStatusView(record) {
    const statusBanner = document.getElementById('statusBanner');
    const bannerTitle = document.getElementById('bannerTitle');
    const bannerMessage = document.getElementById('bannerMessage');
    const verifiedCard = document.getElementById('verifiedCard');
    const formCard = document.getElementById('formCard');
    const summaryCard = document.getElementById('summaryCard');
    const resubmitContainer = document.getElementById('resubmitContainer');

    if (!record || !record.status) return;

    if (record.status === 'VERIFIED') {
      localStorage.setItem('userStatus', 'VERIFIED');
      if (statusBanner) {
        statusBanner.className = 'status-banner banner-verified';
        statusBanner.style.display = 'flex';
        bannerTitle.textContent = 'Verification Approved';
        bannerMessage.textContent = 'Your supervisor account has been verified. You now have full access to supervisor tools.';
      }
      if (verifiedCard) verifiedCard.style.display = 'block';
      if (formCard) formCard.style.display = 'none';
      if (summaryCard) summaryCard.style.display = 'none';
      return;
    }

    if (record.status === 'PENDING_VERIFICATION') {
      if (statusBanner) {
        statusBanner.className = 'status-banner banner-pending';
        statusBanner.style.display = 'flex';
        bannerTitle.textContent = 'Verification Request Submitted';
        bannerMessage.textContent = 'Your verification request has been submitted successfully. Our team will review your documents. You will be notified once your account has been verified.';
      }
      if (verifiedCard) verifiedCard.style.display = 'none';
      if (formCard) formCard.style.display = 'none';
      if (summaryCard) summaryCard.style.display = 'block';
      populateSummary(record);
      return;
    }

    if (record.status === 'REJECTED') {
      if (statusBanner) {
        statusBanner.className = 'status-banner banner-rejected';
        statusBanner.style.display = 'flex';
        bannerTitle.textContent = 'Verification Request Rejected';
        bannerMessage.textContent = record.rejectionReason || 'Your verification request was rejected. Please review the details, update your documents, and resubmit.';
      }
      if (verifiedCard) verifiedCard.style.display = 'none';
      if (formCard) formCard.style.display = 'block';
      if (summaryCard) summaryCard.style.display = 'none';

      // Pre-fill form for resubmission
      if (record.education) {
        if (document.getElementById('highestQualification')) document.getElementById('highestQualification').value = record.education.highestQualification || '';
        if (document.getElementById('institution')) document.getElementById('institution').value = record.education.institution || '';
        if (document.getElementById('fieldOfStudy')) document.getElementById('fieldOfStudy').value = record.education.fieldOfStudy || '';
        if (document.getElementById('graduationYear')) document.getElementById('graduationYear').value = record.education.graduationYear || '';
        if (document.getElementById('certifications')) document.getElementById('certifications').value = record.education.certifications || '';
      }
      if (record.experience) {
        if (document.getElementById('previousEmployers')) document.getElementById('previousEmployers').value = record.experience.previousEmployers || '';
        if (document.getElementById('yearsOfExperience')) document.getElementById('yearsOfExperience').value = record.experience.yearsOfExperience || '';
        if (document.getElementById('skills')) document.getElementById('skills').value = record.experience.skills || '';
      }
      if (record.documents && Array.isArray(record.documents)) {
        uploadedDocuments = [...record.documents];
        renderUploadedFiles();
      }

      // Update submit button text to Resubmit
      const submitBtn = document.getElementById('submitBtn');
      if (submitBtn) {
        submitBtn.innerHTML = `
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
          Update & Resubmit Verification Request
        `;
      }
    }
  }

  function populateSummary(record) {
    if (record.education) {
      document.getElementById('sumQualification').textContent = record.education.highestQualification || '—';
      document.getElementById('sumInstitution').textContent = record.education.institution || '—';
      document.getElementById('sumField').textContent = record.education.fieldOfStudy || '—';
      document.getElementById('sumGradYear').textContent = record.education.graduationYear || '—';
      document.getElementById('sumCerts').textContent = record.education.certifications || '—';
    }

    if (record.experience) {
      document.getElementById('sumEmployers').textContent = record.experience.previousEmployers || '—';
      document.getElementById('sumExpYears').textContent = record.experience.yearsOfExperience || '—';
      document.getElementById('sumSkills').textContent = record.experience.skills || '—';
    }

    const sumDocsList = document.getElementById('sumDocsList');
    if (sumDocsList && record.documents) {
      sumDocsList.innerHTML = record.documents.map(doc => `
        <div class="sum-doc-chip">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          <span>${escapeHtml(doc.name)}</span>
          <span style="font-size:11px;opacity:0.7">(${escapeHtml(doc.typeLabel || doc.type)})</span>
        </div>
      `).join('');
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
});
