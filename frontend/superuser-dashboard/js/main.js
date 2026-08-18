document.addEventListener('DOMContentLoaded', function() {
  initNavigationCards();
  initSystemControlCards();
  initLogoutModal();
  initHeaderUser();
  loadDashboardStats();
  loadPendingApprovals();
  loadSupervisorVerifications();
  initReviewModal();
});

function initHeaderUser() {
  const userName = localStorage.getItem('userName') || 'Superuser';
  const userRole = localStorage.getItem('userRole') || 'Superuser';
  
  const avatarEl = document.getElementById('headerAvatar');
  const nameEl = document.getElementById('headerUserName');
  const roleEl = document.querySelector('.header-user-role');
  
  if (avatarEl && userName) {
    const initials = userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    avatarEl.textContent = initials || 'SU';
  }
  if (nameEl) {
    nameEl.textContent = userName;
  }
  if (roleEl) {
    roleEl.textContent = userRole || 'Administrator';
  }
}

async function loadDashboardStats() {
  try {
    const users = await api.getUsers();
    const workers = users.filter(u => u.role === 'Worker');
    const activeWorkers = workers.filter(u => u.status === 'active').length;

    const crops = await api.getCrops();
    const tasks = await api.getTasks();

    const totalUsers = users.length;
    document.getElementById('total-users').textContent = totalUsers.toLocaleString();
    document.getElementById('users-footer').textContent = `${activeWorkers} active workers`;

    const activeSystems = 24;
    const totalSystems = 26;
    document.getElementById('active-systems').textContent = `${activeSystems} / ${totalSystems}`;
    document.getElementById('systems-footer').textContent = `${Math.round((activeSystems / totalSystems) * 100)}% System Uptime`;

    const pendingActions = tasks.filter(t => t.status === 'Pending').length;
    document.getElementById('pending-actions').textContent = pendingActions;
    document.getElementById('pending-footer').textContent = pendingActions > 0 ? 'Requires attention' : 'All caught up';
  } catch (error) {
    console.error('Failed to load dashboard stats:', error);
    document.getElementById('total-users').textContent = '?';
    document.getElementById('active-systems').textContent = '?';
    document.getElementById('pending-actions').textContent = '?';
  }
}

function initNavigationCards() {
  document.querySelectorAll('.management-card').forEach(card => {
    card.addEventListener('click', function(e) {
      if (this.tagName === 'A') return;
      const title = this.querySelector('.management-card-title')?.textContent;
      console.log(`Navigate to: ${title}`);
    });
  });
}

function initSystemControlCards() {
  const cards = document.querySelectorAll('.section:last-child .management-card');
  cards.forEach(card => {
    card.style.cursor = 'pointer';
  });
}

function initLogoutModal() {
  const logoutModal = document.getElementById('logoutModal');
  const cancelLogout = document.getElementById('cancelLogout');
  const confirmLogout = document.getElementById('confirmLogout');

  if (logoutModal) {
    if (cancelLogout) {
      cancelLogout.addEventListener('click', function() {
        logoutModal.classList.remove('active');
        document.body.style.overflow = '';
      });
    }

    if (confirmLogout) {
      confirmLogout.addEventListener('click', function() {
        localStorage.clear();
        window.location.href = '../global/index.html';
      });
    }

    logoutModal.addEventListener('click', function(e) {
      if (e.target === logoutModal) {
        logoutModal.classList.remove('active');
        document.body.style.overflow = '';
      }
    });

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && logoutModal && logoutModal.classList.contains('active')) {
        logoutModal.classList.remove('active');
        document.body.style.overflow = '';
      }
    });
  }
}

// --- Pending Approvals Management ---

