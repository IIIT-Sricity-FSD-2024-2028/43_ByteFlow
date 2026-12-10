import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { Toast, useLogout, usePage } from '../../features/superAdmin/pages';
import { selectOverview, selectTransactions, selectUi, selectUsers } from '../../features/superAdmin/selectors';
import { fetchOverview } from '../../features/superAdmin/slices/overviewSlice';
import { fetchAllUsers } from '../../features/superAdmin/slices/usersSlice';
import { fetchTransactions } from '../../features/superAdmin/slices/transactionsSlice';
import { setConfirmLogout, togglePayments } from '../../features/superAdmin/slices/uiSlice';
import './SuperAdminDashboard.css';
import './superAdminShared.css';

const ADMIN_ROLE_KEYS = ['Superuser', 'TechnicalAdmin', 'SupervisorVerificationAdmin', 'OperationsAdmin', 'Admin', 'Admin1', 'Admin2', 'Admin3'];
const orgShare = (t, g) => Number(t.organizationAmount !== undefined ? t.organizationAmount : Math.round(g * 0.10 * 100) / 100);

// All data on this page is read with useSelector and loaded by thunks.
export default function SuperAdminDashboard() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const logout = useLogout();
  const stats = useSelector(selectOverview);
  const userState = useSelector(selectUsers);
  const txState = useSelector(selectTransactions);
  const { paymentsOpen, confirmLogout } = useSelector(selectUi);
  usePage('dashboard', (d) => {
    d(fetchOverview());
    d(fetchAllUsers());
  });

  const userName = user?.name || 'Admin';
  const users = userState.items;
  const ov = stats.data || {};
  const overview = stats.status === 'ready' || userState.status === 'ready' ? {
    totalUsers: users.length || ov.totalUsers || 0,
    totalFarmers: users.length ? users.filter((u) => u.role === 'Farmer').length : ov.usersByRole?.Farmer || 0,
    totalSupervisors: users.length ? users.filter((u) => u.role === 'Supervisor').length : ov.usersByRole?.Supervisor || 0,
    totalAdmins: users.length
      ? users.filter((u) => ADMIN_ROLE_KEYS.includes(u.role)).length
      : ADMIN_ROLE_KEYS.reduce((sum, key) => sum + (ov.usersByRole?.[key] || 0), 0),
    totalFarms: ov.totalFarms || 0,
    orgRevenue: ov.financials?.totalOrgShare || 0,
  } : null;

  const transactions = txState.items;
  const loadingPayments = txState.status === 'loading';
  const txError = txState.status === 'error' ? txState.error : null;
  // The old page never called its payments loader, so the card was always empty.
  function toggleCard() {
    if (!paymentsOpen && txState.status === 'idle') dispatch(fetchTransactions());
    dispatch(togglePayments());
  }

  function formatCurrency(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  }

  const gross = transactions.reduce((sum, t) => sum + Number(t.grossAmount || t.amount || 0), 0);
  const org = transactions.reduce((sum, t) => sum + orgShare(t, Number(t.grossAmount || t.amount || 0)), 0);
  const sup = transactions.reduce((sum, t) => {
    const g = Number(t.grossAmount || t.amount || 0);
    return sum + Number(t.supervisorAmount !== undefined ? t.supervisorAmount : Math.round((g - orgShare(t, g)) * 100) / 100);
  }, 0);

  const isExpanded = paymentsOpen;

  return (
    <div className="dashboard-wrapper sa-dashboard-page sa-page">
      <header className="main-header">
        <div className="header-left">
          <div className="logo">
            <svg viewBox="0 0 32 32" fill="none" width="40" height="40">
              <rect width="32" height="32" rx="6" fill="#266210" />
              <path d="M16 6L18.5 11L24 12L20 16L21 22L16 19L11 22L12 16L8 12L13.5 11L16 6Z" fill="white" />
            </svg>
          </div>
          <div className="header-title-group">
            <h1>Super Admin Dashboard</h1>
            <p id="welcomeMessage">Welcome back, {userName}</p>
          </div>
        </div>
        <div className="header-actions">
          <button className="sa-logout-btn" onClick={() => dispatch(setConfirmLogout(true))}>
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
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <div className="stat-content">
              <span className="stat-label">Total Users</span>
              <span className="stat-value">{overview?.totalUsers ?? '-'}</span>
            </div>
          </div>
          <div className="stat-card gradient-green">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            <div className="stat-content">
              <span className="stat-label">Total Farmers</span>
              <span className="stat-value">{overview?.totalFarmers ?? '-'}</span>
            </div>
          </div>
          <div className="stat-card gradient-green-light">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            <div className="stat-content">
              <span className="stat-label">Total Supervisors</span>
              <span className="stat-value">{overview?.totalSupervisors ?? '-'}</span>
            </div>
          </div>
          <div className="stat-card gradient-teal">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
            <div className="stat-content">
              <span className="stat-label">Org Revenue (10%)</span>
              <span className="stat-value">{formatCurrency(overview?.orgRevenue ?? 0)}</span>
            </div>
          </div>
          <div className="stat-card gradient-emerald">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
            <div className="stat-content">
              <span className="stat-label">Total Farms</span>
              <span className="stat-value">{overview?.totalFarms ?? '-'}</span>
            </div>
          </div>
          <div className="stat-card gradient-forest">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="8.5" cy="7" r="4" />
              <line x1="20" y1="8" x2="20" y2="14" />
              <line x1="23" y1="11" x2="17" y2="11" />
            </svg>
            <div className="stat-content">
              <span className="stat-label">Total Admins</span>
              <span className="stat-value">{overview?.totalAdmins ?? '-'}</span>
            </div>
          </div>
        </div>

<div className="action-cards-grid">
                  <Link to="/admin/support" className="action-card option-card">
            <div className="action-header">
              <div className="action-icon admin-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  <path d="M9 9h6M9 13h4" />
                </svg>
              </div>
              <div className="action-title-group">
                <h4 className="action-title">Support Management</h4>
                <p className="action-desc">Customer care agents, tickets, SLA and knowledge base</p>
              </div>
            </div>
            <button className="action-button primary-btn">Open Support Console</button>
          </Link>
          <Link to="/admin/super/accounts" className="action-card option-card">
            <div className="action-header">
              <div className="action-icon admin-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="8.5" cy="7" r="4" />
                  <line x1="20" y1="8" x2="20" y2="14" />
                  <line x1="23" y1="11" x2="17" y2="11" />
                </svg>
              </div>
              <div className="action-title-group">
                <h4 className="action-title">Admin Accounts</h4>
                <p className="action-desc">Manage admin accounts and roles</p>
              </div>
            </div>
            <button className="action-button primary-btn">Manage Admins</button>
          </Link>
          <Link to="/admin/super/users" className="action-card option-card">
            <div className="action-header">
              <div className="action-icon users-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div className="action-title-group">
                <h4 className="action-title">All Users</h4>
                <p className="action-desc">View and manage all platform users</p>
              </div>
            </div>
            <button className="action-button primary-btn">View Users</button>
          </Link>
          <Link to="/admin/super/permissions" className="action-card option-card">
            <div className="action-header">
              <div className="action-icon permissions-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
              <div className="action-title-group">
                <h4 className="action-title">Roles &amp; Permissions</h4>
                <p className="action-desc">View permission matrix and roles</p>
              </div>
            </div>
            <button className="action-button primary-btn">View Permissions</button>
          </Link>
          <Link to="/admin/super/ratings" className="action-card option-card">
            <div className="action-header">
              <div className="action-icon permissions-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              </div>
              <div className="action-title-group">
                <h4 className="action-title">Ratings &amp; Penalties</h4>
                <p className="action-desc">Configure thresholds, penalty amounts and audit</p>
              </div>
            </div>
            <button className="action-button primary-btn">Open Configuration</button>
          </Link>
          <Link to="/admin/super/audit" className="action-card option-card">
            <div className="action-header">
              <div className="action-icon audit-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
              </div>
              <div className="action-title-group">
                <h4 className="action-title">Audit Logs</h4>
                <p className="action-desc">View system audit trail and activity</p>
              </div>
            </div>
            <button className="action-button primary-btn">View Logs</button>
          </Link>
          <Link to="/admin/super/escalations" className="action-card option-card">
            <div className="action-header">
              <div className="action-icon escalations-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <div className="action-title-group">
                <h4 className="action-title">Escalations &amp; Reports</h4>
                <p className="action-desc">Review escalations and system reports</p>
              </div>
            </div>
            <button className="action-button primary-btn">View Escalations</button>
          </Link>
          <div className={`action-card option-card ${isExpanded ? 'expanded' : ''}`} onClick={toggleCard}>
            <div className="action-header">
              <div className="action-icon payment-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <line x1="2" y1="10" x2="22" y2="10" />
                </svg>
              </div>
              <div className="action-title-group">
                <h4 className="action-title">Farmer Payments</h4>
                <p className="action-desc">Revenue distribution &amp; transaction records</p>
              </div>
            </div>
            <button
              className="action-button primary-btn"
              style={{ background: isExpanded ? '#1B5E20' : '#266210' }}
              onClick={(e) => { e.stopPropagation(); navigate('/admin/super/payment-records'); }}
            >
              {isExpanded ? 'Close Payments' : 'View Payments'}
            </button>
            <div className="expand-icon" style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </div>
            <div className="collapsible-content" style={{ display: isExpanded ? 'block' : 'none' }}>
              {loadingPayments ? (
                <div className="loading-transactions">Loading payment transactions...</div>
              ) : txError ? (
                <div className="empty-transactions error-state">
                  <div className="empty-txn-icon">⚠️</div>
                  <h4>Could Not Load Transactions</h4>
                  <p>{txError}</p>
                  <button className="retry-btn" onClick={(e) => { e.stopPropagation(); dispatch(fetchTransactions()); }}>Retry Loading</button>
                </div>
              ) : transactions.length === 0 ? (
                <div className="empty-transactions">
                  <div className="empty-txn-icon">💳</div>
                  <h4>No Transactions Yet</h4>
                  <p>When farmers select supervisors and make payments, the transactions with 10% organization revenue and 90% supervisor payout will appear here in real time.</p>
                </div>
              ) : (
                <div className="transactions-list">
                  {transactions.map((t) => {
                    const g = Number(t.grossAmount || t.amount || 0);
                    const o = Number(t.organizationAmount !== undefined ? t.organizationAmount : Math.round(g * 0.10 * 100) / 100);
                    const s = Number(t.supervisorAmount !== undefined ? t.supervisorAmount : Math.round((g - o) * 100) / 100);
                    const isPaid = t.status === 'paid' || t.status === 'completed';
                    const dateStr = t.paidAt || t.createdAt || '';
                    const formattedDate = dateStr ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Recent';
                    const txnIdentifier = t.txnId || t.id;

                    return (
                      <div
                        key={txnIdentifier}
                        className="transaction-card-row"
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(`/admin/super/transaction-details?id=${encodeURIComponent(String(txnIdentifier))}`)}
                        title="Click to view detailed transaction breakdown"
                      >
                        <div className="txn-party-col">
                          <div className="txn-route">
                            <span className="farmer-pill">👨‍🌾 {(t.farmerName || `Farmer #${t.farmerId}`)}</span>
                            <span className="arrow-sep">→</span>
                            <span className="supervisor-pill">👨‍💼 {(t.supervisorName || `Supervisor #${t.supervisorId}`)}</span>
                          </div>
                          <div className="txn-plan-sub">{(t.planTitle || 'Supervision Plan')} • {formattedDate}</div>
                        </div>

                        <div className="txn-financials-col">
                          <div className="txn-gross-label">
                            <span>Gross Amount:</span>
                            <strong>₹{g.toLocaleString('en-IN')}</strong>
                          </div>
                          <div className="txn-split-badges">
                            <span className="split-badge org-badge" title="10% Organization share">Org (10%): ₹{o.toLocaleString('en-IN')}</span>
                            <span className="split-badge sup-badge" title="90% Supervisor payout">Supervisor (90%): ₹{s.toLocaleString('en-IN')}</span>
                          </div>
                        </div>

                        <div className="txn-ref-col">
                          <div className="txn-id-pill" title="Transaction ID">
                            <span className="txn-id-label">ID:</span>
                            <span className="txn-id-code">{(t.txnId || `#${t.id}`)}</span>
                          </div>
                          <span className={`txn-status-badge ${isPaid ? 'paid' : 'pending'}`}>
                            {isPaid ? '✓ Paid' : '⏳ Pending'}
                          </span>
                        </div>

                        <div className="txn-action-arrow">
                          <span className="details-cta-label">Details</span>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="9 18 15 12 9 6" />
                          </svg>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="payments-summary-row" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid rgba(0,0,0,0.1)' }}>
                <span className="summary-pill">Gross: <strong>{formatCurrency(gross)}</strong></span>
                <span className="summary-pill org">Org (10%): <strong>{formatCurrency(org)}</strong></span>
                <span className="summary-pill" style={{ color: '#059669' }}>Supervisor (90%): <strong>{formatCurrency(sup)}</strong></span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="main-footer">
        <p>© 2024 FarmOps. All rights reserved.</p>
      </footer>

      <div id="logoutModal" className={`modal-overlay ${confirmLogout ? 'active' : ''}`}>
        <div className="modal-content">
          <div className="modal-icon">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </div>
          <h3 className="modal-title">Logout</h3>
          <p className="modal-desc">Are you sure you want to logout from your account?</p>
          <div className="modal-actions">
            <button className="modal-btn modal-btn-cancel" id="cancelLogout" onClick={() => dispatch(setConfirmLogout(false))}>Cancel</button>
            <button className="modal-btn modal-btn-confirm" id="confirmLogout" onClick={logout}>Logout</button>
          </div>
        </div>
      </div>
      <Toast />
    </div>
  );
}
