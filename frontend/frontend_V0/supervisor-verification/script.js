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

  // General Verification Files State
  let uploadedDocuments = [];

  const addDocBtn = document.getElementById('addDocBtn');
  const docTypeSelect = document.getElementById('docType');
  const docFileInput = document.getElementById('docFile');
  const uploadedFilesContainer = document.getElementById('uploadedFilesContainer');

  if (addDocBtn) {
    addDocBtn.addEventListener('click', function() {
      const file = docFileInput.files[0];
      if (!file) {
        dialog.warning('Please choose a file to upload.', { title: 'Required' });
        return;
      }

      const MAX_FILE_SIZE = 15 * 1024 * 1024;
      if (file.size > MAX_FILE_SIZE) {
        dialog.warning(`The selected file "${file.name}" is too large (${(file.size / (1024 * 1024)).toFixed(1)}MB). Please choose a file smaller than 15MB.`, { title: 'File Too Large' });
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

  // =========================================================================
  // Relevant Certifications Management (Dynamic Multi-Card with Upload & Notes)
  // =========================================================================
  let certificationsData = [
    {
      name: 'Certified Crop Advisor (CCA)',
      description: 'Accredited certification covering nutrient management, soil & water management, integrated pest management, and crop production.',
      documentName: '',
      documentUrl: ''
    }
  ];

  const certsContainer = document.getElementById('certificationsContainer');
  const btnAddCertCard = document.getElementById('btnAddCertCard');

  function saveCertificationsFromDOM() {
    if (!certsContainer) return;
    const cards = certsContainer.querySelectorAll('.cert-card-item');
    certificationsData = Array.from(cards).map(card => {
      const idx = parseInt(card.dataset.index, 10);
      const existing = certificationsData[idx] || {};
      return {
        name: card.querySelector('.cert-name-input')?.value.trim() || '',
        description: card.querySelector('.cert-desc-textarea')?.value.trim() || '',
        documentName: card.dataset.docName || existing.documentName || '',
        documentUrl: card.dataset.docUrl || existing.documentUrl || ''
      };
    });
  }

  function renderCertCards() {
    if (!certsContainer) return;

    if (certificationsData.length === 0) {
      certsContainer.innerHTML = `
        <div style="background: #FFFFFF; border: 1.5px dashed var(--color-border); border-radius: var(--radius-md); padding: 18px; text-align: center; color: var(--color-text-muted); font-size: 13.5px;">
          No certifications added yet. Click <strong>"+ Add Another Certification"</strong> below to attach your certificates.
        </div>
      `;
      return;
    }

    certsContainer.innerHTML = certificationsData.map((cert, idx) => `
      <div class="cert-card-item" data-index="${idx}" data-doc-name="${escapeHtml(cert.documentName || '')}" data-doc-url="${escapeHtml(cert.documentUrl || '')}">
        <div class="cert-card-top">
          <div class="cert-tag-group">
            <span class="cert-badge-pill">📜 Certificate #${idx + 1}</span>
            <span class="cert-card-title-preview">${escapeHtml(cert.name || 'New Certification')}</span>
          </div>
          <button type="button" class="btn-remove-cert" onclick="removeCertification(${idx})" title="Remove this certificate">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="14" height="14"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            <span>Remove</span>
          </button>
        </div>

        <div class="form-group" style="margin-bottom: 12px;">
          <label class="info-label" style="font-weight: 600; color: #1E293B; margin-bottom: 4px; display: block;">
            Certification Name / Type <span class="required" style="color: #DC2626;">*</span>
          </label>
          <input type="text" class="form-input cert-name-input" placeholder="e.g. Certified Crop Advisor, Organic Agriculture Specialist" value="${escapeHtml(cert.name || '')}">
        </div>

        <div class="form-group" style="margin-bottom: 12px;">
          <label class="info-label" style="font-weight: 600; color: #1E293B; margin-bottom: 4px; display: block;">
            Explain the Certificate / What it represents <span class="required" style="color: #DC2626;">*</span>
          </label>
          <textarea class="cert-field-textarea cert-desc-textarea" rows="2" placeholder="Explain what this certification represents, issuing authority, skills verified, or specialization details...">${escapeHtml(cert.description || '')}</textarea>
        </div>

        <div class="cert-upload-box">
          <div class="cert-file-header">
            <span class="cert-file-label">Upload Certificate Document / PDF:</span>
            ${cert.documentUrl ? `
              <a href="${cert.documentUrl}" target="_blank" class="sum-cert-doc-link" style="padding: 2px 8px; font-size: 11.5px;">
                📄 View Attached Document
              </a>
            ` : ''}
          </div>

          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <input type="file" class="file-input cert-file-input" data-index="${idx}" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" style="flex: 1; min-width: 200px;">
            ${cert.documentName ? `
              <div class="cert-file-attached">
                <span>📎 <strong>${escapeHtml(cert.documentName)}</strong></span>
                <button type="button" class="btn-remove-file" onclick="removeCertDocument(${idx})" title="Remove attached document" style="margin-left: 8px;">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            ` : '<span style="font-size: 12px; color: var(--color-text-muted);">No document attached yet</span>'}
          </div>
        </div>
      </div>
    `).join('');

    // Attach listeners for live preview & file upload
    certsContainer.querySelectorAll('.cert-name-input').forEach(input => {
      input.addEventListener('input', (e) => {
        const preview = e.target.closest('.cert-card-item')?.querySelector('.cert-card-title-preview');
        if (preview) preview.textContent = e.target.value.trim() || 'New Certification';
      });
    });

    certsContainer.querySelectorAll('.cert-file-input').forEach(input => {
      input.addEventListener('change', function(e) {
        const file = this.files[0];
        if (!file) return;
        const idx = parseInt(this.dataset.index, 10);

        const MAX_FILE_SIZE = 15 * 1024 * 1024;
        if (file.size > MAX_FILE_SIZE) {
          dialog.warning(`The selected file "${file.name}" is too large. Please choose a file under 15MB.`, { title: 'File Too Large' });
          return;
        }

        const reader = new FileReader();
        reader.onload = function(evt) {
          saveCertificationsFromDOM();
          if (certificationsData[idx]) {
            certificationsData[idx].documentName = file.name;
            certificationsData[idx].documentUrl = evt.target.result;
          }
          renderCertCards();
        };
        reader.readAsDataURL(file);
      });
    });
  }

  window.removeCertification = function(index) {
    saveCertificationsFromDOM();
    certificationsData.splice(index, 1);
    renderCertCards();
  };

  window.removeCertDocument = function(index) {
    saveCertificationsFromDOM();
    if (certificationsData[index]) {
      certificationsData[index].documentName = '';
      certificationsData[index].documentUrl = '';
    }
    renderCertCards();
  };

  if (btnAddCertCard) {
    btnAddCertCard.addEventListener('click', () => {
      saveCertificationsFromDOM();
      certificationsData.push({
        name: '',
        description: '',
        documentName: '',
        documentUrl: ''
      });
      renderCertCards();
      const newInputs = certsContainer.querySelectorAll('.cert-name-input');
      const lastInput = newInputs[newInputs.length - 1];
      if (lastInput) lastInput.focus();
    });
  }

  // Initial render of certifications
  renderCertCards();

  // =========================================================================
  // Form Submit Handler
  // =========================================================================
  const verificationForm = document.getElementById('verificationForm');
  if (verificationForm) {
    verificationForm.addEventListener('submit', async function(e) {
      e.preventDefault();

      if (uploadedDocuments.length === 0) {
        dialog.warning('Please add at least one verification document (e.g. Government ID or Educational Certificate).', { title: 'Required' });
        return;
      }

      saveCertificationsFromDOM();

      const certNamesList = certificationsData.map(c => c.name).filter(Boolean).join(', ');

      const education = {
        highestQualification: document.getElementById('highestQualification').value.trim(),
        institution: document.getElementById('institution').value.trim(),
        fieldOfStudy: document.getElementById('fieldOfStudy').value.trim(),
        graduationYear: document.getElementById('graduationYear').value.trim(),
        certifications: certNamesList,
        certificationsList: certificationsData
      };

      const experience = {
        previousEmployers: document.getElementById('previousEmployers').value.trim(),
        yearsOfExperience: document.getElementById('yearsOfExperience').value.trim(),
        skills: document.getElementById('skills').value.trim()
      };

      const payload = {
        documents: uploadedDocuments,
        certifications: certificationsData,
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
          certifications: certificationsData,
          education,
          experience
        });

      } catch (err) {
        console.error('Verification submission failed:', err);
        await dialog.error(err.message || 'Failed to submit verification request. Please try again.', { title: 'Error' });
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
      }
      if (record.experience) {
        if (document.getElementById('previousEmployers')) document.getElementById('previousEmployers').value = record.experience.previousEmployers || '';
        if (document.getElementById('yearsOfExperience')) document.getElementById('yearsOfExperience').value = record.experience.yearsOfExperience || '';
        if (document.getElementById('skills')) document.getElementById('skills').value = record.experience.skills || '';
      }
      if (record.certifications && Array.isArray(record.certifications) && record.certifications.length > 0) {
        certificationsData = JSON.parse(JSON.stringify(record.certifications));
        renderCertCards();
      } else if (record.education?.certificationsList) {
        certificationsData = JSON.parse(JSON.stringify(record.education.certificationsList));
        renderCertCards();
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

    // Render Submitted Certifications Cards
    const sumCertsCardsContainer = document.getElementById('sumCertsCardsContainer');
    const certsList = record.certifications || record.education?.certificationsList || [];
    if (sumCertsCardsContainer) {
      if (certsList.length === 0) {
        sumCertsCardsContainer.innerHTML = '<p class="no-docs-text">No certifications submitted.</p>';
      } else {
        sumCertsCardsContainer.innerHTML = certsList.map((cert, idx) => `
          <div class="sum-cert-card">
            <div class="sum-cert-header">
              <span class="sum-cert-title">📜 ${escapeHtml(cert.name || `Certificate #${idx + 1}`)}</span>
              ${cert.documentUrl ? `
                <a href="${cert.documentUrl}" target="_blank" class="sum-cert-doc-link" download="${escapeHtml(cert.documentName || 'certificate')}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  <span>View / Download Document</span>
                </a>
              ` : '<span style="font-size: 11.5px; color: var(--color-text-muted);">No document file</span>'}
            </div>
            ${cert.description ? `<p class="sum-cert-desc">"${escapeHtml(cert.description)}"</p>` : '<p class="sum-cert-desc" style="font-style:italic;color:#94a3b8">No description provided</p>'}
          </div>
        `).join('');
      }
    }

    // Render Uploaded General Documents
    const sumDocsList = document.getElementById('sumDocsList');
    if (sumDocsList && record.documents) {
      if (record.documents.length === 0) {
        sumDocsList.innerHTML = '<p class="no-docs-text">No documents uploaded.</p>';
      } else {
        sumDocsList.innerHTML = record.documents.map(doc => `
          <div class="sum-doc-chip">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <span>${escapeHtml(doc.name)}</span>
            <span style="font-size:11px;opacity:0.7">(${escapeHtml(doc.typeLabel || doc.type)})</span>
            ${doc.url ? `<a href="${doc.url}" target="_blank" style="margin-left:6px; color:#7C3AED; font-weight:600; text-decoration:underline;">View</a>` : ''}
          </div>
        `).join('');
      }
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
});
