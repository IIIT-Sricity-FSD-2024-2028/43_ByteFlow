document.addEventListener('DOMContentLoaded', async function() {
    const storedFarmerId = localStorage.getItem('farmerId');
    const sessionUserId = localStorage.getItem('userId');

    if (!sessionUserId && storedFarmerId) {
        localStorage.setItem('userId', storedFarmerId);
        localStorage.setItem('userRole', 'Farmer');
    }

    // Self-heal: the farmer identity used for API calls must be a real Farmer user
    // account in the users store. Resolves it via the farmer record's phone, or
    // auto-creates one if the farmer has no account yet.
    await api.ensureFarmerUser();

    const continueBtn = document.getElementById('continueBtn');
    if (continueBtn) {
        continueBtn.addEventListener('click', function() {
            window.location.href = '../farmer-dashboard/index.html';
        });
    }

    const discoverBtn = document.getElementById('discoverSupervisorsBtn');
    if (discoverBtn) {
        discoverBtn.addEventListener('click', function() {
            window.location.href = '../find-supervisors/index.html';
        });
    }

    let cachedSupervisions = [];

    function escapeHtml(str) {
        return String(str ?? '').replace(/[&<>"']/g, function(c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function billingInfo(item) {
        const cycleMap = { monthly: 'Monthly', yearly: 'Yearly', '5-years': '5 Years' };
        const cycleLabel = cycleMap[item.billingCycle] || (item.billingCycle || '');
        const parts = [];
        if (item.totalPrice != null) parts.push(`₹${Number(item.totalPrice).toLocaleString('en-IN')} total`);
        if (cycleLabel) parts.push(cycleLabel);
        if (item.farmSize) parts.push(`Farm size: ${item.farmSize}`);
        return parts.length ? ` • ${parts.join(' • ')}` : '';
    }

    async function loadMySupervisionStatus() {
        const container = document.getElementById('mySupervisionContainer');
        if (!container) return;

        try {
            if (!cachedSupervisions || cachedSupervisions.length === 0) {
                container.innerHTML = `
                    <div class="supervision-state">
                        <div class="supervision-spinner"></div>
                        <p>Loading supervision requests...</p>
                    </div>
                `;
            }

            cachedSupervisions = await api.getMyFarmerSupervisions();

            if (!cachedSupervisions || cachedSupervisions.length === 0) {
                container.innerHTML = `
                    <div class="supervision-state">
                        <p class="supervision-state-title">No Supervisor Allocation Requests Yet</p>
                        <p class="supervision-state-hint">Browse verified supervisors and select one of the three FarmOps plans to send your allocation request.</p>
                        <button class="discover-inline-btn" id="discoverInlineBtn">
                            🔍 Discover Supervisors & Choose Plan
                        </button>
                    </div>
                `;
                const inlineBtn = document.getElementById('discoverInlineBtn');
                if (inlineBtn) {
                    inlineBtn.addEventListener('click', function() {
                        window.location.href = '../find-supervisors/index.html';
                    });
                }
                return;
            }

            const activeList = cachedSupervisions.filter(s => s.status === 'accepted');
            const pendingList = cachedSupervisions.filter(s => s.status === 'pending');
            const otherList = cachedSupervisions.filter(s => s.status === 'rejected' || s.status === 'cancelled');

            // Database-derived payment state for the accepted allocation.
            let paymentInfo = null;
            try {
                paymentInfo = await api.getPaymentStatus();
            } catch (e) { /* ignore - payment screen handles errors */ }

            let html = '<div class="supervision-list">';

            // Payment Required card: accepted allocation but payment not yet completed.
            if (activeList.length > 0 && paymentInfo && paymentInfo.paymentStatus !== 'paid') {
                html += `
                    <div class="payment-required-box">
                        <div class="supervision-box-left">
                            <div class="supervision-avatar blue">₹</div>
                            <div>
                                <div class="supervision-name-row">
                                    <span class="supervision-name">Payment Required</span>
                                    <span class="badge badge-pending">Pending Payment</span>
                                </div>
                                <div class="supervision-plan-line blue">
                                    Plan: ${escapeHtml(paymentInfo.planTitle || 'Supervision Plan')} — ₹${Number(paymentInfo.amount || 0).toLocaleString('en-IN')}
                                </div>
                                <div class="supervision-sub blue">
                                    Your supervisor allocation is approved. Complete the dummy payment to unlock full farm access.
                                </div>
                            </div>
                        </div>
                        <button class="action-btn" onclick="window.location.href='../farmer-payment/index.html'">💳 Complete Payment</button>
                    </div>
                `;
            } else if (activeList.length > 0 && paymentInfo && paymentInfo.paymentStatus === 'paid') {
                html += `
                    <div class="payment-done-box">
                        <span class="supervision-name">✅ Payment Completed — Full Farm Access Unlocked</span>
                    </div>
                `;
            }

            if (activeList.length > 0) {
                activeList.forEach(item => {
                    const snap = item.planSnapshot || {};
                    const services = Array.isArray(snap.services) ? snap.services : [snap.services];
                    const avatarInitial = (item.supervisorName || 'S').charAt(0).toUpperCase();

                    html += `
                        <div class="active-supervision-box">
                            <div class="supervision-box-left">
                                <div class="supervision-avatar green">${avatarInitial}</div>
                                <div>
                                    <div class="supervision-name-row">
                                        <span class="supervision-name">Supervisor: ${escapeHtml(item.supervisorName)}</span>
                                        <span class="badge badge-active">Allocation Accepted</span>
                                    </div>
                                    <div class="supervision-plan-line">
                                        Plan: ${escapeHtml(snap.title || 'Supervision Plan')} — ₹${snap.price || 0} <span class="supervision-muted">/ ${escapeHtml(snap.duration || '3 Months')}</span>${billingInfo(item)}
                                    </div>
                                    <div class="supervision-sub">
                                        <strong>Services:</strong> ${services.map(s => escapeHtml(s)).join(', ')} • <strong>Frequency:</strong> ${escapeHtml(snap.frequency || 'Weekly')}
                                    </div>
                                    <div class="supervision-sub muted">
                                        Start Date: ${item.startDate || item.requestedStartDate || 'Active'} • End Date: ${item.endDate || 'Ongoing'}
                                    </div>
                                </div>
                            </div>
                            <div class="supervision-box-actions">
                                <button class="action-btn" onclick="openChatWithSupervisor(${item.supervisorId}, '${escapeHtml(item.supervisorName)}')">💬 Chat with Supervisor</button>
                                <button class="action-btn danger" onclick="cancelMySupervision(${item.id})">Cancel</button>
                            </div>
                        </div>
                    `;
                });
            }

            if (pendingList.length > 0) {
                pendingList.forEach(item => {
                    const snap = item.planSnapshot || {};
                    const avatarInitial = (item.supervisorName || 'S').charAt(0).toUpperCase();
                    const reqDate = item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently';

                    html += `
                        <div class="pending-supervision-box">
                            <div class="supervision-box-left">
                                <div class="supervision-avatar amber">${avatarInitial}</div>
                                <div>
                                    <div class="supervision-name-row">
                                        <span class="supervision-name">Supervisor: ${escapeHtml(item.supervisorName)}</span>
                                        <span class="badge badge-pending">⏳ Allocation Request Pending</span>
                                    </div>
                                    <div class="supervision-plan-line amber">
                                        Plan: ${escapeHtml(snap.title || 'Supervision Plan')} — ₹${snap.price || 0} <span class="supervision-muted">/ ${escapeHtml(snap.duration || '3 Months')}</span>${billingInfo(item)}
                                    </div>
                                    <div class="supervision-sub amber">
                                        <strong>Requested On:</strong> ${reqDate} • <strong>Requested Start Date:</strong> ${item.requestedStartDate || 'Asap'}
                                    </div>
                                    ${item.notes ? `<div class="supervision-sub amber italic">"Notes: ${escapeHtml(item.notes)}"</div>` : ''}
                                </div>
                            </div>
                                <button class="action-btn" onclick="cancelMySupervision(${item.id})">Cancel Allocation Request</button>
                        </div>
                    `;
                });
            }

            if (otherList.length > 0) {
                otherList.forEach(item => {
                    if (item.status === 'rejected') {
                        html += `
                            <div class="rejected-supervision-box">
                                <div>
                                    <div class="supervision-name">❌ Request Declined by ${escapeHtml(item.supervisorName)}</div>
                                    <div class="supervision-sub">
                                        Plan: ${escapeHtml(item.planSnapshot?.title || 'Plan')} (₹${(item.totalPrice ?? item.planSnapshot?.price) || 0})${billingInfo(item)} ${item.rejectionReason ? `• Reason: "${escapeHtml(item.rejectionReason)}"` : ''}
                                    </div>
                                </div>
                                <span class="badge badge-rejected">Rejected</span>
                            </div>
                        `;
                    }
                });
            }

            html += '</div>';
            container.innerHTML = html;

        } catch (error) {
            console.error('Failed to load my supervision status:', error);
                container.innerHTML = `
                    <div class="supervision-state">
                        <p class="supervision-state-title">No Supervisor Allocation Requests Yet</p>
                        <p class="supervision-state-hint">Browse verified supervisors and select one of the three FarmOps plans to send your allocation request.</p>
                        <button class="discover-inline-btn" id="discoverInlineBtn">
                            🔍 Discover Supervisors & Choose Plan
                        </button>
                    </div>
                `;
            const inlineBtn = document.getElementById('discoverInlineBtn');
            if (inlineBtn) {
                inlineBtn.addEventListener('click', function() {
                    window.location.href = '../find-supervisors/index.html';
                });
            }
        }
    }

    window.loadMySupervisionStatus = loadMySupervisionStatus;

    window.openChatWithSupervisor = function(supId, supName) {
        localStorage.setItem('chatWithUserId', supId.toString());
        localStorage.setItem('chatWithUserName', supName);
        window.location.href = '../chat-with-supervisor/index.html';
    };

    window.cancelMySupervision = async function(supervisionId) {
        const confirmed = await dialog.confirm('Are you sure you want to cancel this supervision request / agreement?', {
            title: 'Cancel Supervision',
            confirmText: 'Yes, Cancel',
            cancelText: 'No, Keep It',
            destructive: true
        });
        if (!confirmed) return;
        try {
            await api.cancelSupervision(supervisionId);
            showToast('Supervision cancelled.');
            await loadMySupervisionStatus();
        } catch (err) {
            console.error('Failed to cancel supervision:', err);
            showToast('Failed to cancel supervision', 'error');
        }
    };

    api.on('supervisions:change', () => loadMySupervisionStatus());

    loadMySupervisionStatus();
});
