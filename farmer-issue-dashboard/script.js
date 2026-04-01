document.addEventListener('DOMContentLoaded', function() {
    const backButton = document.querySelector('.back-button');
    const viewDetailsButtons = document.querySelectorAll('.action-btn.outline');
    const updateStatusButtons = document.querySelectorAll('.action-btn.filled');
    const statCards = document.querySelectorAll('.stat-card');

    if (backButton) {
        backButton.addEventListener('click', function() {
            window.location.href = '../farmer-dashboard/index.html';
        });
    }

    const issueData = {
        'tractor-engine': {
            title: 'Tractor Engine Problem',
            reporter: 'Vikram Reddy',
            date: '2026-03-03',
            category: 'equipment',
            status: 'open',
            description: 'Tractor engine making unusual knocking noise during operation. Power output reduced significantly. Requires immediate inspection by mechanic.',
            priority: 'High',
            history: [
                { date: '2026-03-03', action: 'Issue reported by Vikram Reddy', user: 'Vikram Reddy' }
            ]
        },
        'irrigation-pipe-leak': {
            title: 'Irrigation Pipe Leak',
            reporter: 'Priya Singh',
            date: '2026-03-02',
            category: 'infrastructure',
            status: 'in-progress',
            description: 'Major leak detected in main irrigation pipe near the north field junction. Water loss estimated at 30%. Repair work initiated.',
            priority: 'Medium',
            history: [
                { date: '2026-03-02', action: 'Issue reported by Priya Singh', user: 'Priya Singh' },
                { date: '2026-03-03', action: 'Status changed to In Progress', user: 'Rajat' }
            ]
        },
        'low-water-pressure': {
            title: 'Low Water Pressure',
            reporter: 'Rajesh Kumar',
            date: '2026-03-01',
            category: 'water',
            status: 'resolved',
            description: 'Water pressure in the drip irrigation system dropped below optimal levels. Issue was caused by a partially closed valve.',
            priority: 'Low',
            history: [
                { date: '2026-03-01', action: 'Issue reported by Rajesh Kumar', user: 'Rajesh Kumar' },
                { date: '2026-03-02', action: 'Valve adjusted, pressure restored', user: 'Rajat' },
                { date: '2026-03-03', action: 'Issue marked as Resolved', user: 'Rajat' }
            ]
        },
        'fertilizer-quality': {
            title: 'Fertilizer Quality Concern',
            reporter: 'Amit Patel',
            date: '2026-02-28',
            category: 'resources',
            status: 'open',
            description: 'Recent batch of NPK fertilizer shows signs of caking and moisture absorption. Quality may be compromised. Awaiting lab test results.',
            priority: 'Medium',
            history: [
                { date: '2026-02-28', action: 'Issue reported by Amit Patel', user: 'Amit Patel' },
                { date: '2026-03-01', action: 'Sample sent for lab testing', user: 'Rajat' }
            ]
        }
    };

    function updateStats() {
        const allCards = document.querySelectorAll('.issue-card');
        let openCount = 0, inProgressCount = 0, resolvedCount = 0;

        allCards.forEach(card => {
            if (card.classList.contains('open')) openCount++;
            if (card.classList.contains('in-progress')) inProgressCount++;
            if (card.classList.contains('resolved')) resolvedCount++;
        });

        document.querySelector('.open-issues .stat-value').textContent = openCount;
        document.querySelector('.in-progress .stat-value').textContent = inProgressCount;
        document.querySelector('.resolved .stat-value').textContent = resolvedCount;
    }

    function showIssueModal(issueKey) {
        const issue = issueData[issueKey];
        if (!issue) return;

        const existingModal = document.querySelector('.issue-modal');
        if (existingModal) existingModal.remove();

        const modal = document.createElement('div');
        modal.className = 'issue-modal';
        modal.innerHTML = `
            <div class="modal-overlay"></div>
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${issue.title}</h3>
                    <button class="modal-close" id="modalClose">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="modal-meta">
                        <div class="meta-item">
                            <span class="meta-label">Reporter</span>
                            <span class="meta-value">${issue.reporter}</span>
                        </div>
                        <div class="meta-item">
                            <span class="meta-label">Date</span>
                            <span class="meta-value">${issue.date}</span>
                        </div>
                        <div class="meta-item">
                            <span class="meta-label">Category</span>
                            <span class="meta-value">${issue.category}</span>
                        </div>
                        <div class="meta-item">
                            <span class="meta-label">Status</span>
                            <span class="status-badge ${issue.status}">${issue.status}</span>
                        </div>
                    </div>
                    <div class="modal-description">
                        <h4>Description</h4>
                        <p>${issue.description}</p>
                    </div>
                    <div class="modal-history">
                        <h4>Activity History</h4>
                        <div class="history-list">
                            ${issue.history.map(h => `
                                <div class="history-item">
                                    <div class="history-dot"></div>
                                    <div class="history-content">
                                        <p>${h.action}</p>
                                        <span class="history-date">${h.date}</span>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        document.getElementById('modalClose').addEventListener('click', () => modal.remove());
        modal.querySelector('.modal-overlay').addEventListener('click', () => modal.remove());
    }

    viewDetailsButtons.forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const issueCard = this.closest('.issue-card');
            const issueKey = this.getAttribute('data-issue');
            showIssueModal(issueKey);
        });
    });

    function showStatusModal(issueTitle, currentStatus, nextStatus) {
        return new Promise((resolve) => {
            const statusLabels = {
                'open': 'Open',
                'in-progress': 'In Progress',
                'resolved': 'Resolved'
            };

            const statusIcons = {
                'open': `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
                'in-progress': `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
                'resolved': `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`
            };

            const existingModal = document.querySelector('.status-modal');
            if (existingModal) existingModal.remove();

            const modal = document.createElement('div');
            modal.className = 'status-modal';
            modal.innerHTML = `
                <div class="modal-overlay"></div>
                <div class="status-modal-content">
                    <div class="status-modal-header">
                        <h3>Update Issue Status</h3>
                        <button class="modal-close" id="statusModalClose">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                            </svg>
                        </button>
                    </div>
                    <div class="status-modal-body">
                        <p class="status-issue-title">${issueTitle}</p>
                        <div class="status-flow">
                            <div class="status-step current">
                                <div class="status-icon">${statusIcons[currentStatus]}</div>
                                <span class="status-label">${statusLabels[currentStatus]}</span>
                                <span class="status-tag current-tag">Current</span>
                            </div>
                            <div class="status-arrow">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="2">
                                    <path d="M5 12h14M12 5l7 7-7 7"/>
                                </svg>
                            </div>
                            <div class="status-step next">
                                <div class="status-icon">${statusIcons[nextStatus]}</div>
                                <span class="status-label">${statusLabels[nextStatus]}</span>
                                <span class="status-tag next-tag">New</span>
                            </div>
                        </div>
                    </div>
                    <div class="status-modal-footer">
                        <button class="btn-cancel" id="statusCancelBtn">Cancel</button>
                        <button class="btn-confirm" id="statusConfirmBtn">Confirm Change</button>
                    </div>
                </div>
            `;

            document.body.appendChild(modal);

            const closeModal = () => {
                modal.remove();
                resolve(false);
            };

            const confirmChange = () => {
                modal.remove();
                resolve(true);
            };

            document.getElementById('statusModalClose').addEventListener('click', closeModal);
            document.getElementById('statusCancelBtn').addEventListener('click', closeModal);
            document.getElementById('statusConfirmBtn').addEventListener('click', confirmChange);
            modal.querySelector('.modal-overlay').addEventListener('click', closeModal);
        });
    }

    updateStatusButtons.forEach(btn => {
        btn.addEventListener('click', async function(e) {
            e.stopPropagation();
            const issueCard = this.closest('.issue-card');
            const statusBadge = issueCard.querySelector('.status-badge');
            const currentStatus = statusBadge.textContent.trim();

            const statusFlow = ['open', 'in-progress', 'resolved'];
            const currentIndex = statusFlow.indexOf(currentStatus);
            const nextStatus = statusFlow[(currentIndex + 1) % statusFlow.length];

            const issueTitle = issueCard.querySelector('.issue-title').textContent;
            const confirmed = await showStatusModal(issueTitle, currentStatus, nextStatus);

            if (confirmed) {
                statusBadge.textContent = nextStatus;
                statusBadge.className = `status-badge ${nextStatus}`;

                issueCard.className = `issue-card ${nextStatus}`;

                const issueKey = this.getAttribute('data-issue');
                if (issueData[issueKey]) {
                    const statusLabels = {
                        'open': 'Open',
                        'in-progress': 'In Progress',
                        'resolved': 'Resolved'
                    };
                    issueData[issueKey].status = nextStatus;
                    issueData[issueKey].history.push({
                        date: new Date().toISOString().split('T')[0],
                        action: `Status changed to ${statusLabels[nextStatus]}`,
                        user: 'Rajat'
                    });
                }

                updateStats();
            }
        });
    });

    statCards.forEach(card => {
        card.addEventListener('click', function() {
            const statusType = this.classList.contains('open-issues') ? 'open' :
                             this.classList.contains('in-progress') ? 'in-progress' : 'resolved';
            const allIssueCards = document.querySelectorAll('.issue-card');
            allIssueCards.forEach(issueCard => {
                if (issueCard.classList.contains(statusType)) {
                    issueCard.style.display = 'flex';
                } else {
                    issueCard.style.display = 'none';
                }
            });
        });
    });
});
