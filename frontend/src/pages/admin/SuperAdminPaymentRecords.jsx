import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import './SuperAdminPaymentRecords.css';
import './superAdminShared.css';

export default function SuperAdminPaymentRecords() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [gross, setGross] = useState(0);
  const [org, setOrg] = useState(0);
  const [sup, setSup] = useState(0);
  const [retryLoading, setRetryLoading] = useState(false);

  useEffect(() => {
    loadPaymentRecords();
  }, []);

  async function loadPaymentRecords(retry = false) {
    if (!retry) setRetryLoading(false);
    setLoading(true);
    setError(null);

    try {
      let result = null;
      let lastError = null;

      // Try /api/payments/transactions
      try {
        const res = await fetch('/api/payments/transactions', { headers: getAuthHeaders() });
        if (res.ok) {
          const json = await res.json();
          const data = unwrapData(json);
          if (Array.isArray(data)) {
            result = data;
          } else if (data && typeof data === 'object') {
            result = data.transactions || data.payments || data.result || [];
          }
        } else {
          lastError = `API returned ${res.status}`;
        }
      } catch (e) {
        lastError = e.message;
      }

      // Fallback to /api/admin/transactions
      if (!result || !Array.isArray(result)) {
        try {
          const res = await fetch('/api/admin/transactions', { headers: getAuthHeaders() });
          if (res.ok) {
            const json = await res.json();
            const data = unwrapData(json);
            if (Array.isArray(data)) {
              result = data;
            } else if (data && typeof data === 'object') {
              result = data.transactions || data.payments || data.result || [];
            }
          } else {
            lastError = `API returned ${res.status}`;
          }
        } catch (e) {
          console.warn('Fallback failed:', e);
        }
      }

      if (!result || !Array.isArray(result)) {
        throw new Error(lastError || 'Unable to load payment records');
      }

      const txns = result;
      setTransactions(txns);

      let totalGross = 0;
      let totalOrg = 0;
      let totalSup = 0;

      txns.forEach((t) => {
        const grossAmt = Number(t.grossAmount || t.amount || 0);
        const orgAmt = Number(t.organizationAmount !== undefined ? t.organizationAmount : Math.round(grossAmt * 0.10 * 100) / 100);
        const supAmt = grossAmt - orgAmt;
        totalGross += grossAmt;
        totalOrg += orgAmt;
        totalSup += supAmt;
      });

      setGross(totalGross);
      setOrg(totalOrg);
      setSup(totalSup);
    } catch (err) {
      console.error('Failed to load payment records:', err);
      setError(err.message || 'An unexpected network error occurred.');
    } finally {
      setLoading(false);
    }
  }

  function retry() {
    loadPaymentRecords(true);
  }

  function getAuthHeaders() {
    const token = localStorage.getItem('accessToken');
    const role = localStorage.getItem('userRole') || 'Superuser';
    const userId = localStorage.getItem('userId') || '1';
    const headers = {
      'Content-Type': 'application/json',
      'x-role': role,
      'x-user-id': String(userId),
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }

  function unwrapData(json) {
    if (!json) return null;
    if (Array.isArray(json)) return json;
    if (typeof json === 'object' && 'data' in json) return json.data;
    return json;
  }

  function formatCurrency(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  }

  function formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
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

  const isLoading = loading || retryLoading;

  return (
    <div className="dashboard-wrapper sa-payment-records-page sa-page">
      <header className="main-header">
        <div className="header-left">
          <Link to="/admin/super" className="back-link">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
          <div className="logo">
            <svg viewBox="0 0 32 32" fill="none" width="40" height="40">
              <rect width="32" height="32" rx="6" fill="#266210" />
              <path d="M16 6L18.5 11L24 12L20 16L21 22L16 19L11 22L12 16L8 12L13.5 11L16 6Z" fill="white" />
            </svg>
          </div>
          <div className="header-title-group">
            <h1>Payment Records</h1>
            <p id="welcomeMessage">Farmer payments with revenue distribution</p>
          </div>
        </div>
        <div className="header-actions">
          <button className="sa-logout-btn" onClick={() => {
            localStorage.clear();
            window.location.assign('/select-role');
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Logout
          </button>
        </div>
      </header>

      <main className="main-content">
        <div className="stats-row">
          <div className="stat-card gradient-green-dark">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
            <div className="stat-content">
              <span className="stat-label">Total Gross</span>
              <span className="stat-value">{isLoading ? '₹0' : formatCurrency(gross)}</span>
            </div>
          </div>
          <div className="stat-card gradient-teal">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
            <div className="stat-content">
              <span className="stat-label">Org Revenue (10%)</span>
              <span className="stat-value">{isLoading ? '₹0' : formatCurrency(org)}</span>
            </div>
          </div>
          <div className="stat-card gradient-emerald">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <div className="stat-content">
              <span className="stat-label">Supervisor Payout (90%)</span>
              <span className="stat-value">{isLoading ? '₹0' : formatCurrency(sup)}</span>
            </div>
          </div>
          <div className="stat-card gradient-green">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            <div className="stat-content">
              <span className="stat-label">Total Transactions</span>
              <span className="stat-value">{transactions.length}</span>
            </div>
          </div>
        </div>

        <div className="records-section">
          <div className="section-header">
            <div className="section-title-group">
              <div className="section-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <line x1="2" y1="10" x2="22" y2="10" />
                </svg>
              </div>
              <div>
                <h3 className="section-title">All Payment Transactions</h3>
                <p className="section-subtitle">Complete record of farmer payments with 10% org / 90% supervisor split</p>
              </div>
            </div>
          </div>

          <div className="table-container">
            {isLoading ? (
              <div className="loading-state">Loading payment records...</div>
            ) : error ? (
              <div className="error-state">
                <div className="error-icon">⚠️</div>
                <h4>Failed to Load Records</h4>
                <p>{escapeHtml(error)}</p>
                <button className="retry-btn" onClick={retry}>Retry</button>
              </div>
            ) : transactions.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">💳</div>
                <h4>No Payment Records</h4>
                <p>When farmers make payments to supervisors, the transaction records will appear here.</p>
              </div>
            ) : (
              <table className="records-table">
                <thead>
                  <tr>
                    <th>Transaction ID</th>
                    <th>Farmer</th>
                    <th>Supervisor</th>
                    <th>Plan</th>
                    <th>Gross Amount</th>
                    <th>Org (10%)</th>
                    <th>Supervisor (90%)</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t) => {
                    const grossAmt = Number(t.grossAmount || t.amount || 0);
                    const orgAmt = Number(t.organizationAmount !== undefined ? t.organizationAmount : Math.round(grossAmt * 0.10 * 100) / 100);
                    const supAmt = grossAmt - orgAmt;
                    const isPaid = t.status === 'paid' || t.status === 'completed';
                    const txnId = t.txnId || `#${t.id}`;
                    const farmerName = t.farmerName || `Farmer #${t.farmerId}`;
                    const supervisorName = t.supervisorName || `Supervisor #${t.supervisorId}`;
                    const planTitle = t.planTitle || 'Supervision Plan';
                    const date = formatDate(t.paidAt || t.createdAt);

                    return (
                      <tr key={txnId}>
                        <td className="txn-id">{escapeHtml(String(txnId))}</td>
                        <td>{escapeHtml(farmerName)}</td>
                        <td>{escapeHtml(supervisorName)}</td>
                        <td>{escapeHtml(planTitle)}</td>
                        <td className="amount gross">{formatCurrency(grossAmt)}</td>
                        <td className="amount org">{formatCurrency(orgAmt)}</td>
                        <td className="amount sup">{formatCurrency(supAmt)}</td>
                        <td><span className={`status-badge ${isPaid ? 'paid' : 'pending'}`}>{isPaid ? 'Paid' : 'Pending'}</span></td>
                        <td className="date">{date}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
