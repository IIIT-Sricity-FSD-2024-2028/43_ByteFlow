// Warnings/Alert Details Page - Dynamic Loading from API

let currentIssue = null;

async function loadIssueDetails() {
    const params = new URLSearchParams(window.location.search);
    const issueId = params.get('id');

    if (!issueId) {
        console.warn('No issue ID specified');
        return;
    }

    try {
        currentIssue = await api.getIssue(parseInt(issueId));
        if (!currentIssue) {
            console.warn('Issue not found');
            return;
        }

        updateIssueDisplay(currentIssue);
        setupEventListeners(currentIssue);

        // WebSocket for real-time updates
        api.on('issues:change', ({ action, data }) => {
            if (data.id === currentIssue.id || (data && data.id === currentIssue.id)) {
                loadIssueDetails();
            }
        });
        api.registerSocket('Farmer');

    } catch (error) {
        console.error('Failed to load issue:', error);
    }
}

function updateIssueDisplay(issue) {
    const priorityMap = {
        'High': { text: 'HIGH PRIORITY', class: 'high' },
        'Medium': { text: 'MEDIUM PRIORITY', class: 'medium' },
        'Low': { text: 'LOW PRIORITY', class: 'low' }
    };

    const priority = priorityMap[issue.priority] || priorityMap['Medium'];

    const priorityEl = document.getElementById('detailPriority');
    if (priorityEl) {
        priorityEl.textContent = priority.text;
        priorityEl.className = 'priority-label ' + priority.class;
    }

    const categoryEl = document.getElementById('detailCategory');
    if (categoryEl) categoryEl.textContent = formatCategory(issue.category);

    const titleEl = document.getElementById('detailTitle');
    if (titleEl) titleEl.textContent = issue.title || 'Untitled Issue';

    const descEl = document.getElementById('detailDescription');
    if (descEl) descEl.textContent = issue.description || '';

    const locationEl = document.getElementById('detailLocation');
    if (locationEl) locationEl.textContent = issue.location || 'Not specified';

    const durationEl = document.getElementById('detailDuration');
    if (durationEl) durationEl.textContent = issue.createdAt
        ? `Created: ${new Date(issue.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
        : 'Not set';

    const severityEl = document.getElementById('detailSeverity');
    if (severityEl) severityEl.textContent = `Status: ${formatStatus(issue.status)}`;

    const issuedEl = document.getElementById('detailIssued');
    if (issuedEl) issuedEl.textContent = issue.createdAt
        ? new Date(issue.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : 'Unknown';

    document.title = (issue.title || 'Issue') + ' - FarmOps';
}

function setupEventListeners(issue) {
    const backBtn = document.getElementById('backBtn');
    const takeActionBtn = document.getElementById('takeActionBtn');
    const backToListBtn = document.getElementById('backToListBtn');

    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../index.html';
        });
    }

    if (takeActionBtn) {
        takeActionBtn.addEventListener('click', function() {
            window.location.href = '../take-action/index.html?id=' + issue.id;
        });
    }

    if (backToListBtn) {
        backToListBtn.addEventListener('click', function() {
            window.location.href = '../index.html';
        });
    }
}

function formatCategory(category) {
    if (!category) return 'General';
    const categoryMap = {
        'equipment': 'Equipment',
        'infrastructure': 'Infrastructure',
        'water': 'Water',
        'resources': 'Resources',
        'crop': 'Crop',
        'other': 'Other'
    };
    return categoryMap[category] || capitalizeFirst(category);
}

function formatStatus(status) {
    if (!status) return 'Open';
    const statusMap = {
        'open': 'Open',
        'in-progress': 'In Progress',
        'resolved': 'Resolved',
        'closed': 'Closed'
    };
    return statusMap[status] || capitalizeFirst(status);
}

function capitalizeFirst(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

document.addEventListener('DOMContentLoaded', async function() {
    await loadIssueDetails();

    // Refresh every 30 seconds
    setInterval(loadIssueDetails, 30000);
});