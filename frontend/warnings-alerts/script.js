/**
 * Warnings & Alerts - Uses Issues API
 */

let issues = [];
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const archiveBtn = document.getElementById('archiveBtn');
    
    const userRole = localStorage.getItem('userRole') || 'Farmer';
    api.registerSocket(userRole);
    
    api.on('issues:change', async (data) => {
        await loadIssues();
    });
    
    await loadIssues();
    attachEventHandlers();

    async function loadIssues() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            issues = await api.getIssues() || [];
            issues = issues.filter(i => 
                i.priority === 'high' || i.priority === 'medium' || i.priority === 'low'
            ).sort((a, b) => {
                const priorityOrder = { high: 0, medium: 1, low: 2 };
                return priorityOrder[a.priority] - priorityOrder[b.priority];
            });
            
            renderIssues();
            updateSummaryCounts();
        } catch (error) {
            console.error('Failed to load issues:', error);
        } finally {
            isLoading = false;
        }
    }

    function renderIssues() {
        const container = document.getElementById('warningList');
        if (!container) return;

        container.innerHTML = issues.map((issue, index) => `
            <div class="warning-card" data-id="${issue.id}">
                <div class="warning-header">
                    <span class="priority-label ${issue.priority}">${issue.priority.toUpperCase()}</span>
                    <span class="warning-type">${issue.type || 'Alert'}</span>
                </div>
                <div class="warning-body">
                    <h3 class="warning-title">${issue.title}</h3>
                    <p class="warning-description">${issue.description || ''}</p>
                </div>
                <div class="warning-footer">
                    <button class="btn btn-view-details" onclick="viewIssueDetails(${issue.id})">
                        View Details
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M5 12h14M12 5l7 7-7 7"/>
                        </svg>
                    </button>
                    <button class="btn btn-dismiss" onclick="dismissIssue(${issue.id}, this)">
                        Dismiss
                    </button>
                </div>
            </div>
        `).join('');
    }

    function updateSummaryCounts() {
        const highCount = issues.filter(i => i.priority === 'high').length;
        const mediumCount = issues.filter(i => i.priority === 'medium').length;
        const lowCount = issues.filter(i => i.priority === 'low').length;

        const summaryCards = document.querySelectorAll('.summary-card');
        if (summaryCards[0]) summaryCards[0].querySelector('.summary-count').textContent = highCount;
        if (summaryCards[1]) summaryCards[1].querySelector('.summary-count').textContent = mediumCount;
        if (summaryCards[2]) summaryCards[2].querySelector('.summary-count').textContent = lowCount;
    }

    window.viewIssueDetails = function(id) {
        window.location.href = `./view-details/index.html?id=${id}`;
    };

    window.dismissIssue = async function(id, btn) {
        try {
            await api.updateIssue(id, { status: 'resolved' });
            const card = btn.closest('.warning-card');
            if (card) card.remove();
            updateSummaryCounts();
            showNotification('Alert dismissed.', 'success');
        } catch (error) {
            showNotification('Failed to dismiss alert.', 'error');
        }
    };

    function attachEventHandlers() {
        if (archiveBtn) {
            archiveBtn.addEventListener('click', async function() {
                try {
                    for (const issue of issues) {
                        if (issue.status === 'resolved') {
                            await api.updateIssue(issue.id, { status: 'archived' });
                        }
                    }
                    showNotification('Archived resolved alerts.', 'success');
                    await loadIssues();
                } catch (error) {
                    showNotification('Failed to archive.', 'error');
                }
            });
        }
    }

    function showNotification(message, type) {
        const existing = document.querySelector('.notification-toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = `notification-toast notification-${type}`;
        toast.textContent = message;
        Object.assign(toast.style, {
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            padding: '12px 20px',
            borderRadius: '10px',
            background: type === 'success' ? '#10B981' : type === 'info' ? '#3B82F6' : '#EF4444',
            color: 'white',
            zIndex: '9999'
        });
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    setInterval(loadIssues, 30000);
});