async function loadPendingApprovals() {
  const section = document.getElementById('approvalsSection');
  const tbody = document.getElementById('approvalsTableBody');
  const badge = document.getElementById('approvalsBadge');
  const emptyState = document.getElementById('approvalsEmpty');

  if (!section) return;

  try {
    const pendingUsers = await api.getPendingApprovals();

    if (pendingUsers && pendingUsers.length > 0) {
      section.style.display = 'block';
      badge.textContent = `${pendingUsers.length} pending`;

      // Update the Pending Actions stat card too
      const pendingEl = document.getElementById('pending-actions');
      if (pendingEl) {
        const currentVal = parseInt(pendingEl.textContent) || 0;
        pendingEl.textContent = currentVal + pendingUsers.length;
        document.getElementById('pending-footer').textContent = 'Requires attention';
      }

      tbody.innerHTML = pendingUsers.map(user => `
        <tr data-user-id="${user.id}">
          <td>
            <div class="user-cell">
              <div class="user-avatar">${getInitials(user.name || user.firstName + ' ' + user.lastName)}</div>
              <div class="user-info">
                <span class="user-name">${user.name || user.firstName + ' ' + user.lastName}</span>
                <span class="user-email">${user.email || user.phone || '—'}</span>
              </div>
            </div>
          </td>
          <td><span class="badge badge-supervisor">${user.role}</span></td>
          <td><span class="timestamp">${formatDate(user.createdAt || user.joinedDate)}</span></td>
          <td><span class="badge badge-pending">Pending</span></td>
          <td>
            <div class="approval-actions">
              <button class="btn-approve" onclick="approveAccount(${user.id}, this)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                Approve
              </button>
              <button class="btn-reject" onclick="rejectAccount(${user.id}, this)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                Reject
              </button>
            </div>
          </td>
        </tr>
      `).join('');

      emptyState.style.display = 'none';
    } else {
      section.style.display = 'block';
      badge.textContent = '0 pending';
      tbody.closest('.table-container').style.display = 'none';
      emptyState.style.display = 'block';
    }
  } catch (error) {
    console.error('Failed to load pending approvals:', error);
    // Don't show section if API fails
    section.style.display = 'none';
  }
}

