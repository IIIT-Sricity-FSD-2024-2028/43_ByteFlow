/**
 * Super Admin Transaction Details
 * Displays real-time transaction distribution details (Farmer -> Supervisor, Gross, 10% Org, 90% Supervisor)
 * without exposing bank information.
 */

async function initTransactionDetails() {
    const userRole = localStorage.getItem('userRole');
    if (userRole !== 'Superuser' && userRole !== 'Admin' && userRole !== 'MasterAdmin') {
        window.location.href = '../global/index.html';
        return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const txnId = urlParams.get('id');

    if (!txnId) {
        showError('Transaction Not Specified', 'No transaction identifier was provided.');
        return;
    }

    try {
        await loadTransaction(txnId);
    } catch (err) {
        console.error('Failed to load transaction details:', err);
        showError('Could Not Load Transaction', err.message || 'The requested transaction was not found.');
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTransactionDetails);
} else {
    initTransactionDetails();
}

async function loadTransaction(txnId) {
    let transaction = null;
    try {
        transaction = await api.getAdminPaymentTransaction(txnId);
    } catch (e) {
        // Fallback: search within all transactions
        const all = await api.getAdminPaymentTransactions();
        const list = Array.isArray(all) ? all : [];
        transaction = list.find(t => String(t.id) === String(txnId) || String(t.txnId).toLowerCase() === String(txnId).toLowerCase());
    }

    if (!transaction) {
        showError('Transaction Not Found', `No payment record matching "${txnId}" was found in the system.`);
        return;
    }

    renderTransaction(transaction);
}

function renderTransaction(t) {
    const gross = Number(t.grossAmount || t.amount || 0);
    const org = Number(t.organizationAmount !== undefined ? t.organizationAmount : Math.round(gross * 0.10 * 100) / 100);
    const sup = Number(t.supervisorAmount !== undefined ? t.supervisorAmount : Math.round((gross - org) * 100) / 100);
    const isPaid = t.status === 'paid' || t.status === 'completed';
    const dateStr = t.paidAt || t.createdAt || '';
    const formattedDate = dateStr ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent';

    document.getElementById('headerTxnId').textContent = `Transaction Ref: ${t.txnId || `#${t.id}`}`;

    const statusPill = document.getElementById('paymentStatusPill');
    if (statusPill) {
        statusPill.textContent = isPaid ? '✓ Completed' : '⏳ Pending';
        statusPill.className = `status-pill ${isPaid ? 'paid' : 'pending'}`;
    }

    const container = document.getElementById('transactionContent');
    container.innerHTML = `
        <div class="transaction-details-grid">
            <!-- Financial Breakdown Summary Card -->
            <div class="card transaction-summary-card">
                <div class="card-header">
                    <div class="card-title-group">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#266210" stroke-width="2">
                            <rect x="2" y="5" width="20" height="14" rx="2"/>
                            <line x1="2" y1="10" x2="22" y2="10"/>
                        </svg>
                        <h2>Financial Distribution Breakdown</h2>
                    </div>
                    <span class="status-badge ${isPaid ? 'paid' : 'pending'}">${isPaid ? '✓ Verified Payment' : '⏳ Pending'}</span>
                </div>

                <div class="card-body">
                    <div class="gross-banner">
                        <div class="gross-label">Gross Farmer Payment (100%)</div>
                        <div class="gross-val">₹${gross.toLocaleString('en-IN')}</div>
                    </div>

                    <div class="distribution-columns">
                        <div class="dist-card org-share-card">
                            <div class="dist-header">
                                <span class="dist-icon">🏛️</span>
                                <div>
                                    <span class="dist-title">Organization Credit (10%)</span>
                                    <span class="dist-subtitle">Platform revenue share</span>
                                </div>
                            </div>
                            <div class="dist-amount text-org">₹${org.toLocaleString('en-IN')}</div>
                            <p class="dist-note">Credited according to the organization's standard 10% payment rule.</p>
                        </div>

                        <div class="dist-card sup-share-card">
                            <div class="dist-header">
                                <span class="dist-icon">👨‍💼</span>
                                <div>
                                    <span class="dist-title">Supervisor Payout (90%)</span>
                                    <span class="dist-subtitle">Service provider compensation</span>
                                </div>
                            </div>
                            <div class="dist-amount text-sup">₹${sup.toLocaleString('en-IN')}</div>
                            <p class="dist-note">Transferred / credited directly to supervisor's account balance.</p>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Transaction Metadata & Party Details -->
            <div class="card transaction-info-card">
                <div class="card-header">
                    <div class="card-title-group">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#266210" stroke-width="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14 2 14 8 20 8"/>
                        </svg>
                        <h2>Transaction Details</h2>
                    </div>
                </div>

                <div class="card-body">
                    <div class="details-table">
                        <div class="detail-row">
                            <span class="row-label">Transaction ID</span>
                            <span class="row-value font-mono">${escapeHtml(t.txnId || `#${t.id}`)}</span>
                        </div>

                        <div class="detail-row">
                            <span class="row-label">Farmer / Partner</span>
                            <span class="row-value font-bold">${escapeHtml(t.farmerName || `Farmer #${t.farmerId}`)} <span class="id-tag">ID: #${t.farmerId}</span></span>
                        </div>

                        ${t.farmerEmail ? `
                        <div class="detail-row">
                            <span class="row-label">Farmer Email</span>
                            <span class="row-value">${escapeHtml(t.farmerEmail)}</span>
                        </div>` : ''}

                        <div class="detail-row">
                            <span class="row-label">Supervisor</span>
                            <span class="row-value font-bold text-sup-name">${escapeHtml(t.supervisorName || `Supervisor #${t.supervisorId}`)} <span class="id-tag">ID: #${t.supervisorId}</span></span>
                        </div>

                        ${t.supervisorEmail ? `
                        <div class="detail-row">
                            <span class="row-label">Supervisor Email</span>
                            <span class="row-value">${escapeHtml(t.supervisorEmail)}</span>
                        </div>` : ''}

                        <div class="detail-row">
                            <span class="row-label">Supervision Plan</span>
                            <span class="row-value">${escapeHtml(t.planTitle || 'Supervision Plan')}</span>
                        </div>

                        <div class="detail-row">
                            <span class="row-label">Gross Amount</span>
                            <span class="row-value font-bold">₹${gross.toLocaleString('en-IN')}</span>
                        </div>

                        <div class="detail-row">
                            <span class="row-label">Supervisor Amount (90%)</span>
                            <span class="row-value text-green font-bold">₹${sup.toLocaleString('en-IN')}</span>
                        </div>

                        <div class="detail-row">
                            <span class="row-label">Organization Amount (10%)</span>
                            <span class="row-value text-green font-bold">₹${org.toLocaleString('en-IN')}</span>
                        </div>

                        <div class="detail-row">
                            <span class="row-label">Payment Status</span>
                            <span class="row-value ${isPaid ? 'text-green' : 'text-amber'} font-bold">
                                ${isPaid ? 'Completed' : 'Pending'}
                            </span>
                        </div>

                        <div class="detail-row">
                            <span class="row-label">Payment Date</span>
                            <span class="row-value">${escapeHtml(formattedDate)}</span>
                        </div>

                        <div class="detail-row">
                            <span class="row-label">Currency</span>
                            <span class="row-value">${escapeHtml(t.currency || 'INR')} (₹)</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function showError(title, message) {
    const container = document.getElementById('transactionContent');
    if (!container) return;
    container.innerHTML = `
        <div class="error-container">
            <div class="error-icon">⚠️</div>
            <h2>${escapeHtml(title)}</h2>
            <p>${escapeHtml(message)}</p>
            <button class="back-btn-primary" onclick="window.location.href='index.html'">← Back to Dashboard</button>
        </div>
    `;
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
