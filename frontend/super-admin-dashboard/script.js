/**
 * Super Admin Dashboard Script
 * Manages overview stats and real-time farmer payments & revenue distribution tracking.
 */

let isFetchingTransactions = false;

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        padding: 12px 24px;
        border-radius: 8px;
        font-size: 14px;
        z-index: 1000;
        animation: slideIn 0.3s ease;
        background: ${type === 'error' ? '#DC2626' : type === 'success' ? '#059669' : '#3B82F6'};
        color: white;
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

const animStyle = document.createElement('style');
animStyle.textContent = `
    @keyframes slideIn {
        from { opacity: 0; transform: translateX(20px); }
        to { opacity: 1; transform: translateX(0); }
    }
    @keyframes slideOut {
        from { opacity: 1; transform: translateX(0); }
        to { opacity: 0; transform: translateX(20px); }
    }
`;
document.head.appendChild(animStyle);

function getAuthHeaders() {
    const token = localStorage.getItem('accessToken');
    const role = localStorage.getItem('userRole') || 'Superuser';
    const userId = localStorage.getItem('userId') || '1';
    const headers = {
        'Content-Type': 'application/json',
        'x-role': role,
        'x-user-id': String(userId),
    };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
}

function unwrapResponseData(json) {
    if (!json) return null;
    if (Array.isArray(json)) return json;
    if (typeof json === 'object') {
        if ('data' in json) return json.data;
    }
    return json;
}

function init() {
    const userRole = localStorage.getItem('userRole');
    const validAdminRoles = [
        'Superuser', 'Admin', 'MasterAdmin', 'TechnicalAdmin',
        'SupervisorVerificationAdmin', 'OperationsAdmin', 'Admin1', 'Admin2', 'Admin3'
    ];

    if (!validAdminRoles.includes(userRole)) {
        showToast('Access denied. Super Admin only.', 'error');
        setTimeout(() => window.location.href = '../global/index.html', 2000);
        return;
    }

    const userName = localStorage.getItem('userName');
    const welcomeEl = document.getElementById('welcomeMessage');
    if (welcomeEl) {
        welcomeEl.textContent = `Welcome back, ${userName || 'Admin'}`;
    }

    // Load overview stats (payment transactions load on demand when box is expanded)
    loadOverviewStats();

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', openLogoutModal);

    const cancelLogout = document.getElementById('cancelLogout');
    if (cancelLogout) cancelLogout.addEventListener('click', closeLogoutModal);

    const confirmLogout = document.getElementById('confirmLogout');
    if (confirmLogout) confirmLogout.addEventListener('click', doLogout);
}

function openLogoutModal() {
    const modal = document.getElementById('logoutModal');
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeLogoutModal() {
    const modal = document.getElementById('logoutModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }
}

function doLogout() {
    localStorage.clear();
    window.location.href = '../global/index.html';
}

async function loadOverviewStats() {
    // Load the two datasets independently (timeout-bounded) so a single slow or
    // hung request can never leave the dashboard stuck on its placeholder values.
    // ponytail: both fetches resolve or fail on their own; no serial blocking.
    let stats = { totalUsers: 0, usersByRole: {}, openIssues: 0, pendingVerifications: 0, totalFarms: 0 };
    let users = [];

    try {
        const overviewRes = await fetchWithTimeout('/api/admin/overview', { headers: getAuthHeaders() });
        if (overviewRes.ok) {
            const json = await overviewRes.json();
            stats = { ...stats, ...(unwrapResponseData(json) || {}) };
        }
    } catch (e) {
        console.warn('Overview stats request failed:', e);
    }

    try {
        const usersRes = await fetchWithTimeout('/api/users', { headers: getAuthHeaders() });
        if (usersRes.ok) {
            const json = await usersRes.json();
            users = unwrapResponseData(json) || [];
        }
    } catch (e) {
        console.warn('Users request failed:', e);
    }

    try {
        const adminRoleKeys = ['Superuser', 'TechnicalAdmin', 'SupervisorVerificationAdmin', 'OperationsAdmin', 'MasterAdmin', 'Admin', 'Admin1', 'Admin2', 'Admin3'];

        const totalUsers = users.length || stats.totalUsers || 0;
        const totalFarmers = users.length
            ? users.filter(u => u.role === 'Farmer').length
            : (stats.usersByRole?.['Farmer'] || 0);
        const totalSupervisors = users.length
            ? users.filter(u => u.role === 'Supervisor').length
            : (stats.usersByRole?.['Supervisor'] || 0);
        const totalAdmins = users.length
            ? users.filter(u => adminRoleKeys.includes(u.role)).length
            : adminRoleKeys.reduce((sum, key) => sum + (stats.usersByRole?.[key] || 0), 0);

        const elUsers = document.getElementById('stat-total-users');
        if (elUsers) elUsers.textContent = totalUsers;

        const elFarmers = document.getElementById('stat-total-farmers');
        if (elFarmers) elFarmers.textContent = totalFarmers;

        const elSupervisors = document.getElementById('stat-total-supervisors');
        if (elSupervisors) elSupervisors.textContent = totalSupervisors;

        const elFarms = document.getElementById('stat-total-farms');
        if (elFarms) elFarms.textContent = stats.totalFarms || 0;

        const elAdmins = document.getElementById('stat-total-admins');
        if (elAdmins) elAdmins.textContent = totalAdmins;

        const orgRevenue = stats.financials?.totalOrgShare || 0;
        const elOrgRevenue = document.getElementById('stat-org-revenue');
        if (elOrgRevenue) elOrgRevenue.textContent = `₹${Number(orgRevenue).toLocaleString('en-IN')}`;
    } catch (error) {
        console.error('Failed to load overview stats:', error);
    }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal
        });
        clearTimeout(timeoutId);
        return response;
    } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
            throw new Error(`Request timed out after ${timeoutMs}ms: ${url}`);
        }
        throw error;
    }
}