function getInitials(name) {
  if (!name) return '??';
  return name.split(' ').map(p => p[0]).join('').toUpperCase().substring(0, 2);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

async function approveAccount(userId, btnElement) {
  const row = btnElement.closest('tr');
  const buttons = row.querySelectorAll('button');
  buttons.forEach(b => b.disabled = true);
  btnElement.textContent = 'Approving...';

  try {
    await api.approveUser(userId);

    // Update the row to show approved
    const statusCell = row.querySelector('.badge-pending');
    if (statusCell) {
      statusCell.className = 'badge badge-active';
      statusCell.textContent = 'Approved';
    }

    const actionsCell = row.querySelector('.approval-actions');
    if (actionsCell) {
      actionsCell.innerHTML = '<span style="color:var(--color-success-text);font-weight:500;font-size:13px;">✓ Account activated</span>';
    }

    showToast('Account approved successfully! User can now log in.', 'success');

    // Update badge count
    updateApprovalBadge();
  } catch (error) {
    console.error('Failed to approve user:', error);
    showToast(error.message || 'Failed to approve account', 'error');
    buttons.forEach(b => b.disabled = false);
    btnElement.textContent = 'Approve';
  }
}

async function rejectAccount(userId, btnElement) {
  const row = btnElement.closest('tr');
  const userName = row.querySelector('.user-name')?.textContent || 'this user';

  if (!confirm(`Are you sure you want to reject ${userName}'s account? This will permanently delete their registration.`)) {
    return;
  }

  const buttons = row.querySelectorAll('button');
  buttons.forEach(b => b.disabled = true);
  btnElement.textContent = 'Rejecting...';

  try {
    await api.rejectUser(userId);

    row.style.transition = 'opacity 0.3s, transform 0.3s';
    row.style.opacity = '0';
    row.style.transform = 'translateX(20px)';

    setTimeout(() => {
      row.remove();
      updateApprovalBadge();
    }, 300);

    showToast('Account rejected and removed.', 'success');
  } catch (error) {
    console.error('Failed to reject user:', error);
    showToast(error.message || 'Failed to reject account', 'error');
    buttons.forEach(b => b.disabled = false);
    btnElement.textContent = 'Reject';
  }
}

function updateApprovalBadge() {
  const tbody = document.getElementById('approvalsTableBody');
  const badge = document.getElementById('approvalsBadge');
  const emptyState = document.getElementById('approvalsEmpty');

  if (!tbody || !badge) return;

  const pendingRows = tbody.querySelectorAll('.badge-pending');
  const count = pendingRows.length;
  badge.textContent = `${count} pending`;

  if (count === 0) {
    tbody.closest('.table-container').style.display = 'none';
    if (emptyState) emptyState.style.display = 'block';
  }
}

// --- Supervisor Verification Management ---

let currentVerificationRecord = null;

async function loadSupervisorVerifications() {
  const section = document.getElementById('supervisorVerificationsSection');
  const tbody = document.getElementById('supervisorVerificationsTableBody');
  const badge = document.getElementById('supervisorVerificationsBadge');
  const emptyState = document.getElementById('supervisorVerificationsEmpty');

  if (!section || !tbody) return;

  try {
    const pendingVerifications = await api.request('/verifications/pending');

    if (pendingVerifications && pendingVerifications.length > 0) {
      section.style.display = 'block';
      badge.textContent = `${pendingVerifications.length} pending`;

      tbody.innerHTML = pendingVerifications.map(item => `
        <tr data-verification-id="${item.id}">
          <td>
            <div class="user-cell">
              <div class="user-avatar">${getInitials(item.user?.name)}</div>
              <div class="user-info">
                <span class="user-name">${item.user?.name || 'Supervisor'}</span>
                <span class="user-email">${item.user?.email || item.user?.phone || '—'}</span>
              </div>
            </div>
          </td>
          <td>
            <div style="font-size:13px; font-weight:500;">${item.education?.highestQualification || '—'}</div>
            <div style="font-size:12px; color:var(--color-text-secondary);">${item.education?.institution || '—'}</div>
          </td>
          <td><span class="timestamp">${formatDate(item.createdAt)}</span></td>
          <td><span class="badge badge-pending">PENDING</span></td>
          <td>
            <button class="modal-btn confirm" style="padding: 6px 14px; font-size: 13px;" onclick="openReviewModal(${item.id})">
              Review Application
            </button>
          </td>
        </tr>
      `).join('');

      tbody.closest('.table-container').style.display = 'block';
      emptyState.style.display = 'none';
    } else {
      section.style.display = 'block';
      badge.textContent = '0 pending';
      tbody.closest('.table-container').style.display = 'none';
      emptyState.style.display = 'block';
    }
  } catch (error) {
    console.error('Failed to load supervisor verifications:', error);
    section.style.display = 'none';
  }
}

let pendingVerificationsCache = [];

window.openReviewModal = async function(id) {
  try {
    const pendingVerifications = await api.request('/verifications/pending');
    pendingVerificationsCache = pendingVerifications;
    const record = pendingVerifications.find(v => v.id === id);

    if (!record) {
      showToast('Verification record not found', 'error');
      return;
    }

    currentVerificationRecord = record;
    const reviewModal = document.getElementById('reviewModal');
    const applicantName = document.getElementById('reviewApplicantName');
    const reviewBody = document.getElementById('reviewDetailsBody');
    const rejectionContainer = document.getElementById('rejectionReasonContainer');
    const rejectionInput = document.getElementById('rejectionReasonInput');

    if (applicantName) applicantName.textContent = `Applicant: ${record.user?.name || 'Supervisor'} (${record.user?.email || ''})`;
    if (rejectionContainer) rejectionContainer.style.display = 'none';
    if (rejectionInput) rejectionInput.value = '';

    if (reviewBody) {
      reviewBody.innerHTML = `
        <div style="margin-bottom: 16px;">
          <h4 style="margin: 0 0 8px 0; color: #10b981; font-size: 14px;">Educational Qualifications</h4>
          <p style="margin: 4px 0;"><strong>Highest Qualification:</strong> ${record.education?.highestQualification || '—'}</p>
          <p style="margin: 4px 0;"><strong>Institution:</strong> ${record.education?.institution || '—'}</p>
          <p style="margin: 4px 0;"><strong>Field of Study:</strong> ${record.education?.fieldOfStudy || '—'}</p>
          <p style="margin: 4px 0;"><strong>Graduation Year:</strong> ${record.education?.graduationYear || '—'}</p>
        </div>

        <!-- Relevant Certifications -->
        <div style="margin-bottom: 16px;">
          <h4 style="margin: 0 0 8px 0; color: #10b981; font-size: 14px;">Relevant Certifications & Accreditations</h4>
          ${(record.certifications && record.certifications.length > 0) || (record.education?.certificationsList && record.education.certificationsList.length > 0) ? `
            <div style="display: flex; flex-direction: column; gap: 8px;">
              ${((record.certifications && record.certifications.length > 0) ? record.certifications : record.education.certificationsList).map((cert, cIdx) => `
                <div style="background: #0f172a; padding: 10px 14px; border-radius: 6px; border: 1px solid var(--color-border); border-left: 3px solid #10b981;">
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <strong style="color: #f8fafc; font-size: 13.5px;">📜 ${cert.name || `Certificate #${cIdx + 1}`}</strong>
                    ${cert.documentUrl ? `<a href="${cert.documentUrl}" target="_blank" style="color: #10b981; text-decoration: underline; font-weight: 500; font-size: 12px;">📄 View Certificate</a>` : '<span style="color:#64748b; font-size: 12px;">No document attached</span>'}
                  </div>
                  ${cert.description ? `<p style="margin: 6px 0 0 0; font-size: 12.5px; color: #94a3b8; line-height: 1.4;">"${cert.description}"</p>` : ''}
                </div>
              `).join('')}
            </div>
          ` : `<p style="margin: 4px 0; color: var(--color-text-secondary);">${record.education?.certifications || 'None submitted'}</p>`}
        </div>

        <div style="margin-bottom: 16px;">
          <h4 style="margin: 0 0 8px 0; color: #10b981; font-size: 14px;">Professional Experience</h4>
          <p style="margin: 4px 0;"><strong>Previous Employers:</strong> ${record.experience?.previousEmployers || 'None'}</p>
          <p style="margin: 4px 0;"><strong>Years of Experience:</strong> ${record.experience?.yearsOfExperience || 'None'}</p>
          <p style="margin: 4px 0;"><strong>Skills / Specialization:</strong> ${record.experience?.skills || 'None'}</p>
        </div>

        <div>
          <h4 style="margin: 0 0 8px 0; color: #10b981; font-size: 14px;">General Verification Documents (${record.documents?.length || 0})</h4>
          <div style="display: flex; flex-direction: column; gap: 8px;">
            ${(record.documents || []).map(doc => `
              <div style="display: flex; justify-content: space-between; align-items: center; background: #0f172a; padding: 10px 14px; border-radius: 6px; border: 1px solid var(--color-border);">
                <div>
                  <strong>${doc.name}</strong> <span style="font-size: 12px; color: var(--color-text-secondary);">(${doc.typeLabel || doc.type})</span>
                </div>
                ${doc.url ? `<a href="${doc.url}" target="_blank" style="color: #10b981; text-decoration: underline; font-weight: 500;">View File</a>` : '<span style="color:#94a3b8">No URL</span>'}
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    if (reviewModal) reviewModal.classList.add('active');
  } catch (err) {
    console.error('Failed to open review modal:', err);
  }
};

function initReviewModal() {
  const reviewModal = document.getElementById('reviewModal');
  const closeBtn = document.getElementById('closeReviewModal');
  const approveBtn = document.getElementById('approveVerificationBtn');
  const rejectBtn = document.getElementById('rejectVerificationBtn');
  const rejectionContainer = document.getElementById('rejectionReasonContainer');
  const rejectionInput = document.getElementById('rejectionReasonInput');

  if (closeBtn && reviewModal) {
    closeBtn.addEventListener('click', () => {
      reviewModal.classList.remove('active');
    });
  }

  if (approveBtn) {
    approveBtn.addEventListener('click', async () => {
      if (!currentVerificationRecord) return;
      approveBtn.disabled = true;
      approveBtn.textContent = 'Approving...';
      try {
        await api.request(`/verifications/${currentVerificationRecord.id}/approve`, {
          method: 'PATCH',
        });
        showToast('Supervisor verification approved successfully!', 'success');
        if (reviewModal) reviewModal.classList.remove('active');
        await loadSupervisorVerifications();
      } catch (err) {
        console.error('Approval failed:', err);
        showToast(err.message || 'Failed to approve verification', 'error');
      } finally {
        approveBtn.disabled = false;
        approveBtn.textContent = 'Approve & Verify';
      }
    });
  }

  if (rejectBtn) {
    rejectBtn.addEventListener('click', async () => {
      if (!currentVerificationRecord) return;

      if (rejectionContainer.style.display === 'none') {
        rejectionContainer.style.display = 'block';
        rejectionInput.focus();
        showToast('Please enter the rejection reason and click Reject again.', 'warning');
        return;
      }

      const rejectionReason = rejectionInput.value.trim();
      if (!rejectionReason) {
        showToast('Please enter a rejection reason.', 'error');
        return;
      }

      rejectBtn.disabled = true;
      rejectBtn.textContent = 'Rejecting...';
      try {
        await api.request(`/verifications/${currentVerificationRecord.id}/reject`, {
          method: 'PATCH',
          body: JSON.stringify({ rejectionReason }),
        });
        showToast('Supervisor verification request rejected.', 'success');
        if (reviewModal) reviewModal.classList.remove('active');
        await loadSupervisorVerifications();
      } catch (err) {
        console.error('Rejection failed:', err);
        showToast(err.message || 'Failed to reject verification', 'error');
      } finally {
        rejectBtn.disabled = false;
        rejectBtn.textContent = 'Reject Application';
      }
    });
  }
}