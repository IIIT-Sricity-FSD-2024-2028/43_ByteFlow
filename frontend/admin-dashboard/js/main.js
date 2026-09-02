document.addEventListener('DOMContentLoaded', function() {
  initNavigationCards();
  initSystemControlCards();
  initLogoutModal();
  initHeaderUser();
  loadDashboardStats();
  loadPendingApprovals();
  loadSupervisorVerifications();
  loadDashboardComplaints();
  initReviewModal();

  if (typeof api !== 'undefined') {
    api.on('issues:change', (event) => {
      console.log('Real-time complaint change:', event);
      loadDashboardComplaints(true);
      loadDashboardStats();
    });
    api.registerSocket('Admin');
  }
});

function initHeaderUser() {
  const userName = localStorage.getItem('userName') || 'Admin';
  const userRole = localStorage.getItem('userRole') || 'Admin';
  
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
    const totalUsersEl = document.getElementById('total-users');
    const usersFooterEl = document.getElementById('users-footer');
    if (totalUsersEl) totalUsersEl.textContent = totalUsers.toLocaleString();
    if (usersFooterEl) usersFooterEl.textContent = `${activeWorkers} active workers`;

    const activeSystems = 24;
    const totalSystems = 26;
    const activeSystemsEl = document.getElementById('active-systems');
    const systemsFooterEl = document.getElementById('systems-footer');
    if (activeSystemsEl) activeSystemsEl.textContent = `${activeSystems} / ${totalSystems}`;
    if (systemsFooterEl) systemsFooterEl.textContent = `${Math.round((activeSystems / totalSystems) * 100)}% System Uptime`;

    const pendingActions = tasks.filter(t => t.status === 'Pending').length;
    const pendingActionsEl = document.getElementById('pending-actions');
    const pendingFooterEl = document.getElementById('pending-footer');
    if (pendingActionsEl) pendingActionsEl.textContent = pendingActions;
    if (pendingFooterEl) pendingFooterEl.textContent = pendingActions > 0 ? 'Requires attention' : 'All caught up';

    // Complaints statistics
    try {
      const stats = await api.getComplaintStats();
      const openComplaintsEl = document.getElementById('open-complaints');
      const complaintsFooterEl = document.getElementById('complaints-footer');
      if (openComplaintsEl) openComplaintsEl.textContent = (stats.open + stats.inProgress).toString();
      if (complaintsFooterEl) {
        if (stats.highPriority > 0) {
          complaintsFooterEl.innerHTML = `<span style="color:#EF4444;font-weight:600;">${stats.highPriority} urgent / high</span>`;
        } else {
          complaintsFooterEl.textContent = `${stats.resolved} resolved total`;
        }
      }
    } catch (e) {
      console.warn('Could not load complaint stats directly, falling back to getIssues', e);
      const issues = await api.getIssues();
      const openCount = issues.filter(i => i.status === 'open' || i.status === 'in-progress').length;
      const highCount = issues.filter(i => (i.priority || '').toLowerCase() === 'high').length;
      const openComplaintsEl = document.getElementById('open-complaints');
      const complaintsFooterEl = document.getElementById('complaints-footer');
      if (openComplaintsEl) openComplaintsEl.textContent = openCount.toString();
      if (complaintsFooterEl) complaintsFooterEl.textContent = highCount > 0 ? `${highCount} high priority` : 'Normal operational load';
    }
  } catch (error) {
    console.error('Failed to load dashboard stats:', error);
    if (document.getElementById('total-users')) document.getElementById('total-users').textContent = '?';
    if (document.getElementById('active-systems')) document.getElementById('active-systems').textContent = '?';
    if (document.getElementById('pending-actions')) document.getElementById('pending-actions').textContent = '?';
    if (document.getElementById('open-complaints')) document.getElementById('open-complaints').textContent = '?';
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
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutModal = document.getElementById('logoutModal');
  const cancelLogout = document.getElementById('cancelLogout');
  const confirmLogout = document.getElementById('confirmLogout');

  function openLogoutModal() {
    if (logoutModal) {
      logoutModal.classList.add('active');
      document.body.style.overflow = 'hidden';
    } else if (typeof dialog !== 'undefined' && dialog.confirm) {
      dialog.confirm('Are you sure you want to logout?', {
        title: 'Logout',
        confirmText: 'Logout',
        onConfirm: performLogout
      });
    } else {
      performLogout();
    }
  }

  function closeLogoutModal() {
    if (logoutModal) {
      logoutModal.classList.remove('active');
      document.body.style.overflow = '';
    }
  }

  function performLogout() {
    localStorage.clear();
    window.location.href = '../global/index.html';
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', openLogoutModal);
  }

  if (logoutModal) {
    if (cancelLogout) {
      cancelLogout.addEventListener('click', closeLogoutModal);
    }

    if (confirmLogout) {
      confirmLogout.addEventListener('click', performLogout);
    }

    logoutModal.addEventListener('click', function(e) {
      if (e.target === logoutModal) {
        closeLogoutModal();
      }
    });

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && logoutModal && logoutModal.classList.contains('active')) {
        closeLogoutModal();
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
      actionsCell.innerHTML = '<span style="color:var(--color-success-text);font-weight:500;font-size:13px;">Account activated</span>';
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

  const confirmed = await dialog.confirm(`Are you sure you want to reject ${userName}'s account? This will permanently delete their registration.`, {
    title: 'Reject Account',
    confirmText: 'Reject',
    cancelText: 'Cancel',
    destructive: true
  });
  if (!confirmed) return;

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

// --- Supervisor Approval Management ---
// Workflow: supervisor registers -> saved to DB (PENDING_VERIFICATION)
// -> admin reviews here -> admin approves -> supervisor becomes visible to farmers.
// Supervisors who registered but have not uploaded documents are also listed,
// so no supervisor can slip through without an explicit admin decision.

let currentSupervisorRecord = null;
let pendingSupervisorsCache = [];

async function loadSupervisorVerifications() {
  const section = document.getElementById('supervisorVerificationsSection');
  const tbody = document.getElementById('supervisorVerificationsTableBody');
  const badge = document.getElementById('supervisorVerificationsBadge');
  const emptyState = document.getElementById('supervisorVerificationsEmpty');

  if (!section || !tbody) return;

  try {
    const pending = await api.getPendingSupervisors();
    pendingSupervisorsCache = Array.isArray(pending) ? pending : [];

    section.style.display = 'block';
    badge.textContent = `${pendingSupervisorsCache.length} pending`;

    if (pendingSupervisorsCache.length === 0) {
      tbody.closest('.table-container').style.display = 'none';
      emptyState.style.display = 'block';
      return;
    }

    tbody.innerHTML = pendingSupervisorsCache.map(item => `
      <tr data-user-id="${item.userId}">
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
        <td><span class="timestamp">${formatDate(item.registeredAt)}</span></td>
        <td>
          <span class="badge badge-pending">PENDING</span>
          ${item.documentsSubmitted
            ? ''
            : '<div style="font-size:11px; color:#f59e0b; margin-top:4px;">No documents submitted</div>'}
        </td>
        <td>
          <button class="modal-btn confirm" style="padding: 6px 14px; font-size: 13px;" onclick="openReviewModal(${item.userId})">
            Review Application
          </button>
        </td>
      </tr>
    `).join('');

    tbody.closest('.table-container').style.display = 'block';
    emptyState.style.display = 'none';
  } catch (error) {
    console.error('Failed to load pending supervisors:', error);
    section.style.display = 'block';
    badge.textContent = '0 pending';
    tbody.closest('.table-container').style.display = 'none';
    if (emptyState) {
      emptyState.style.display = 'block';
      const desc = emptyState.querySelector('.approvals-empty-desc');
      if (desc) desc.textContent = 'Unable to load pending supervisors. Please try again later.';
    }
  }
}

window.openReviewModal = async function(userId) {
  try {
    if (!pendingSupervisorsCache.length) {
      pendingSupervisorsCache = await api.getPendingSupervisors();
    }
    const record = pendingSupervisorsCache.find(v => Number(v.userId) === Number(userId));

    if (!record) {
      showToast('Supervisor application not found', 'error');
      return;
    }

    currentSupervisorRecord = record;
    const reviewModal = document.getElementById('reviewModal');
    const applicantName = document.getElementById('reviewApplicantName');
    const reviewBody = document.getElementById('reviewDetailsBody');
    const rejectionContainer = document.getElementById('rejectionReasonContainer');
    const rejectionInput = document.getElementById('rejectionReasonInput');

    if (applicantName) {
      applicantName.textContent = `Applicant: ${record.user?.name || 'Supervisor'} (${record.user?.email || ''})`;
    }
    if (rejectionContainer) rejectionContainer.style.display = 'none';
    if (rejectionInput) rejectionInput.value = '';

    if (reviewBody) {
      const certs = (record.certifications && record.certifications.length > 0)
        ? record.certifications
        : (record.education?.certificationsList || []);

      reviewBody.innerHTML = `
        ${record.documentsSubmitted ? '' : `
          <div style="margin-bottom:16px; padding:12px 14px; border-radius:6px; background:#3f2d0a; border:1px solid #b45309;">
            <strong style="color:#fbbf24; font-size:13px;">⚠️ No verification documents submitted</strong>
            <p style="margin:6px 0 0 0; font-size:12.5px; color:#fcd34d; line-height:1.4;">
              This supervisor registered but has not uploaded qualifications yet. You can still approve or reject the account.
            </p>
          </div>
        `}

        <div style="margin-bottom: 16px;">
          <h4 style="margin: 0 0 8px 0; color: #10b981; font-size: 14px;">Account Details</h4>
          <p style="margin: 4px 0;"><strong>Name:</strong> ${record.user?.name || '—'}</p>
          <p style="margin: 4px 0;"><strong>Email:</strong> ${record.user?.email || '—'}</p>
          <p style="margin: 4px 0;"><strong>Phone:</strong> ${record.user?.phone || '—'}</p>
          <p style="margin: 4px 0;"><strong>Registered:</strong> ${formatDate(record.registeredAt)}</p>
        </div>

        <div style="margin-bottom: 16px;">
          <h4 style="margin: 0 0 8px 0; color: #10b981; font-size: 14px;">Educational Qualifications</h4>
          <p style="margin: 4px 0;"><strong>Highest Qualification:</strong> ${record.education?.highestQualification || '—'}</p>
          <p style="margin: 4px 0;"><strong>Institution:</strong> ${record.education?.institution || '—'}</p>
          <p style="margin: 4px 0;"><strong>Field of Study:</strong> ${record.education?.fieldOfStudy || '—'}</p>
          <p style="margin: 4px 0;"><strong>Graduation Year:</strong> ${record.education?.graduationYear || '—'}</p>
        </div>

        <div style="margin-bottom: 16px;">
          <h4 style="margin: 0 0 8px 0; color: #10b981; font-size: 14px;">Relevant Certifications & Accreditations</h4>
          ${certs.length > 0 ? `
            <div style="display: flex; flex-direction: column; gap: 8px;">
              ${certs.map((cert, cIdx) => `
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
          <p style="margin: 4px 0;"><strong>Previous Employers:</strong> ${record.experience?.previousEmployers || '—'}</p>
          <p style="margin: 4px 0;"><strong>Years of Experience:</strong> ${record.experience?.yearsOfExperience || '—'}</p>
          <p style="margin: 4px 0;"><strong>Skills / Specialization:</strong> ${record.experience?.skills || '—'}</p>
        </div>

        <div>
          <h4 style="margin: 0 0 8px 0; color: #10b981; font-size: 14px;">General Verification Documents (${record.documents?.length || 0})</h4>
          ${(record.documents && record.documents.length) ? `
            <div style="display: flex; flex-direction: column; gap: 8px;">
              ${record.documents.map(doc => `
                <div style="display: flex; justify-content: space-between; align-items: center; background: #0f172a; padding: 10px 14px; border-radius: 6px; border: 1px solid var(--color-border);">
                  <div>
                    <strong>${doc.name}</strong> <span style="font-size: 12px; color: var(--color-text-secondary);">(${doc.typeLabel || doc.type})</span>
                  </div>
                  ${doc.url ? `<a href="${doc.url}" target="_blank" style="color: #10b981; text-decoration: underline; font-weight: 500;">View File</a>` : '<span style="color:#94a3b8">No URL</span>'}
                </div>
              `).join('')}
            </div>
          ` : '<p style="margin: 4px 0; color: var(--color-text-secondary);">None submitted</p>'}
        </div>
      `;
    }

    if (reviewModal) reviewModal.classList.add('active');
  } catch (err) {
    console.error('Failed to open review modal:', err);
    showToast(err.message || 'Failed to open application', 'error');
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
      if (!currentSupervisorRecord) return;
      approveBtn.disabled = true;
      approveBtn.textContent = 'Approving...';
      try {
        await api.approveSupervisor(currentSupervisorRecord.userId);
        showToast('Supervisor approved. They are now visible to farmers.', 'success');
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
      if (!currentSupervisorRecord) return;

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
        await api.rejectSupervisor(currentSupervisorRecord.userId, rejectionReason);
        showToast('Supervisor application rejected.', 'success');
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

/* =========================================================================
   COMPLAINTS & GRIEVANCES MANAGEMENT DASHBOARD
   ========================================================================= */

let dashboardComplaints = [];
let complaintsStaffList = [];
let activeComplaintId = null;
let currentComplaintTab = 'all';

async function loadDashboardComplaints(isSilent = false) {
  const tbody = document.getElementById('complaintsTableBody');
  const emptyEl = document.getElementById('complaintsEmpty');
  if (!tbody) return;

  if (!isSilent) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align:center; padding:32px; color:var(--color-text-secondary);">
          Loading complaints and grievances...
        </td>
      </tr>
    `;
  }

  try {
    const [issuesRes, usersRes] = await Promise.all([
      api.getIssues(),
      api.getUsers ? api.getUsers() : Promise.resolve([])
    ]);

    dashboardComplaints = Array.isArray(issuesRes) ? issuesRes : (issuesRes?.data || []);
    
    // Extract available supervisors and admins for assignment
    const allUsers = Array.isArray(usersRes) ? usersRes : (usersRes?.data || []);
    complaintsStaffList = allUsers.filter(u => u.role === 'Supervisor' || u.role === 'Admin');

    // Populate assignment dropdown in modal
    populateComplaintAssigneeDropdown();

    // Update counts on tabs and badge
    updateComplaintCounts();

    // Render table
    renderDashboardComplaints();
  } catch (err) {
    console.error('Failed to load complaints:', err);
    if (!isSilent) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align:center; padding:32px; color:#ef4444;">
            Failed to load complaints. ${err.message || ''}
          </td>
        </tr>
      `;
    }
  }
}

function updateComplaintCounts() {
  const all = dashboardComplaints.length;
  const open = dashboardComplaints.filter(c => (c.status || '').toLowerCase() === 'open').length;
  const progress = dashboardComplaints.filter(c => {
    const s = (c.status || '').toLowerCase();
    return s === 'in-progress' || s === 'in_progress';
  }).length;
  const resolved = dashboardComplaints.filter(c => (c.status || '').toLowerCase() === 'resolved').length;
  const closed = dashboardComplaints.filter(c => (c.status || '').toLowerCase() === 'closed').length;

  const bAll = document.getElementById('cbadge-all');
  const bOpen = document.getElementById('cbadge-open');
  const bProg = document.getElementById('cbadge-progress');
  const bRes = document.getElementById('cbadge-resolved');
  const bClose = document.getElementById('cbadge-closed');
  const badgeMain = document.getElementById('complaintsBadge');

  if (bAll) bAll.textContent = all;
  if (bOpen) bOpen.textContent = open;
  if (bProg) bProg.textContent = progress;
  if (bRes) bRes.textContent = resolved;
  if (bClose) bClose.textContent = closed;
  if (badgeMain) badgeMain.textContent = `${open + progress} active`;
}

function setComplaintStatusTab(status) {
  currentComplaintTab = status;
  document.querySelectorAll('.complaint-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-status') === status);
  });
  renderDashboardComplaints();
}

function filterDashboardComplaints() {
  renderDashboardComplaints();
}

function getFilteredComplaints() {
  const search = (document.getElementById('complaintsSearchInput')?.value || '').toLowerCase().trim();
  const priority = document.getElementById('complaintFilterPriority')?.value || 'all';
  const category = document.getElementById('complaintFilterCategory')?.value || 'all';

  return dashboardComplaints.filter(item => {
    const status = (item.status || '').toLowerCase();
    const matchesTab = 
      currentComplaintTab === 'all' ||
      (currentComplaintTab === 'open' && status === 'open') ||
      (currentComplaintTab === 'in-progress' && (status === 'in-progress' || status === 'in_progress')) ||
      (currentComplaintTab === 'resolved' && status === 'resolved') ||
      (currentComplaintTab === 'closed' && status === 'closed');

    if (!matchesTab) return false;

    if (priority !== 'all' && (item.priority || '').toLowerCase() !== priority.toLowerCase()) {
      return false;
    }

    if (category !== 'all' && (item.category || '').toLowerCase() !== category.toLowerCase()) {
      return false;
    }

    if (search) {
      const idMatch = String(item.id).includes(search);
      const titleMatch = (item.title || '').toLowerCase().includes(search);
      const descMatch = (item.description || '').toLowerCase().includes(search);
      const locMatch = (item.location || '').toLowerCase().includes(search);
      const repMatch = (item.reporter?.name || item.reporterName || '').toLowerCase().includes(search);
      const assignMatch = (item.assignee?.name || item.assigneeName || '').toLowerCase().includes(search);
      if (!idMatch && !titleMatch && !descMatch && !locMatch && !repMatch && !assignMatch) {
        return false;
      }
    }

    return true;
  });
}

function renderDashboardComplaints() {
  const tbody = document.getElementById('complaintsTableBody');
  const emptyEl = document.getElementById('complaintsEmpty');
  if (!tbody) return;

  const items = getFilteredComplaints();

  if (items.length === 0) {
    tbody.innerHTML = '';
    if (emptyEl) emptyEl.style.display = 'block';
    return;
  }

  if (emptyEl) emptyEl.style.display = 'none';

  tbody.innerHTML = items.map(issue => {
    const rawStatus = (issue.status || 'open').toLowerCase();
    const statusClass = rawStatus === 'in_progress' ? 'in-progress' : rawStatus;
    const statusLabel = rawStatus === 'in_progress' || rawStatus === 'in-progress' 
      ? 'In Progress' 
      : rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1);

    const priority = (issue.priority || 'Medium').toLowerCase();
    const priorityClass = priority === 'high' ? 'high' : (priority === 'low' ? 'low' : 'medium');
    const priorityLabel = priority.charAt(0).toUpperCase() + priority.slice(1);

    const reporterName = issue.reporter?.name || issue.reporterName || `User #${issue.reporterId || '?'}`;
    const reporterRole = issue.reporter?.role || issue.reporterRole || 'Farmer';
    const reporterInitials = reporterName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

    const assigneeName = issue.assignee?.name || issue.assigneeName || null;
    const assigneeHtml = assigneeName 
      ? `<span style="display:inline-flex; align-items:center; gap:4px; font-weight:600; color:var(--color-primary);">
           <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
           ${escapeHtml(assigneeName)}
         </span>`
      : `<span style="color:var(--color-text-tertiary); font-style:italic;">Unassigned</span>`;

    const formattedDate = issue.createdAt ? new Date(issue.createdAt).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric'
    }) : 'Recent';

    return `
      <tr>
        <td style="font-weight:700; color:var(--color-primary);">#${issue.id}</td>
        <td>
          <div style="font-weight:600; color:var(--color-text-primary); margin-bottom:2px;">${escapeHtml(issue.title || 'Untitled Complaint')}</div>
          <div style="font-size:12px; color:var(--color-text-secondary); max-width:280px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${escapeHtml(issue.description || 'No description provided')}
          </div>
          <div style="margin-top:4px; display:flex; gap:6px; align-items:center;">
            <span class="badge-category-pill">${escapeHtml(issue.category || 'General')}</span>
            ${issue.location ? `<span style="font-size:11px; color:var(--color-text-tertiary);">📍 ${escapeHtml(issue.location)}</span>` : ''}
          </div>
        </td>
        <td>
          <div style="display:flex; align-items:center; gap:8px;">
            <div style="width:28px; height:28px; border-radius:50%; background:rgba(30, 41, 59, 0.8); border:1px solid var(--color-border); display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:700; color:var(--color-primary);">
              ${reporterInitials}
            </div>
            <div>
              <div style="font-weight:600; font-size:12px; color:var(--color-text-primary);">${escapeHtml(reporterName)}</div>
              <div style="font-size:10px; color:var(--color-text-secondary);">${escapeHtml(reporterRole)}</div>
            </div>
          </div>
        </td>
        <td>${assigneeHtml}</td>
        <td><span class="badge-priority ${priorityClass}">${priorityLabel}</span></td>
        <td><span class="badge-status ${statusClass}">${statusLabel}</span></td>
        <td style="font-size:12px; color:var(--color-text-secondary);">${formattedDate}</td>
        <td style="text-align: right;">
          <button class="btn-approve" style="padding:5px 12px; font-size:12px;" onclick="openComplaintModal(${issue.id})">
            Triage
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function populateComplaintAssigneeDropdown() {
  const select = document.getElementById('modalComplaintAssignee');
  if (!select) return;

  const currentVal = select.value;
  select.innerHTML = `<option value="">-- Unassigned --</option>` + complaintsStaffList.map(u => {
    const name = u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || `User #${u.id}`;
    return `<option value="${u.id}">${escapeHtml(name)} (${u.role})</option>`;
  }).join('');

  if (currentVal) select.value = currentVal;
}