async function loadPaymentTransactions() {
    if (isFetchingTransactions) return;
    isFetchingTransactions = true;

    const container = document.getElementById('transactionsContainer');
    if (container) {
        container.innerHTML = '<div class="loading-transactions">Loading payment transactions...</div>';
    }

    try {
        let transactions = null;
        let lastError = null;

        // 1. Try fetching from /api/payments/transactions
        try {
            const res = await fetchWithTimeout('/api/payments/transactions', { headers: getAuthHeaders() });
            if (res.ok) {
                const json = await res.json();
                const data = unwrapResponseData(json);
                if (Array.isArray(data)) {
                    transactions = data;
                } else if (data && typeof data === 'object') {
                    transactions = data.transactions || data.payments || data.result || [];
                }
            } else {
                const errorText = await res.text();
                console.warn('/api/payments/transactions returned', res.status, errorText);
                lastError = new Error(`API returned ${res.status}: ${errorText}`);
            }
        } catch (e) {
            console.warn('/api/payments/transactions failed:', e);
            lastError = e;
        }

        // 2. Fallback to /api/admin/transactions
        if (transactions === null || !Array.isArray(transactions)) {
            try {
                const res = await fetchWithTimeout('/api/admin/transactions', { headers: getAuthHeaders() });
                if (res.ok) {
                    const json = await res.json();
                    const data = unwrapResponseData(json);
                    if (Array.isArray(data)) {
                        transactions = data;
                    } else if (data && typeof data === 'object') {
                        transactions = data.transactions || data.payments || data.result || [];
                    }
                } else {
                    const errorText = await res.text();
                    console.warn('/api/admin/transactions returned', res.status, errorText);
                    if (!lastError) lastError = new Error(`API returned ${res.status}: ${errorText}`);
                }
            } catch (e) {
                console.warn('/api/admin/transactions failed:', e);
                if (!lastError) lastError = e;
            }
        }

        // 3. Fallback to api client method
        if ((transactions === null || !Array.isArray(transactions)) && typeof window.api !== 'undefined') {
            try {
                const data = await window.api.getAdminPaymentTransactions();
                if (Array.isArray(data)) {
                    transactions = data;
                } else if (data && typeof data === 'object') {
                    transactions = data.transactions || data.payments || data.result || [];
                }
            } catch (e) {
                console.warn('api.getAdminPaymentTransactions() failed:', e);
                if (!lastError) lastError = e;
            }
        }

        if (transactions === null || !Array.isArray(transactions)) {
            const errorMsg = lastError ? lastError.message : 'Unable to retrieve payment transaction data from backend.';
            throw new Error(errorMsg);
        }

        renderTransactions(transactions);
    } catch (error) {
        console.error('Failed to load transactions:', error);
        if (container) {
            container.innerHTML = `
                <div class="empty-transactions error-state">
                    <div class="empty-txn-icon">⚠️</div>
                    <h4>Could Not Load Transactions</h4>
                    <p>${escapeHtml(error.message || 'An unexpected network error occurred.')}</p>
                    <button class="retry-btn" onclick="retryLoadTransactions()">Retry Loading</button>
                </div>
            `;
        }
    } finally {
        isFetchingTransactions = false;
    }
}

function retryLoadTransactions() {
    const container = document.getElementById('transactionsContainer');
    if (container) {
        container.innerHTML = '<div class="loading-transactions">Loading payment transactions...</div>';
    }
    loadPaymentTransactions();
}

