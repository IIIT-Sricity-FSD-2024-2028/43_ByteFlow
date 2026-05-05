/**
 * Farmer Issue Dashboard - Dynamic Issue List
 * Loads issues from backend API
 */

let allIssues = [];
let currentFilter = 'all';
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const backButton = document.querySelector('.back-button');
    const statCards = document.querySelectorAll('.stat-card');

    await loadIssues();
    attachEventHandlers();

    async function loadIssues() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            allIssues = await api.getIssues() || [];
            renderIssues(allIssues);
            updateStats();
        } catch (error) {
            console.error('Failed to load issues:', error);
        } finally {
            isLoading = false;
        }
    }

    function renderIssues(issues) {
        const issuesList = document.querySelector('.issues-list, .issues-grid');
        if (!issuesList) return;

        let filtered = currentFilter === 'all' 
            ? issues 
            : issues.filter(i => i.status === currentFilter);

        // Date range filter
        const dateFrom = document.getElementById('dateFrom')?.value;
        const dateTo = document.getElementById('dateTo')?.value;
        
        if (dateFrom) {
            filtered = filtered.filter(i => i.createdAt && i.createdAt >= dateFrom);
        }
        if (dateTo) {
            filtered = filtered.filter(i => i.createdAt && i.createdAt <= dateTo);
        }

        if (filtered.length === 0) {
            issuesList.innerHTML = '<div class="no-issues">No issues found</div>';
            return;
        }

        issuesList.innerHTML = filtered.map(issue => `
            <div class="issue-card ${issue.status}" data-issue-id="${issue.id}">
                <div class="issue-header">
                    <h3>${issue.title}</h3>
                    <span class="status-badge ${issue.status}">${formatStatus(issue.status)}</span>
                </div>
                <div class="issue-meta">
                    <span class="meta-item">${issue.category}</span>
                    <span class="meta-item priority-badge ${issue.priority}">${issue.priority}</span>
                    <span class="meta-item">${formatDate(issue.createdAt)}</span>
                </div>
                <div class="issue-description">${issue.description || ''}</div>
                ${issue.image ? `<div class="issue-image"><img src="${issue.image}" alt="Issue image"></div>` : ''}
                <div class="issue-actions">
                    <button class="action-btn outline" onclick="viewIssueDetails(${issue.id})">View Details</button>
                    ${issue.status === 'in-progress' ? 
                        `<button class="action-btn filled" onclick="markAsResolved(${issue.id})">Mark as Resolved</button>` : 
                        ''
                    }
                </div>
            </div>
        `).join('');
    }

    function formatStatus(status) {
        const map = { 'open': 'Open', 'in-progress': 'In Progress', 'resolved': 'Resolved', 'closed': 'Closed' };
        return map[status] || status;
    }

    function formatDate(date) {
        if (!date) return 'Today';
        return new Date(date).toLocaleDateString();
    }

    function updateStats() {
        const open = allIssues.filter(i => i.status === 'open').length;
        const inProgress = allIssues.filter(i => i.status === 'in-progress').length;
        const resolved = allIssues.filter(i => i.status === 'resolved').length;

        const openEl = document.getElementById('openIssues');
        const progressEl = document.getElementById('inProgressIssues');
        const resolvedEl = document.getElementById('resolvedIssues');

        if (openEl) openEl.textContent = open;
        if (progressEl) progressEl.textContent = inProgress;
        if (resolvedEl) resolvedEl.textContent = resolved;
    }

    function attachEventHandlers() {
        if (backButton) {
            backButton.addEventListener('click', function() {
                window.location.href = '../farmer-dashboard/index.html';
            });
        }

        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.addEventListener('click', function() {
                document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
                this.classList.add('active');
                currentFilter = this.dataset.filter || 'all';
                renderIssues(allIssues);
            });
        });
    }

    window.viewIssueDetails = function(id) {
        const issue = allIssues.find(i => i.id === id);
        if (!issue) return;

        // Populate modal fields
        document.getElementById('modalIssueTitle').textContent = issue.title || 'Untitled Issue';
        document.getElementById('modalStatus').textContent = formatStatus(issue.status);
        document.getElementById('modalStatus').className = `status-badge ${issue.status}`;
        document.getElementById('modalCategory').textContent = issue.category || 'General';
        document.getElementById('modalCategory').className = `category-badge ${issue.category || 'general'}`;
        document.getElementById('modalPriority').textContent = issue.priority || 'medium';
        document.getElementById('modalPriority').className = `priority-badge ${issue.priority || 'medium'}`;
        
        document.getElementById('modalReporter').textContent = issue.reportedBy || issue.reporterName || 'Unknown';
        document.getElementById('modalDate').textContent = formatDate(issue.createdAt || issue.date);
        document.getElementById('modalLocation').textContent = issue.location || 'Not specified';
        document.getElementById('modalAssigned').textContent = issue.assignedTo || 'Unassigned';
        
        document.getElementById('modalDescription').textContent = issue.description || 'No description provided.';
        
        // Render timeline
        const timelineMini = document.getElementById('timelineMini');
        if (timelineMini) {
            const timeline = issue.timeline || [
                { action: 'Issue reported', date: issue.createdAt || new Date(), user: issue.reportedBy || 'Farmer' },
                ...(issue.status !== 'open' ? [{ action: `Status changed to ${issue.status}`, date: issue.updatedAt || new Date(), user: 'System' }] : [])
            ];
            timelineMini.innerHTML = timeline.map(item => `
                <div class="timeline-item-mini">
                    <div class="timeline-dot"></div>
                    <div class="timeline-content">
                        <span class="timeline-action">${item.action}</span>
                        <span class="timeline-date">${formatDate(item.date)}</span>
                    </div>
                </div>
            `).join('');
        }
        
        // Update button text based on status
        const updateBtn = document.getElementById('modalUpdateBtn');
        if (updateBtn) {
            if (issue.status === 'resolved' || issue.status === 'closed') {
                updateBtn.style.display = 'none';
            } else {
                updateBtn.style.display = 'inline-block';
                updateBtn.onclick = () => {
                    closeIssueModal();
                    openUpdateModal(id);
                };
            }
        }
        
        // Show modal
        document.getElementById('issueModal').classList.add('active');
        document.body.style.overflow = 'hidden';
    };

    window.closeIssueModal = function() {
        document.getElementById('issueModal').classList.remove('active');
        document.body.style.overflow = '';
    };

    window.openUpdateModal = function(id) {
        document.getElementById('updateStatusModal').classList.add('active');
        document.getElementById('updateStatusModal').dataset.issueId = id;
    };

    window.closeUpdateModal = function() {
        document.getElementById('updateStatusModal').classList.remove('active');
    };

    window.updateIssueStatus = async function() {
        const modal = document.getElementById('updateStatusModal');
        const id = modal.dataset.issueId;
        const newStatus = document.getElementById('newStatus').value;
        const note = document.getElementById('statusNote').value;
        
        try {
            await api.updateIssueStatus(id, { status: newStatus, note: note });
            showToast('Issue status updated successfully!');
            closeUpdateModal();
            await loadIssues();
        } catch (error) {
            console.error('Failed to update issue:', error);
            showToast('Failed to update issue', 'error');
        }
    };

    window.markAsResolved = async function(id) {
        try {
            const btn = event.target;
            btn.disabled = true;
            btn.textContent = 'Updating...';
            
            await api.updateIssueStatus(id, 'resolved');
            showToast('Issue marked as resolved!');
            await loadIssues();
        } catch (error) {
            console.error('Failed to resolve issue:', error);
            showToast('Failed to resolve issue', 'error');
        }
    };

    function showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        if (toast) {
            toast.textContent = message;
            toast.className = `toast show ${type}`;
            setTimeout(() => toast.classList.remove('show'), 3000);
        }
    }

    api.on('issues:change', () => loadIssues());
    const userId = parseInt(localStorage.getItem('userId'));
    if (userId) {
        api.registerSocket('Farmer', userId);
    }
    
    setInterval(loadIssues, 30000);
});