function openComplaintModal(issueId) {
  const issue = dashboardComplaints.find(i => Number(i.id) === Number(issueId));
  if (!issue) return;

  activeComplaintId = issue.id;

  const titleEl = document.getElementById('modalComplaintTitle');
  const subtitleEl = document.getElementById('modalComplaintSubtitle');
  const bodyEl = document.getElementById('modalComplaintBody');
  const statusSelect = document.getElementById('modalComplaintStatus');
  const assigneeSelect = document.getElementById('modalComplaintAssignee');
  const notesTextarea = document.getElementById('modalComplaintNotes');
  const modal = document.getElementById('complaintDetailModal');

  if (titleEl) titleEl.textContent = `Ticket #${issue.id}: ${issue.title || 'Complaint'}`;
  if (subtitleEl) subtitleEl.textContent = `Filed on ${issue.createdAt ? new Date(issue.createdAt).toLocaleString() : 'N/A'}`;

  if (statusSelect) {
    const s = (issue.status || 'open').toLowerCase();
    statusSelect.value = s === 'in_progress' ? 'in-progress' : s;
  }

  if (assigneeSelect) {
    assigneeSelect.value = issue.assigneeId || issue.assignee?.id || '';
  }

  if (notesTextarea) {
    notesTextarea.value = issue.resolutionNotes || '';
  }

  if (bodyEl) {
    const repName = issue.reporter?.name || issue.reporterName || `User #${issue.reporterId || '?'}`;
    const repRole = issue.reporter?.role || issue.reporterRole || 'Farmer';
    const repEmail = issue.reporter?.email || 'N/A';
    const repPhone = issue.reporter?.phone || 'N/A';

    const historyItems = Array.isArray(issue.history) && issue.history.length > 0
      ? issue.history.map(h => `
          <div class="complaint-timeline-item">
            <div class="complaint-timeline-action">${escapeHtml(h.action || 'Updated')}</div>
            <div class="complaint-timeline-meta">by ${escapeHtml(h.user || 'System')} • ${h.date ? new Date(h.date).toLocaleString() : ''}</div>
            ${h.notes ? `<div class="complaint-timeline-note">Remarks: ${escapeHtml(h.notes)}</div>` : ''}
          </div>
        `).join('')
      : `<div style="font-size:12px; color:var(--color-text-secondary); font-style:italic;">No previous history records.</div>`;

    bodyEl.innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:12px; background:rgba(15,23,42,0.6); padding:12px; border-radius:6px;">
        <div>
          <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Reporter Information</div>
          <div style="font-weight:600; font-size:13px; color:#fff; margin-top:2px;">${escapeHtml(repName)} <span style="font-size:11px; color:var(--color-primary);">(${escapeHtml(repRole)})</span></div>
          <div style="font-size:11px; color:#cbd5e1; margin-top:2px;">✉️ ${escapeHtml(repEmail)} | 📞 ${escapeHtml(repPhone)}</div>
        </div>
        <div>
          <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700;">Ticket Metadata</div>
          <div style="font-size:12px; color:#fff; margin-top:2px;">Category: <strong>${escapeHtml(issue.category || 'General')}</strong> | Priority: <strong>${escapeHtml(issue.priority || 'Medium')}</strong></div>
          <div style="font-size:11px; color:#cbd5e1; margin-top:2px;">Location: 📍 ${escapeHtml(issue.location || 'Farm Main')}</div>
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; margin-bottom:4px;">Complaint Description</div>
        <div style="background:rgba(15,23,42,0.8); border:1px solid var(--color-border); padding:10px; border-radius:6px; font-size:13px; color:#f1f5f9; line-height:1.5;">
          ${escapeHtml(issue.description || 'No description provided.')}
        </div>
      </div>

      <div>
        <div style="font-size:11px; color:#94a3b8; text-transform:uppercase; font-weight:700; margin-bottom:6px;">Audit Trail & History</div>
        <div class="complaint-timeline">
          ${historyItems}
        </div>
      </div>
    `;
  }

  if (modal) modal.classList.add('active');
}

function closeComplaintModal() {
  const modal = document.getElementById('complaintDetailModal');
  if (modal) modal.classList.remove('active');
  activeComplaintId = null;
}

async function saveActiveComplaint() {
  if (!activeComplaintId) return;

  const saveBtn = document.getElementById('btnSaveComplaintModal');
  const status = document.getElementById('modalComplaintStatus')?.value;
  const assigneeId = document.getElementById('modalComplaintAssignee')?.value;
  const notes = document.getElementById('modalComplaintNotes')?.value?.trim();
  const adminName = localStorage.getItem('userName') || 'Admin Admin';

  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
  }

  try {
    const promises = [];

    // Update status and resolution notes
    promises.push(api.updateIssueStatus(activeComplaintId, status, notes, adminName));

    // Update supervisor assignment if selected
    if (assigneeId) {
      promises.push(api.assignIssue(activeComplaintId, parseInt(assigneeId, 10), adminName));
    }

    await Promise.all(promises);

    showToast(`Ticket #${activeComplaintId} updated successfully.`, 'success');
    closeComplaintModal();
    await loadDashboardComplaints(true);
    await loadDashboardStats();
  } catch (err) {
    console.error('Failed to update complaint:', err);
    showToast(err.message || 'Failed to update complaint', 'error');
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save & Update';
    }
  }
}

