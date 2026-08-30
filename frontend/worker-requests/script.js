document.addEventListener('DOMContentLoaded', async function() {
    let invitations = [];
    let myRequests = [];
    let assignedFarmerId = localStorage.getItem('assignedFarmerId');

    const tabs = document.querySelectorAll('.tab');
    const invitationsSection = document.getElementById('invitations-section');
    const myRequestsSection = document.getElementById('my-requests-section');
    const invitationsList = document.getElementById('invitations-list');
    const myRequestsList = document.getElementById('my-requests-list');

    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            tabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            const tabName = this.dataset.tab;
            if (tabName === 'invitations') {
                invitationsSection.style.display = 'block';
                myRequestsSection.style.display = 'none';
            } else {
                invitationsSection.style.display = 'none';
                myRequestsSection.style.display = 'block';
            }
        });
    });

    async function loadData() {
        try {
            const [invs, reqs] = await Promise.all([
                api.getWorkerInvitations(),
                api.getWorkerRequests()
            ]);
            invitations = invs || [];
            myRequests = reqs || [];
            renderInvitations();
            renderMyRequests();
        } catch (error) {
            console.error('Failed to load data:', error);
            showToast('Failed to load data. Please try again.', 'error');
        }
    }

    function renderInvitations() {
        if (invitations.length === 0) {
            invitationsList.innerHTML = `
                <div class="empty-state">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                    </svg>
                    <h3>No pending invitations</h3>
                    <p>You don't have any pending invitations from farmers.</p>
                </div>
            `;
            return;
        }

        invitationsList.innerHTML = `<div class="requests-list">${invitations.map(inv => {
            const initials = (inv.farmerName || 'F').split(' ').map(n => n[0] || '').join('').toUpperCase().slice(0, 2);
            return `
                <div class="request-card">
                    <div class="request-info">
                        <div class="request-avatar avatar-farmer">${initials}</div>
                        <div class="request-details">
                            <h3>${escapeHtml(inv.farmerName || 'Unknown Farmer')}</h3>
                            <p>${escapeHtml(inv.farmerLocation || 'Location not specified')}</p>
                        </div>
                    </div>
                    <div class="action-btns">
                        <button class="btn btn-accept" onclick="respondToInvitation(${inv.id}, 'accepted')">Accept</button>
                        <button class="btn btn-reject" onclick="respondToInvitation(${inv.id}, 'rejected')">Reject</button>
                    </div>
                </div>
            `;
        }).join('')}</div>`;
    }

    function renderMyRequests() {
        if (myRequests.length === 0) {
            myRequestsList.innerHTML = `
                <div class="empty-state">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>
                    </svg>
                    <h3>No requests sent</h3>
                    <p>You haven't sent any requests to farmers yet.</p>
                </div>
            `;
            return;
        }

        myRequestsList.innerHTML = `<div class="requests-list">${myRequests.map(req => {
            const initials = (req.farmerName || 'F').split(' ').map(n => n[0] || '').join('').toUpperCase().slice(0, 2);
            let statusBadge = '';
            if (req.status === 'pending') {
                statusBadge = '<span class="status-badge status-pending">Pending</span>';
            } else if (req.status === 'accepted') {
                statusBadge = '<span class="status-badge status-accepted">Accepted</span>';
            } else if (req.status === 'rejected') {
                statusBadge = '<span class="status-badge status-rejected">Rejected</span>';
            }
            return `
                <div class="request-card">
                    <div class="request-info">
                        <div class="request-avatar avatar-farmer">${initials}</div>
                        <div class="request-details">
                            <h3>${escapeHtml(req.farmerName || 'Unknown Farmer')}</h3>
                            <p>${escapeHtml(req.farmerLocation || 'Location not specified')}</p>
                        </div>
                    </div>
                    ${statusBadge}
                </div>
            `;
        }).join('')}</div>`;
    }

    window.respondToInvitation = async function(requestId, status) {
        try {
            const result = await api.respondToInvitation(requestId, status);
            showToast(status === 'accepted' ? 'Invitation accepted!' : 'Invitation rejected.', status === 'accepted' ? 'success' : 'error');
            if (status === 'accepted') {
                localStorage.setItem('assignedFarmerId', result.farmerId);
                setTimeout(() => {
                    window.location.href = '../worker-dashboard/index.html';
                }, 1500);
            } else {
                invitations = invitations.filter(i => i.id !== requestId);
                renderInvitations();
            }
        } catch (error) {
            console.error('Failed to respond:', error);
            showToast(error.message || 'Failed to respond. Please try again.', 'error');
        }
    };

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        if (!toast) return;
        toast.textContent = message;
        toast.className = 'toast ' + type;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3500);
    }

    await loadData();
});
