import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import './SuperAdminTransactionDetails.css';
import './superAdminShared.css';

export default function SuperAdminTransactionDetails() {
  const [searchParams] = useSearchParams();
  const txnId = searchParams.get('id');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [txnStatus, setTxnStatus] = useState({ paid: false, label: 'Loading...' });

  useEffect(() => {
    if (!txnId) {
      setError('Transaction Not Specified');
      setTxnStatus({ paid: false, label: 'Transaction Not Specified' });
      setLoading(false);
      return;
    }

    loadTransaction(txnId);
  }, [txnId]);

  async function loadTransaction(id) {
    setLoading(true);
    setError(null);

    try {
      let transaction = null;

      try {
        const res = await fetch(`/api/payments/transactions/${id}`, { headers: getAuthHeaders() });
        if (res.ok) {
          const json = await res.json();
          transaction = (json.data || json) || null;
        }
      } catch (e) {
        console.warn('Primary fetch failed:', e);
      }

      if (!transaction) {
        // Fallback: search within all transactions
        try {
          const allRes = await fetch('/api/payments/transactions', { headers: getAuthHeaders() });
          if (allRes.ok) {
            const json = await allRes.json();
            const all = (json.data || json) || [];
            transaction = all.find((t) => String(t.id) === String(id) || String(t.txnId).toLowerCase() === String(id).toLowerCase());
          }
        } catch (e) {
          console.warn('Fallback fetch failed:', e);
        }
      }

      if (!transaction) {
        setError(`No payment record matching "${id}" was found in the system.`);
        setTxnStatus({ paid: false, label: 'Transaction Not Found' });
        setLoading(false);
        return;
      }

      setData(transaction);
      const gross = Number(transaction.grossAmount || transaction.amount || 0);
      const org = Number(transaction.organizationAmount !== undefined ? transaction.organizationAmount : Math.round(gross * 0.10 * 100) / 100);
      const sup = Number(transaction.supervisorAmount !== undefined ? transaction.supervisorAmount : Math.round((gross - org) * 100) / 100);
      const isPaid = transaction.status === 'paid' || transaction.status === 'completed';
      const dateStr = transaction.paidAt || transaction.createdAt || '';
      const formattedDate = dateStr ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent';

      setTxnStatus({
        paid: isPaid,
        label: isPaid ? '✓ Completed' : '⏳ Pending',
      });

      // We store breakout in data for template usage
      transaction.__computed = { gross, org, sup, formattedDate };
    } catch (err) {
      console.error('Failed to load transaction details:', err);
      setError(err.message || 'The requested transaction was not found.');
      setTxnStatus({ paid: false, label: 'Error' });
    } finally {
      setLoading(false);
    }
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

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  const { gross, org, sup, formattedDate } = (data && data.__computed) || { gross: 0, org: 0, sup: 0, formattedDate: 'Recent' };
  const isPaid = txnStatus.paid;

  return (
    <div className="transaction-details-wrapper sa-transaction-details-page sa-page">
      <header className="main-header">
        <div className="header-left">
          <Link to="/admin/super/payment-records" className="back-btn" title="Back to Dashboard">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
            <h1>Transaction Details</h1>
            <p id="headerTxnId">{txnId ? `Transaction Ref: ${escapeHtml(txnId)}` : 'Loading transaction...'}</p>
          </div>
        </div>
        <div className="header-actions">
          <span className={`status-pill ${isPaid ? 'paid' : 'pending'}`}>{txnStatus.label}</span>
        </div>
      </header>

      <main className="main-content" id="transactionContent">
        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <p>Loading transaction details from backend...</p>
          </div>
        ) : error ? (
          <div className="error-container">
            <div className="error-icon">⚠️</div>
            <h2>{escapeHtml(error)}</h2>
            <p>{escapeHtml(error)}</p>
            <button className="back-btn-primary" onClick={() => window.location.href = '/admin/super/payment-records'}>← Back to Dashboard</button>
          </div>
        ) : !data ? null : (
          <div className="transaction-details-grid">
            {/* Financial Distribution Breakdown */}
            <div className="card transaction-summary-card">
              <div className="card-header">
                <div className="card-title-group">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#266210" strokeWidth="2">
                    <rect x="2" y="5" width="20" height="14" rx="2" />
                    <line x1="2" y1="10" x2="22" y2="10" />
                  </svg>
                  <h2>Financial Distribution Breakdown</h2>
                </div>
                <span className={`status-badge ${isPaid ? 'paid' : 'pending'}`}>
                  {isPaid ? '✓ Verified Payment' : '⏳ Pending'}
                </span>
              </div>

              <div className="card-body">
                <div className="gross-banner">
                  <div className="gross-label">Gross Farmer Payment (100%)</div>
                  <div className="gross-val">₹{gross.toLocaleString('en-IN')}</div>
                </div>

                <div className="distribution-columns">
                  <div className="dist-card org-share-card">
                    <div className="dist-header">
                      <span className="dist-icon">🏛️</span>
                      <div>
                        <span className="dist-title">Organization Credit (10%)</span>
                        <span className="dist-subtitle">Platform revenue share</span>
                      </div>
                    </div>
                    <div className="dist-amount text-org">₹{org.toLocaleString('en-IN')}</div>
                    <p className="dist-note">Credited according to the organization's standard 10% payment rule.</p>
                  </div>

                  <div className="dist-card sup-share-card">
                    <div className="dist-header">
                      <span className="dist-icon">👨‍💼</span>
                      <div>
                        <span className="dist-title">Supervisor Payout (90%)</span>
                        <span className="dist-subtitle">Service provider compensation</span>
                      </div>
                    </div>
                    <div className="dist-amount text-sup">₹{sup.toLocaleString('en-IN')}</div>
                    <p className="dist-note">Transferred / credited directly to supervisor's account balance.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Transaction Metadata & Party Details */}
            <div className="card transaction-info-card">
              <div className="card-header">
                <div className="card-title-group">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#266210" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  <h2>Transaction Details</h2>
                </div>
              </div>

              <div className="card-body">
                <div className="details-table">
                  <div className="detail-row">
                    <span className="row-label">Transaction ID</span>
                    <span className="row-value font-mono">{escapeHtml(data.txnId || `#${data.id}`)}</span>
                  </div>

                  <div className="detail-row">
                    <span className="row-label">Farmer / Partner</span>
                    <span className="row-value font-bold">
                      {escapeHtml(data.farmerName || `Farmer #${data.farmerId}`)}
                      <span className="id-tag">ID: #{data.farmerId}</span>
                    </span>
                  </div>

                  {data.farmerEmail ? (
                    <div className="detail-row">
                      <span className="row-label">Farmer Email</span>
                      <span className="row-value">{escapeHtml(data.farmerEmail)}</span>
                    </div>
                  ) : null}

                  <div className="detail-row">
                    <span className="row-label">Supervisor</span>
                    <span className="row-value font-bold text-sup-name">
                      {escapeHtml(data.supervisorName || `Supervisor #${data.supervisorId}`)}
                      <span className="id-tag">ID: #{data.supervisorId}</span>
                    </span>
                  </div>

                  {data.supervisorEmail ? (
                    <div className="detail-row">
                      <span className="row-label">Supervisor Email</span>
                      <span className="row-value">{escapeHtml(data.supervisorEmail)}</span>
                    </div>
                  ) : null}

                  <div className="detail-row">
                    <span className="row-label">Supervision Plan</span>
                    <span className="row-value">{escapeHtml(data.planTitle || 'Supervision Plan')}</span>
                  </div>

                  <div className="detail-row">
                    <span className="row-label">Gross Amount</span>
                    <span className="row-value font-bold">₹{gross.toLocaleString('en-IN')}</span>
                  </div>

                  <div className="detail-row">
                    <span className="row-label">Supervisor Amount (90%)</span>
                    <span className="row-value text-green font-bold">₹{sup.toLocaleString('en-IN')}</span>
                  </div>

                  <div className="detail-row">
                    <span className="row-label">Organization Amount (10%)</span>
                    <span className="row-value text-green font-bold">₹{org.toLocaleString('en-IN')}</span>
                  </div>

                  <div className="detail-row">
                    <span className="row-label">Payment Status</span>
                    <span className={`row-value ${isPaid ? 'text-green' : 'text-amber'} font-bold`}>
                      {isPaid ? 'Completed' : 'Pending'}
                    </span>
                  </div>

                  <div className="detail-row">
                    <span className="row-label">Payment Date</span>
                    <span className="row-value">{escapeHtml(formattedDate)}</span>
                  </div>

                  <div className="detail-row">
                    <span className="row-label">Currency</span>
                    <span className="row-value">{escapeHtml(data.currency || 'INR')} (₹)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="main-footer">
        <p>© 2024 FarmOps. All rights reserved.</p>
      </footer>
    </div>
  );
}