async function deleteActiveComplaint() {
  if (!activeComplaintId) return;

  const confirmed = await dialog.confirm(`Are you sure you want to permanently delete Ticket #${activeComplaintId}?`, {
    title: 'Delete Ticket',
    confirmText: 'Delete',
    cancelText: 'Cancel',
    destructive: true
  });
  if (!confirmed) return;

  const deleteBtn = document.getElementById('btnDeleteComplaintModal');
  if (deleteBtn) {
    deleteBtn.disabled = true;
    deleteBtn.textContent = 'Deleting...';
  }

  try {
    await api.deleteIssue(activeComplaintId);
    showToast(`Ticket #${activeComplaintId} deleted.`, 'success');
    closeComplaintModal();
    await loadDashboardComplaints(true);
    await loadDashboardStats();
  } catch (err) {
    console.error('Failed to delete complaint:', err);
    showToast(err.message || 'Failed to delete complaint', 'error');
  } finally {
    if (deleteBtn) {
      deleteBtn.disabled = false;
      deleteBtn.textContent = 'Delete';
    }
  }
}

function exportComplaintsCSV() {
  const items = getFilteredComplaints();
  if (items.length === 0) {
    showToast('No complaints to export.', 'warning');
    return;
  }

  const headers = ['Ticket ID', 'Title', 'Description', 'Category', 'Priority', 'Status', 'Location', 'Reporter Name', 'Reporter Role', 'Assigned To', 'Resolution Notes', 'Created At'];
  const rows = items.map(c => [
    c.id,
    `"${(c.title || '').replace(/"/g, '""')}"`,
    `"${(c.description || '').replace(/"/g, '""')}"`,
    c.category || '',
    c.priority || '',
    c.status || '',
    `"${(c.location || '').replace(/"/g, '""')}"`,
    `"${(c.reporter?.name || c.reporterName || '').replace(/"/g, '""')}"`,
    c.reporter?.role || c.reporterRole || '',
    `"${(c.assignee?.name || c.assigneeName || 'Unassigned').replace(/"/g, '""')}"`,
    `"${(c.resolutionNotes || '').replace(/"/g, '""')}"`,
    c.createdAt || ''
  ]);

  const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `farmops-complaints-${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  showToast(`Exported ${items.length} complaints to CSV.`, 'success');
}