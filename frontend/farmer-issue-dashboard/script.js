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

        const filtered = currentFilter === 'all' 
            ? issues 
            : issues.filter(i => i.status === currentFilter);

        if (filtered.length === 0) {
            issuesList.innerHTML = '<div class="no-issues">No issues found</div>';
            return;
        }

        issuesList.innerHTML = filtered.map(issue => `
            <div class="issue-card" data-issue-id="${issue.id}">
                <div class="issue-header">
                    <h3>${issue.title}</h3>
                    <span class="status-badge ${issue.status}">${formatStatus(issue.status)}</span>
                </div>
                <div class="issue-meta">
                    <span class="meta-item">${issue.category}</span>
                    <span class="meta-item">${issue.priority}</span>
                    <span class="meta-item">${formatDate(issue.createdAt)}</span>
                </div>
                <div class="issue-description">${issue.description || ''}</div>
                <div class="issue-actions">
                    <button class="action-btn outline" onclick="viewIssueDetails(${issue.id})">View Details</button>
                    <button class="action-btn filled" onclick="updateIssueStatus(${issue.id})">Update Status</button>
                </div>
            </div>
        `).join('');
    }

    function formatStatus(status) {
        const map = { 'open': 'Open', 'in-progress': 'In Progress', 'resolved': 'Resolved', 'closed': 'Closed' };
        return map[status] || status;
    }

    function formatDate(date) {
        if (!date) return 'N/A';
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
        if (issue) {
            alert(`Issue Details:\n\nTitle: ${issue.title}\nCategory: ${issue.category}\nPriority: ${issue.priority}\nStatus: ${issue.status}\nDescription: ${issue.description}`);
        }
    };

    window.updateIssueStatus = async function(id) {
        const newStatus = prompt('Enter new status (open, in-progress, resolved, closed):');
        if (!newStatus) return;
        
        try {
            await api.updateIssueStatus(id, newStatus);
            showToast('Issue status updated!');
            await loadIssues();
        } catch (error) {
            console.error('Failed to update issue:', error);
            showToast('Failed to update issue', 'error');
        }
    };

    function showToast(message, type = 'success') {
        const toast = document.querySelector('.toast');
        if (toast) {
            toast.textContent = message;
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 3000);
        }
    }

    api.on('issues:change', () => loadIssues());
    api.registerSocket('Farmer');

    setInterval(loadIssues, 30000);
});