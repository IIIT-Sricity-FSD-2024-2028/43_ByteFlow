let allIssues = [];
let currentFilter = 'all';
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
  const issuesList = document.getElementById('issuesList');
  const filterTabs = document.querySelectorAll('.filter-tab');

  await loadIssues();

  filterTabs.forEach(tab => {
    tab.addEventListener('click', function() {
      filterTabs.forEach(t => t.classList.remove('active'));
      this.classList.add('active');
      currentFilter = this.dataset.filter;
      renderIssues(currentFilter);
    });
  });

  api.on('issues:change', ({ action, data }) => {
    console.log('Issue change received:', action, data);
    loadIssues();
  });
  api.registerSocket('Worker');

  setInterval(() => loadIssues(), 30000);
});

async function loadIssues() {
  if (isLoading) return;
  isLoading = true;
  
  try {
    const issues = await api.getIssues();
    allIssues = issues || [];
    updateStats();
    renderIssues(currentFilter);
  } catch (error) {
    console.error('Failed to load issues:', error);
    showToast('Failed to load issues', 'error');
  } finally {
    isLoading = false;
  }
}

function renderIssues(filter = 'all') {
  const issuesList = document.getElementById('issuesList');
  if (!issuesList) return;
  
  const filteredIssues = filter === 'all' 
    ? allIssues 
    : allIssues.filter(issue => issue.status === filter);

  if (filteredIssues.length === 0) {
    issuesList.innerHTML = `
      <div class="no-issues">
        <p>No issues found with the selected filter.</p>
      </div>
    `;
    return;
  }

  issuesList.innerHTML = filteredIssues.map(issue => `
    <div class="issue-card" data-id="${issue.id}">
      <div class="issue-image">
        ${getImageSVG(issue.category)}
      </div>
      <div class="issue-content">
        <div class="issue-header">
          <span class="status-badge ${getStatusBadgeClass(issue.status)}">
            ${formatStatus(issue.status)}
          </span>
          <span class="priority-badge ${issue.priority?.toLowerCase()}">
            ${issue.priority} Priority
          </span>
          <span class="issue-date">${formatDate(issue.createdAt)}</span>
        </div>
        <h3 class="issue-title">${issue.title}</h3>
        <p class="issue-description">${issue.description || ''}</p>
      </div>
    </div>
  `).join('');

  document.querySelectorAll('.issue-card').forEach(card => {
    card.addEventListener('click', function() {
      const issueId = parseInt(this.dataset.id);
      showToast(`Opening details for issue #${issueId}...`);
    });
  });
}

function formatStatus(status) {
  const map = { 'open': 'Open', 'in_progress': 'In Progress', 'resolved': 'Resolved', 'closed': 'Closed' };
  return map[status] || status;
}

function getStatusBadgeClass(status) {
  return status === 'in_progress' || status === 'in-progress' ? 'in-progress' : 'resolved';
}

function getPriorityBadgeClass(priority) {
  return priority?.toLowerCase() || 'medium';
}

function getImageSVG(category) {
  const svgs = {
    equipment: `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>`,
    infrastructure: `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 21h18M3 7v14M21 7v14M3 3h18M3 14h18M8 21v-4h8v4"/></svg>`,
    water: `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`,
    resources: `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>`,
    pest: `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
  };
  return svgs[category?.toLowerCase()] || svgs.equipment;
}

function formatDate(date) {
  if (!date) return 'N/A';
  const d = new Date(date);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function updateStats() {
  const total = allIssues.length;
  const inProgress = allIssues.filter(i => i.status === 'in_progress' || i.status === 'in-progress').length;
  const resolved = allIssues.filter(i => i.status === 'resolved' || i.status === 'closed').length;

  const totalEl = document.getElementById('totalIssues');
  const inProgressEl = document.getElementById('inProgressIssues');
  const resolvedEl = document.getElementById('resolvedIssues');

  if (totalEl) totalEl.textContent = total;
  if (inProgressEl) inProgressEl.textContent = inProgress;
  if (resolvedEl) resolvedEl.textContent = resolved;
}

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toastMessage');
  
  if (toastMessage) toastMessage.textContent = message;
  if (toast) {
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }
}