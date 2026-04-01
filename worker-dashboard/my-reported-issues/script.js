document.addEventListener('DOMContentLoaded', function() {
  const issuesList = document.getElementById('issuesList');
  const filterTabs = document.querySelectorAll('.filter-tab');

  const issues = [
    {
      id: 1,
      title: 'Tractor Engine Problem',
      description: 'The engine is making a loud knocking sound and losing power during uphill hauls. This has been happening for the past 2 days and is affecting productivity.',
      status: 'in-progress',
      priority: 'high',
      date: 'Oct 24, 2023',
      image: 'tractor'
    },
    {
      id: 2,
      title: 'Low Water Pressure',
      description: 'The irrigation line in Plot B is showing significantly lower pressure than normal. This is affecting crop irrigation efficiency.',
      status: 'in-progress',
      priority: 'medium',
      date: 'Oct 22, 2023',
      image: 'water'
    },
    {
      id: 3,
      title: 'Fence Repair Needed',
      description: 'The western boundary fence has a damaged section that needs repair. Animals have been getting through occasionally.',
      status: 'resolved',
      priority: 'low',
      date: 'Oct 15, 2023',
      image: 'fence'
    }
  ];

  let currentFilter = 'all';

  function getStatusBadgeClass(status) {
    return status === 'in-progress' ? 'in-progress' : 'resolved';
  }

  function getPriorityBadgeClass(priority) {
    return priority;
  }

  function renderIssues(filter = 'all') {
    const filteredIssues = filter === 'all' 
      ? issues 
      : issues.filter(issue => issue.status === filter);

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
          ${getImageSVG(issue.image)}
        </div>
        <div class="issue-content">
          <div class="issue-header">
            <span class="status-badge ${getStatusBadgeClass(issue.status)}">
              ${issue.status === 'in-progress' ? 'In Progress' : 'Resolved'}
            </span>
            <span class="priority-badge ${getPriorityBadgeClass(issue.priority)}">
              ${issue.priority} Priority
            </span>
            <span class="issue-date">${issue.date}</span>
          </div>
          <h3 class="issue-title">${issue.title}</h3>
          <p class="issue-description">${issue.description}</p>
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

  function getImageSVG(type) {
    const svgs = {
      tractor: `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
        <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
        <line x1="12" y1="22.08" x2="12" y2="12"/>
      </svg>`,
      water: `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
      </svg>`,
      fence: `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 21h18M3 7v14M21 7v14M3 3h18M3 14h18M8 21v-4h8v4"/>
      </svg>`
    };
    return svgs[type] || svgs.tractor;
  }

  function updateStats() {
    const total = issues.length;
    const inProgress = issues.filter(i => i.status === 'in-progress').length;
    const resolved = issues.filter(i => i.status === 'resolved').length;

    document.getElementById('totalIssues').textContent = total;
    document.getElementById('inProgressIssues').textContent = inProgress;
    document.getElementById('resolvedIssues').textContent = resolved;
  }

  function showToast(message) {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    
    toastMessage.textContent = message;
    toast.classList.add('show');
    
    setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  filterTabs.forEach(tab => {
    tab.addEventListener('click', function() {
      filterTabs.forEach(t => t.classList.remove('active'));
      this.classList.add('active');
      currentFilter = this.dataset.filter;
      renderIssues(currentFilter);
    });
  });

  updateStats();
  renderIssues();
});
