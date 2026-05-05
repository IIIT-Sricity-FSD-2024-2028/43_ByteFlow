/**
 * Reported Issues - Worker Portal
 * Loads and displays worker's reported issues
 */

let workerIssues = [];

document.addEventListener('DOMContentLoaded', async function() {
    const workerId = parseInt(localStorage.getItem('userId'));
    
    if (!workerId) {
        console.error('User not logged in');
        return;
    }
    
    await loadIssues();
    
    async function loadIssues() {
        try {
            const allIssues = await api.getIssues() || [];
            workerIssues = allIssues.filter(issue => issue.reportedBy === workerId);
            renderIssues();
        } catch (error) {
            console.error('Failed to load issues:', error);
            const issuesList = document.querySelector('.issues-list');
            if (issuesList) {
                issuesList.innerHTML = '<div class="error">Failed to load issues. Please try again.</div>';
            }
        }
    }
    
    function renderIssues() {
        const issuesList = document.querySelector('.issues-list');
        if (!issuesList) return;
        
        if (workerIssues.length === 0) {
            issuesList.innerHTML = '<div class="no-issues">No issues reported yet.</div>';
            return;
        }
        
        issuesList.innerHTML = workerIssues.map(issue => `
            <div class="issue-card ${issue.status}">
                <div class="issue-header">
                    <h3>${issue.title || 'Untitled Issue'}</h3>
                    <span class="badge badge-${issue.status === 'in-progress' ? 'warning' : issue.status === 'resolved' ? 'success' : 'info'}">
                        ${issue.status === 'in-progress' ? 'In Progress' : issue.status === 'resolved' ? 'Resolved' : 'Open'}
                    </span>
                </div>
                <p>Reported on ${new Date(issue.createdAt || Date.now()).toLocaleDateString()}</p>
                <p>${issue.description || 'No description'}</p>
            </div>
        `).join('');
    }
    
    // Listen for issue changes
    api.on('issues:change', () => loadIssues());
    api.registerSocket('Worker', workerId);
});