// Global functions called from HTML
window.filterByStatus = function(status) {
    currentFilter = status;
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === status);
    });
    renderIssues(allIssues);
};

window.filterIssues = function() {
    const searchTerm = document.getElementById('searchInput')?.value.toLowerCase();
    if (!searchTerm) {
        renderIssues(allIssues);
        return;
    }
    const filtered = allIssues.filter(issue => 
        (issue.title && issue.title.toLowerCase().includes(searchTerm)) ||
        (issue.description && issue.description.toLowerCase().includes(searchTerm)) ||
        (issue.category && issue.category.toLowerCase().includes(searchTerm))
    );
    renderIssues(filtered);
};

window.exportIssues = function() {
    const issuesToExport = currentFilter === 'all' ? allIssues : allIssues.filter(i => i.status === currentFilter);
    
    if (issuesToExport.length === 0) {
        showToast('No issues to export', 'error');
        return;
    }

    // Build CSV
    let csv = 'Title,Category,Priority,Status,Reporter,Date,Description\n';
    issuesToExport.forEach(issue => {
        csv += `"${(issue.title || '').replace(/"/g, '""')}","${issue.category || ''}","${issue.priority || ''}","${issue.status || ''}","${issue.reportedBy || ''}","${formatDate(issue.createdAt)}","${(issue.description || '').replace(/"/g, '""')}"\n`;
    });

    // Download
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `issues_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    
    showToast(`Exported ${issuesToExport.length} issues successfully!`);
};