function renderTransactions(transactions) {
    const container = document.getElementById('transactionsContainer');
    if (!container) return;

    if (!transactions || transactions.length === 0) {
        container.innerHTML = `
            <div class="empty-transactions">
                <div class="empty-txn-icon">💳</div>
                <h4>No Transactions Yet</h4>
                <p>When farmers select supervisors and make payments, the transactions with 10% organization revenue and 90% supervisor payout will appear here in real time.</p>
            </div>
        `;
        const elGross = document.getElementById('metricGrossAmount');
        if (elGross) elGross.textContent = '₹0';
        const elOrg = document.getElementById('metricOrgAmount');
        if (elOrg) elOrg.textContent = '₹0';
        const elSup = document.getElementById('metricSupAmount');
        if (elSup) elSup.textContent = '₹0';
        return;
    }

    // Calculate totals across transactions
    let totalGross = 0;
    let totalOrg = 0;
    let totalSup = 0;

    transactions.forEach(t => {
        const gross = Number(t.grossAmount || t.amount || 0);
        const org = Number(t.organizationAmount !== undefined ? t.organizationAmount : Math.round(gross * 0.10 * 100) / 100);
        const sup = Number(t.supervisorAmount !== undefined ? t.supervisorAmount : Math.round((gross - org) * 100) / 100);
        totalGross += gross;
        totalOrg += org;
        totalSup += sup;
    });

    const elGross = document.getElementById('metricGrossAmount');
    if (elGross) elGross.textContent = `₹${totalGross.toLocaleString('en-IN')}`;

    const elOrg = document.getElementById('metricOrgAmount');
    if (elOrg) elOrg.textContent = `₹${totalOrg.toLocaleString('en-IN')}`;

    const elSup = document.getElementById('metricSupAmount');
    if (elSup) elSup.textContent = `₹${totalSup.toLocaleString('en-IN')}`;

    const elOrgRevenue = document.getElementById('stat-org-revenue');
    if (elOrgRevenue) elOrgRevenue.textContent = `₹${totalOrg.toLocaleString('en-IN')}`;

    // Update collapsed summary as well
    const elGrossCollapsed = document.getElementById('metricGrossAmountCollapsed');
    if (elGrossCollapsed) elGrossCollapsed.textContent = `₹${totalGross.toLocaleString('en-IN')}`;

    const elOrgCollapsed = document.getElementById('metricOrgAmountCollapsed');
    if (elOrgCollapsed) elOrgCollapsed.textContent = `₹${totalOrg.toLocaleString('en-IN')}`;

    container.innerHTML = `
        <div class="transactions-list">
            ${transactions.map(t => {
                const gross = Number(t.grossAmount || t.amount || 0);
                const org = Number(t.organizationAmount !== undefined ? t.organizationAmount : Math.round(gross * 0.10 * 100) / 100);
                const sup = Number(t.supervisorAmount !== undefined ? t.supervisorAmount : Math.round((gross - org) * 100) / 100);
                const isPaid = t.status === 'paid' || t.status === 'completed';
                const dateStr = t.paidAt || t.createdAt || '';
                const formattedDate = dateStr ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recent';
                const txnIdentifier = t.txnId || t.id;

                return `
                    <div class="transaction-card-row" onclick="openTransactionDetails('${escapeHtml(String(txnIdentifier))}')" title="Click to view detailed transaction breakdown">
                        <div class="txn-party-col">
                            <div class="txn-route">
                                <span class="farmer-pill">👨‍🌾 ${escapeHtml(t.farmerName || `Farmer #${t.farmerId}`)}</span>
                                <span class="arrow-sep">→</span>
                                <span class="supervisor-pill">👨‍💼 ${escapeHtml(t.supervisorName || `Supervisor #${t.supervisorId}`)}</span>
                            </div>
                            <div class="txn-plan-sub">${escapeHtml(t.planTitle || 'Supervision Plan')} • ${formattedDate}</div>
                        </div>

                        <div class="txn-financials-col">
                            <div class="txn-gross-label">
                                <span>Gross Amount:</span>
                                <strong>₹${gross.toLocaleString('en-IN')}</strong>
                            </div>
                            <div class="txn-split-badges">
                                <span class="split-badge org-badge" title="10% Organization share">Org (10%): ₹${org.toLocaleString('en-IN')}</span>
                                <span class="split-badge sup-badge" title="90% Supervisor payout">Supervisor (90%): ₹${sup.toLocaleString('en-IN')}</span>
                            </div>
                        </div>

                        <div class="txn-ref-col">
                            <div class="txn-id-pill" title="Transaction ID">
                                <span class="txn-id-label">ID:</span>
                                <span class="txn-id-code">${escapeHtml(t.txnId || `#${t.id}`)}</span>
                            </div>
                            <span class="txn-status-badge ${isPaid ? 'paid' : 'pending'}">${isPaid ? '✓ Paid' : '⏳ Pending'}</span>
                        </div>

                        <div class="txn-action-arrow">
                            <span class="details-cta-label">Details</span>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="9 18 15 12 9 6"/>
                            </svg>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

function openTransactionDetails(txnId) {
    if (!txnId) return;
    window.location.href = `transaction-details.html?id=${encodeURIComponent(txnId)}`;
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Ensure execution runs whether DOM is still loading or already ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}