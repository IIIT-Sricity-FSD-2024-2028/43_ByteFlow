import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { dashboardCleared, ticketClosed } from '../../features/verificationAdmin/lifecycle';
import { refreshActiveSection, useSection } from '../../features/verificationAdmin/sections';
import {
  selectAuditLogs,
  selectSupervisors,
  selectTicketAttachments,
  selectTicketMessages,
  selectTickets,
  selectUi,
  selectVerifications,
} from '../../features/verificationAdmin/selectors';
import {
  closeVerification,
  fetchVerification,
  processVerification,
} from '../../features/verificationAdmin/slices/verificationsSlice';
import { approveSupervisor, rejectSupervisor } from '../../features/verificationAdmin/slices/supervisorsSlice';
import { openTicket } from '../../features/verificationAdmin/slices/ticketsSlice';
import { fetchTicketDetail, sendTicketResponse } from '../../features/verificationAdmin/slices/ticketMessagesSlice';
import { downloadTicketAttachment } from '../../features/verificationAdmin/slices/ticketAttachmentsSlice';
import {
  dashboardOpened,
  setApprovalTarget,
  setFilter,
  setPreviewDoc,
  setPreviewUrl,
  setRejectReason,
  setRejectTarget,
  setResponseAction,
  setResponseError,
  setResponseText,
  setSection,
  setSuccessMessage,
} from '../../features/verificationAdmin/slices/uiSlice';
import './VerificationAdminDashboard.css';

// All data on this screen is read with useSelector and changed with dispatch.
export default function VerificationAdminDashboard() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, signOut } = useAuth();
  const { section, approvalTarget, rejectTarget, rejectReason, previewDoc, successMessage } =
    useSelector(selectUi);
  const selectedVerification = useSelector(selectVerifications).current;
  const selectedTicket = useSelector(selectTickets).current;

  useEffect(() => {
    dispatch(dashboardOpened());
    return () => {
      dispatch(dashboardCleared());
    };
  }, [dispatch]);

  const tabs = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'queue', label: 'All Requests' },
    { id: 'supervisors', label: 'Supervisors' },
    { id: 'history', label: 'History' },
    { id: 'support', label: 'Customer Care' },
  ];

  function logout() {
    signOut();
    navigate('/select-role', { replace: true });
  }

  // Open detail modal by fetching fresh data from backend
  async function handleReview(id) {
    const result = await dispatch(fetchVerification(id));
    if (result.error) alert('Unable to load verification details. Please check the network.');
  }

  // Supervisor rows carry userId/verificationId but no record `id`; queue
  // rows carry the verification record `id`. Send each to its own thunk.
  const isSupervisorRow = (target) => Boolean(target.userId) && !target.id;

  async function confirmApprove() {
    const result = await dispatch(
      isSupervisorRow(approvalTarget)
        ? approveSupervisor(approvalTarget.userId)
        : processVerification({ id: approvalTarget.id, action: 'APPROVED' }),
    );
    if (result.error) {
      alert(result.payload || 'Failed to approve supervisor.');
      return;
    }
    dispatch(setApprovalTarget(null));
    dispatch(setSuccessMessage('Supervisor verification request has been successfully approved.'));
    dispatch(refreshActiveSection());
  }

  async function confirmReject() {
    const rejectionReason = rejectReason.trim();
    if (!rejectionReason) {
      alert('Please provide a reason for rejection.');
      return;
    }
    const result = await dispatch(
      isSupervisorRow(rejectTarget)
        ? rejectSupervisor({ userId: rejectTarget.userId, rejectionReason })
        : processVerification({ id: rejectTarget.id, action: 'REJECTED', rejectionReason }),
    );
    if (result.error) {
      alert(result.payload || 'Failed to reject supervisor.');
      return;
    }
    dispatch(setRejectTarget(null));
    alert('Supervisor verification has been rejected.');
    dispatch(refreshActiveSection());
  }

  async function handleRequestInfo(id) {
    const infoRequestReason = prompt('Please specify what additional information is required:');
    if (!infoRequestReason) return;
    const result = await dispatch(processVerification({ id, action: 'REQUEST_INFO', infoRequestReason }));
    if (result.error) {
      alert(result.payload || 'Failed to request info.');
      return;
    }
    alert('Request for additional information sent.');
    dispatch(refreshActiveSection());
  }

  function handleViewDoc(doc) {
    if (!doc || !doc.url) {
      alert('No document URL available for this file.');
      return;
    }
    dispatch(setPreviewDoc(doc));
  }

  return (
    <div className="va-root verification-admin-page">
      <header className="va-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <svg width="32" height="32" viewBox="0 0 56 56" fill="none">
            <rect width="56" height="56" rx="12" fill="#DCFCE7" />
            <path
              d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10"
              stroke="#008236"
              strokeWidth="2.67"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <h1 className="va-header-title">{user?.name || 'Verification Admin'}</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span className="va-role-badge">Verification Admin</span>
          <button className="va-logout-btn" onClick={logout}>Logout</button>
        </div>
      </header>

      <nav className="va-nav-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={`va-nav-tab ${section === t.id ? 'active' : ''}`}
            onClick={() => dispatch(setSection(t.id))}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="va-container">
        {section === 'dashboard' && <DashboardSection onReview={handleReview} />}
        {section === 'queue' && <QueueSection onReview={handleReview} />}
        {section === 'supervisors' && <SupervisorsSection />}
        {section === 'history' && <HistorySection />}
        {section === 'support' && <CustomerCareSection />}
      </div>

      {/* Detail Review Modal */}
      {selectedVerification && (
        <VerificationDetailModal
          onRequestInfo={() => handleRequestInfo(selectedVerification.id)}
          onViewDoc={handleViewDoc}
        />
      )}

      {/* Customer Care Ticket Review & Respond Modal */}
      {selectedTicket && <SupportTicketDetailModal key={selectedTicket.id} />}

      {/* User Submitted Document Preview Lightbox Modal */}
      {previewDoc && <DocumentPreviewModal />}

      {/* Approval Confirmation Modal */}
      {approvalTarget && <ApprovalModal onConfirm={confirmApprove} />}

      {/* Reject Modal */}
      {rejectTarget && <RejectModal onConfirm={confirmReject} />}

      {/* Success Modal */}
      {successMessage && <SuccessModal />}
    </div>
  );
}

// ===================== 1. Dashboard Section =====================

function DashboardSection({ onReview }) {
  const { user } = useAuth();
  const { items, stats, status, error, refreshing, lastUpdated } = useSelector(selectVerifications);
  const refresh = useSection('dashboard');

  // This is the *pending* queue: approved and rejected requests belong
  // in All Requests / History, not here. Newest first.
  const queue = items
    .filter((item) => normalizeStatus(item.status) === 'pending')
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

  if (status === 'idle' || status === 'loading') return <div className="va-section active">{loadingText('Loading dashboard...')}</div>;

  return (
    <div id="section-dashboard" className="va-section active">
      <div className="va-welcome-card">
        <h2 id="welcomeTitle">Welcome, {user?.name || 'Verification Admin'}</h2>
        <p>Review and verify incoming agricultural supervisor applications & documents</p>
      </div>

      <div className="va-stats-grid">
        <StatCard label="Total Requests" value={stats?.totalVerifications || 0} />
        <StatCard label="Approved" value={stats?.totalApproved || 0} success />
        <StatCard label="Pending" value={stats?.pending || 0} warning />
        <StatCard label="Rejected" value={stats?.totalRejected || 0} danger />
      </div>

      <div className="va-card">
        <LoadError message={error} />
        <div className="va-card-header">
          <h2>Pending Verification Queue</h2>
          <div className="va-refresh-group">
            <LastUpdated at={lastUpdated} />
            <button
              className={`va-btn-refresh ${refreshing ? 'spinning' : ''}`}
              onClick={refresh}
              title="Refresh queue"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>
        <div id="dashboardQueue">
          {queue.length === 0 ? (
            <div className="va-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ width: 64, height: 64, opacity: 0.5, marginBottom: 16 }}>
                <path d="M9 12l2 2 4-4" />
                <circle cx="12" cy="12" r="10" />
              </svg>
              <p>No pending verifications</p>
              <p style={{ fontSize: 14, marginTop: 8 }}>All verification requests have been processed.</p>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email/Phone</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Submitted Date & Time</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {queue.slice(0, 10).map((item) => (
                  <tr key={item.id}>
                    <td><strong>{escapeHtml(getDisplayName(item))}</strong></td>
                    <td>{escapeHtml(item.email || item.user?.email || item.phone || item.user?.phone || 'N/A')}</td>
                    <td><span className="va-badge">{item.type || 'supervisor'}</span></td>
                    <td><span className={`va-badge ${normalizeStatus(item.status)}`}>{normalizeStatus(item.status)}</span></td>
                    <td>{formatDateTime(item.createdAt)}</td>
                    <td>
                      <button className="va-btn va-btn-approve" onClick={() => onReview(item.id)}>
                        Review & Documents
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ===================== 2. Queue Section (All Requests) =====================

function QueueSection({ onReview }) {
  const dispatch = useDispatch();
  const { items: rawQueue, status, error, refreshing, lastUpdated } = useSelector(selectVerifications);
  const { search: searchTerm, type: typeFilter, status: statusFilter, sort: sortBy } =
    useSelector(selectUi).filters.queue;
  const refresh = useSection('queue');
  const changeFilter = (name, value) => dispatch(setFilter({ section: 'queue', name, value }));

  // Filter & Sort
  const processedQueue = rawQueue
    .filter((item) => {
      const name = getDisplayName(item).toLowerCase();
      const email = (item.email || item.user?.email || '').toLowerCase();
      const phone = (item.phone || item.user?.phone || '').toLowerCase();
      const search = searchTerm.toLowerCase().trim();
      const matchSearch = !search || name.includes(search) || email.includes(search) || phone.includes(search);
      const matchType = !typeFilter || (item.type || 'supervisor') === typeFilter;
      const matchStatus = !statusFilter || normalizeStatus(item.status) === statusFilter;
      return matchSearch && matchType && matchStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'recent') {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
      }
      return 0;
    });

  if (status === 'idle' || status === 'loading') return <div className="va-section active">{loadingText('Loading requests queue...')}</div>;

  return (
    <div id="section-queue" className="va-section active">
      <div className="va-card">
        <LoadError message={error} />
        <div className="va-card-header">
          <h2>All Verification Requests</h2>
          <div className="va-refresh-group">
            <LastUpdated at={lastUpdated} />
            <button
              className={`va-btn-refresh ${refreshing ? 'spinning' : ''}`}
              onClick={refresh}
              title="Refresh requests"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="va-filters" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <input
            type="text"
            className="va-search-input"
            placeholder="Search by name, email, phone..."
            value={searchTerm}
            onChange={(e) => changeFilter('search', e.target.value)}
            style={{ minWidth: 260 }}
          />

          <select
            className="va-filter-select"
            value={typeFilter}
            onChange={(e) => changeFilter('type', e.target.value)}
          >
            <option value="">All Types</option>
            <option value="supervisor">Supervisor Verification</option>
            <option value="certification">Certification</option>
            <option value="document">Document Review</option>
          </select>

          <select
            className="va-filter-select"
            value={statusFilter}
            onChange={(e) => changeFilter('status', e.target.value)}
          >
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>

          {/* Sort Option (Recent Data default) */}
          <select
            className="va-filter-select"
            value={sortBy}
            onChange={(e) => changeFilter('sort', e.target.value)}
            style={{ fontWeight: 600, color: '#15803D', borderColor: '#86EFAC' }}
          >
            <option value="recent">Sort: Most Recent (Newest First)</option>
            <option value="oldest">Sort: Oldest First</option>
          </select>

          <span style={{ marginLeft: 'auto', fontSize: 13, color: '#6B7280' }}>
            Showing <strong>{processedQueue.length}</strong> of {rawQueue.length} requests
          </span>
        </div>

        <div className="va-table-container" id="queueList">
          {processedQueue.length === 0 ? (
            <div className="va-empty-state"><p>No verification requests match your filter.</p></div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email/Phone</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Submitted Date & Time</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {processedQueue.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{escapeHtml(getDisplayName(item))}</strong></td>
                    <td>{escapeHtml(item.email || item.user?.email || item.phone || item.user?.phone || 'N/A')}</td>
                    <td><span className="va-badge">{item.type || 'supervisor'}</span></td>
                    <td><span className={`va-badge ${normalizeStatus(item.status)}`}>{normalizeStatus(item.status)}</span></td>
                    <td>{formatDateTime(item.createdAt)}</td>
                    <td>
                      <button className="va-btn va-btn-approve" onClick={() => onReview(item.id)}>
                        Review & Documents
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ===================== 3. Supervisors Section =====================

function SupervisorsSection() {
  const dispatch = useDispatch();
  const { items: supervisors, status, error, refreshing, lastUpdated } = useSelector(selectSupervisors);
  const { search: searchTerm, status: statusFilter, sort: sortBy } = useSelector(selectUi).filters.supervisors;
  const refresh = useSection('supervisors');
  const changeFilter = (name, value) => dispatch(setFilter({ section: 'supervisors', name, value }));

  const filtered = supervisors
    .filter((s) => {
      const approvalState = s.approvalState || normalizeStatus(s.status);
      const matchStatus = !statusFilter || approvalState === statusFilter;
      const search = searchTerm.toLowerCase().trim();
      const name = getDisplayName(s).toLowerCase();
      const email = (s.email || s.user?.email || '').toLowerCase();
      const phone = (s.phone || s.user?.phone || '').toLowerCase();
      const matchSearch = !search || name.includes(search) || email.includes(search) || phone.includes(search);
      return matchStatus && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'recent') {
        return new Date(b.createdAt || b.user?.createdAt || 0).getTime() - new Date(a.createdAt || a.user?.createdAt || 0).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt || a.user?.createdAt || 0).getTime() - new Date(b.createdAt || b.user?.createdAt || 0).getTime();
      }
      return 0;
    });

  if (status === 'idle' || status === 'loading') return <div className="va-section active">{loadingText('Loading supervisors...')}</div>;

  return (
    <div id="section-supervisors" className="va-section active">
      <div className="va-card">
        <LoadError message={error} />
        <div className="va-card-header">
          <h2>All Supervisors</h2>
          <div className="va-refresh-group">
            <LastUpdated at={lastUpdated} />
            <button
              className={`va-btn-refresh ${refreshing ? 'spinning' : ''}`}
              onClick={refresh}
              title="Refresh supervisors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="va-filters" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <input
            type="text"
            className="va-search-input"
            placeholder="Search supervisors..."
            value={searchTerm}
            onChange={(e) => changeFilter('search', e.target.value)}
            style={{ minWidth: 260 }}
          />

          <select
            className="va-filter-select"
            value={statusFilter}
            onChange={(e) => changeFilter('status', e.target.value)}
          >
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            className="va-filter-select"
            value={sortBy}
            onChange={(e) => changeFilter('sort', e.target.value)}
            style={{ fontWeight: 600, color: '#15803D', borderColor: '#86EFAC' }}
          >
            <option value="recent">Sort: Most Recent</option>
            <option value="oldest">Sort: Oldest First</option>
          </select>
        </div>

        <div className="va-table-container" id="supervisorsList">
          {filtered.length === 0 ? (
            <div className="va-empty-state"><p>No supervisors found.</p></div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const approvalState = s.approvalState || normalizeStatus(s.status);
                  const isPending = approvalState === 'pending';
                  return (
                    <tr key={s.userId || s.id}>
                      <td><strong>{escapeHtml(getDisplayName(s))}</strong></td>
                      <td>{escapeHtml(s.email || s.user?.email || 'N/A')}</td>
                      <td>{escapeHtml(s.phone || s.user?.phone || 'N/A')}</td>
                      <td><span className={`va-badge ${approvalState}`}>{approvalState}</span></td>
                      <td>
                        {isPending ? (
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button className="va-btn va-btn-approve" onClick={() => dispatch(setApprovalTarget(s))}>Approve</button>
                            <button className="va-btn va-btn-reject" onClick={() => dispatch(setRejectTarget(s))}>Reject</button>
                          </div>
                        ) : (
                          <span style={{ color: '#6B7280', fontSize: 13 }}>Processed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ===================== 4. History Dashboard Section (Dynamic Logs & Sorting) =====================

function HistorySection() {
  const dispatch = useDispatch();
  const { items: history, status, error, refreshing, lastUpdated } = useSelector(selectAuditLogs);
  const { search: searchTerm, action: actionFilter, sort: sortBy } = useSelector(selectUi).filters.history;
  const refresh = useSection('history');
  const changeFilter = (name, value) => dispatch(setFilter({ section: 'history', name, value }));

  // Filter and Sort history logs
  const processedHistory = history
    .filter((h) => {
      const matchAction = !actionFilter || (h.action || '').toUpperCase() === actionFilter.toUpperCase();
      const search = searchTerm.toLowerCase().trim();
      const supervisor = (h.userName || '').toLowerCase();
      const email = (h.userEmail || '').toLowerCase();
      const admin = (h.performedByName || '').toLowerCase();
      const details = (h.details || '').toLowerCase();
      const matchSearch =
        !search ||
        supervisor.includes(search) ||
        email.includes(search) ||
        admin.includes(search) ||
        details.includes(search);
      return matchAction && matchSearch;
    })
    .sort((a, b) => {
      const timeA = new Date(a.timestamp || 0).getTime();
      const timeB = new Date(b.timestamp || 0).getTime();
      if (sortBy === 'recent') {
        return timeB - timeA; // Newest first
      }
      if (sortBy === 'oldest') {
        return timeA - timeB; // Oldest first
      }
      return 0;
    });

  if (status === 'idle' || status === 'loading') return <div className="va-section active">{loadingText('Loading verification history logs...')}</div>;

  return (
    <div id="section-history" className="va-section active">
      <div className="va-card">
        <LoadError message={error} />
        <div className="va-card-header">
          <h2>Verification History &amp; Audit Logs</h2>
          <div className="va-refresh-group">
            <LastUpdated at={lastUpdated} />
            <button
              className={`va-btn-refresh ${refreshing ? 'spinning' : ''}`}
              onClick={refresh}
              title="Refresh history logs"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="va-filters" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <input
            type="text"
            className="va-search-input"
            placeholder="Search by supervisor, email, admin, details..."
            value={searchTerm}
            onChange={(e) => changeFilter('search', e.target.value)}
            style={{ minWidth: 280 }}
          />

          <select
            className="va-filter-select"
            value={actionFilter}
            onChange={(e) => changeFilter('action', e.target.value)}
          >
            <option value="">All Actions</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="SUPERVISOR_APPROVED">Supervisor Approved</option>
            <option value="SUPERVISOR_REJECTED">Supervisor Rejected</option>
            <option value="REQUEST_INFO">Requested Info</option>
          </select>

          {/* Sort Option for History Dashboard (Recent data default) */}
          <select
            className="va-filter-select"
            value={sortBy}
            onChange={(e) => changeFilter('sort', e.target.value)}
            style={{ fontWeight: 600, color: '#15803D', borderColor: '#86EFAC' }}
          >
            <option value="recent">Sort: Most Recent (Newest First)</option>
            <option value="oldest">Sort: Oldest First</option>
          </select>

          <span style={{ marginLeft: 'auto', fontSize: 13, color: '#6B7280' }}>
            Showing <strong>{processedHistory.length}</strong> of {history.length} log entries
          </span>
        </div>

        <div className="va-table-container" id="historyList">
          {processedHistory.length === 0 ? (
            <div className="va-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ width: 48, height: 48, opacity: 0.5, marginBottom: 12 }}>
                <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p>No verification history logs found</p>
              <p style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>Audit logs are recorded automatically as verifications are processed.</p>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Supervisor</th>
                  <th>Email</th>
                  <th>Action</th>
                  <th>Processed By</th>
                  <th>Date &amp; Time</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {processedHistory.map((h, i) => (
                  <tr key={h.id || `${h.timestamp}-${i}`}>
                    <td><strong>{escapeHtml(h.userName || 'N/A')}</strong></td>
                    <td>{escapeHtml(h.userEmail || 'N/A')}</td>
                    <td><span className={`va-badge ${normalizeStatus(h.action || 'pending')}`}>{h.action || 'N/A'}</span></td>
                    <td>{escapeHtml(h.performedByName || 'System')}</td>
                    <td>{formatDateTime(h.timestamp)}</td>
                    <td style={{ maxWidth: 280, wordBreak: 'break-word' }}>{escapeHtml(h.details || '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ===================== 5. Verification Detail & Documents Modal =====================

function VerificationDetailModal({ onRequestInfo, onViewDoc }) {
  const dispatch = useDispatch();
  const v = useSelector(selectVerifications).current;
  const { saving } = useSelector(selectUi);
  const onClose = () => dispatch(closeVerification());
  const onApprove = () => dispatch(setApprovalTarget(v));
  const onReject = () => dispatch(setRejectTarget(v));
  const status = normalizeStatus(v.status);
  const isPending = status === 'pending';

  const documents = Array.isArray(v.documents) ? v.documents : [];
  const certs = Array.isArray(v.certifications) ? v.certifications : [];
  const edu = v.education || {};
  const exp = v.experience || {};

  return (
    <div id="vaDetailModal" className="va-detail-modal" style={{ display: 'flex' }}>
      <div className="va-detail-content">
        <div className="va-detail-header">
          <h2 id="vaModalTitle">Supervisor Verification Details #{v.id}</h2>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: 26, cursor: 'pointer', color: '#6B7280' }}
            title="Close"
          >
            &times;
          </button>
        </div>

        <div id="vaModalBody">
          {v.status === 'REJECTED' && v.rejectionReason && (
            <div className="va-status-reason">
              <div className="va-status-reason-label">Rejection Reason</div>
              <div className="va-status-reason-text">{escapeHtml(v.rejectionReason)}</div>
            </div>
          )}

          {/* Basic Information */}
          <div className="va-modal-section">
            <div className="va-modal-section-title">Basic Information</div>
            <div className="va-detail-grid">
              <div className="va-detail-grid-item">
                <span className="va-detail-label">Full Name</span>
                <span className="va-detail-value"><strong>{escapeHtml(getDisplayName(v))}</strong></span>
              </div>
              <div className="va-detail-grid-item">
                <span className="va-detail-label">Email</span>
                <span className="va-detail-value">{escapeHtml(v.email || v.user?.email || 'N/A')}</span>
              </div>
              <div className="va-detail-grid-item">
                <span className="va-detail-label">Phone</span>
                <span className="va-detail-value">{escapeHtml(v.phone || v.user?.phone || 'N/A')}</span>
              </div>
              <div className="va-detail-grid-item">
                <span className="va-detail-label">Current Status</span>
                <span className="va-detail-value">
                  <span className={`va-badge ${status}`}>{status}</span>
                </span>
              </div>
              <div className="va-detail-grid-item">
                <span className="va-detail-label">Submitted Date &amp; Time</span>
                <span className="va-detail-value">{formatDateTime(v.createdAt)}</span>
              </div>
              <div className="va-detail-grid-item">
                <span className="va-detail-label">Last Updated</span>
                <span className="va-detail-value">{formatDateTime(v.updatedAt)}</span>
              </div>
            </div>
          </div>

          {/* User Submitted Documents (Crucial Feature) */}
          <div className="va-modal-section">
            <div className="va-modal-section-title" style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>User Submitted Documents ({documents.length})</span>
              <span style={{ fontSize: 12, fontWeight: 'normal', color: '#15803D' }}>Click "View Document" to inspect</span>
            </div>

            {documents.length === 0 ? (
              <p style={{ color: '#6B7280', fontSize: 13, fontStyle: 'italic', padding: '8px 0' }}>
                No verification documents submitted.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {documents.map((doc, idx) => (
                  <div className="va-doc-card" key={idx} style={{ background: '#F0FDF4', borderColor: '#BBF7D0' }}>
                    <div className="va-doc-card-header">
                      <span className="va-doc-type" style={{ background: '#DCFCE7', color: '#15803D' }}>
                        {escapeHtml(doc.typeLabel || doc.type || 'Identity Proof / Land Record')}
                      </span>
                      <span style={{ fontSize: 12, color: '#6B7280' }}>Document #{idx + 1}</span>
                    </div>
                    <div className="va-doc-name" style={{ fontSize: 15, fontWeight: 600, color: '#111827', margin: '4px 0' }}>
                      📄 {escapeHtml(doc.name || 'Submitted Document')}
                    </div>
                    <div className="va-doc-actions" style={{ marginTop: 10 }}>
                      <button
                        className="va-doc-btn va-doc-btn-view"
                        onClick={() => onViewDoc(doc)}
                        style={{ padding: '6px 16px', fontSize: 13 }}
                      >
                        👁 View Document
                      </button>
                      <button
                        className="va-doc-btn va-doc-btn-download"
                        onClick={() => openDocumentInNewTab(doc.url, doc.name)}
                        style={{ padding: '6px 16px', fontSize: 13 }}
                      >
                        ↗ Open in New Tab
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Certifications */}
          <div className="va-modal-section">
            <div className="va-modal-section-title">Certifications &amp; Accreditations ({certs.length})</div>
            {certs.length === 0 ? (
              <p style={{ color: '#6B7280', fontSize: 13 }}>No certifications submitted</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {certs.map((cert, idx) => (
                  <div className="va-cert-card" key={idx}>
                    <div className="va-cert-name">🏆 {escapeHtml(cert.name || 'Unnamed Certification')}</div>
                    <div className="va-cert-desc">{escapeHtml(cert.description || 'No description provided')}</div>
                    {cert.documentUrl ? (
                      <button
                        className="va-doc-btn va-doc-btn-view"
                        onClick={() => onViewDoc({ url: cert.documentUrl, name: cert.documentName || cert.name, typeLabel: 'Certificate' })}
                      >
                        👁 View Certificate Document
                      </button>
                    ) : (
                      <span style={{ fontSize: 12, color: '#9ca3af' }}>No document attached to certificate</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Education & Qualifications */}
          <div className="va-modal-section">
            <div className="va-modal-section-title">Education &amp; Qualifications</div>
            {Object.keys(edu).some((k) => edu[k]) ? (
              <div className="va-detail-grid">
                <div className="va-detail-grid-item">
                  <span className="va-detail-label">Highest Qualification</span>
                  <span className="va-detail-value">{escapeHtml(edu.highestQualification || '—')}</span>
                </div>
                <div className="va-detail-grid-item">
                  <span className="va-detail-label">Institution</span>
                  <span className="va-detail-value">{escapeHtml(edu.institution || '—')}</span>
                </div>
                <div className="va-detail-grid-item">
                  <span className="va-detail-label">Field of Study</span>
                  <span className="va-detail-value">{escapeHtml(edu.fieldOfStudy || '—')}</span>
                </div>
                <div className="va-detail-grid-item">
                  <span className="va-detail-label">Graduation Year</span>
                  <span className="va-detail-value">{escapeHtml(edu.graduationYear || '—')}</span>
                </div>
              </div>
            ) : (
              <p style={{ color: '#6B7280', fontSize: 13 }}>No education information submitted</p>
            )}
          </div>

          {/* Professional Experience */}
          <div className="va-modal-section">
            <div className="va-modal-section-title">Professional Experience</div>
            {Object.keys(exp).some((k) => exp[k]) ? (
              <div className="va-detail-grid">
                <div className="va-detail-grid-item va-detail-full">
                  <span className="va-detail-label">Previous Employers</span>
                  <span className="va-detail-value">{escapeHtml(exp.previousEmployers || '—')}</span>
                </div>
                <div className="va-detail-grid-item">
                  <span className="va-detail-label">Years of Experience</span>
                  <span className="va-detail-value">{escapeHtml(exp.yearsOfExperience || '—')}</span>
                </div>
                <div className="va-detail-grid-item va-detail-full">
                  <span className="va-detail-label">Skills</span>
                  <span className="va-detail-value">{escapeHtml(exp.skills || '—')}</span>
                </div>
              </div>
            ) : (
              <p style={{ color: '#6B7280', fontSize: 13 }}>No experience information submitted</p>
            )}
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="va-detail-actions">
          {isPending ? (
            <>
              <button className="va-btn va-btn-approve" onClick={onApprove}>
                ✓ Approve Supervisor
              </button>
              <button className="va-btn va-btn-secondary" onClick={onRequestInfo} disabled={saving}>
                ✉ Request More Info
              </button>
              <button className="va-btn va-btn-reject" onClick={onReject}>
                ✕ Reject
              </button>
            </>
          ) : (
            <button className="va-btn va-btn-secondary" onClick={onClose}>
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ===================== 6. User Submitted Document Preview Lightbox Modal =====================

function DocumentPreviewModal() {
  const dispatch = useDispatch();
  const { previewDoc: doc, previewUrl: blobUrl } = useSelector(selectUi);
  const onClose = () => dispatch(setPreviewDoc(null));
  const url = doc?.url || '';
  const name = doc?.name || 'Document';
  const typeLabel = doc?.typeLabel || doc?.type || 'User Document';
  const mime = documentMime(url, name);

  const isImage = mime.startsWith('image/');
  const isPdf = mime === 'application/pdf';
  const isText = mime.startsWith('text/');

  // Browsers won't render large data: URLs in an iframe (and Chrome blocks
  // opening them in a tab), so preview through a blob: URL instead.
  useEffect(() => {
    const next = toBlobUrl(url, name);
    dispatch(setPreviewUrl(next));
    return () => {
      if (next && next !== url) URL.revokeObjectURL(next);
    };
  }, [dispatch, url, name]);

  let textContent = '';
  if (isText && url.startsWith('data:')) {
    try {
      textContent = decodeDataUrlText(url);
    } catch {
      textContent = 'Unable to decode text document content.';
    }
  }

  return (
    <div className="va-doc-preview-modal" onClick={onClose}>
      <div className="va-doc-preview-content" onClick={(e) => e.stopPropagation()}>
        <div className="va-doc-preview-header">
          <div className="va-doc-preview-title">
            <span>📄 {escapeHtml(name)}</span>
            <span className="va-badge">{escapeHtml(typeLabel)}</span>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', color: '#6B7280' }}
          >
            &times;
          </button>
        </div>

        <div className="va-doc-preview-body">
          {!blobUrl ? (
            <p style={{ color: '#6B7280', fontSize: 14 }}>Loading document...</p>
          ) : isImage ? (
            <img
              src={blobUrl}
              alt={name}
              style={{ maxWidth: '100%', maxHeight: '65vh', objectFit: 'contain', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
            />
          ) : isPdf ? (
            <iframe
              src={blobUrl}
              title={name}
              style={{ width: '100%', height: '65vh', border: 'none', borderRadius: 8 }}
            />
          ) : isText ? (
            <div className="va-doc-text-preview">
              <div style={{ color: '#94A3B8', marginBottom: 12, borderBottom: '1px solid #334155', paddingBottom: 6 }}>
                Content of {escapeHtml(name)}:
              </div>
              <pre style={{ margin: 0, fontFamily: 'inherit', whiteSpace: 'pre-wrap' }}>{textContent}</pre>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: 32 }}>
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#15803D" strokeWidth="1.5">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <h4 style={{ margin: '16px 0 8px', fontSize: 16 }}>{escapeHtml(name)}</h4>
              <p style={{ color: '#6B7280', fontSize: 14 }}>This file type (e.g. Word) can&apos;t be previewed in the browser. Download it to view.</p>
            </div>
          )}
        </div>

        <div className="va-doc-preview-actions">
          {(isImage || isPdf || isText) && (
            <button className="va-doc-btn va-doc-btn-view" onClick={() => openDocumentInNewTab(url, name)}>
              ↗ Open in New Tab
            </button>
          )}
          <button className="va-doc-btn va-doc-btn-download" onClick={() => downloadDocument(url, name)}>
            ⬇ Download
          </button>
          <button className="va-btn va-btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- document helpers: submitted files are stored as base64 data: URLs ----

const EXTENSION_MIME = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  txt: 'text/plain',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

// Prefer the MIME type recorded in the data URL; fall back to the file
// extension when the browser stored a generic type (or none at all).
function documentMime(url, name) {
  const declared = url.startsWith('data:') ? (url.slice(5).split(/[;,]/)[0] || '') : '';
  if (declared && declared !== 'application/octet-stream') return declared;
  const ext = (String(name || url).split('?')[0].split('.').pop() || '').toLowerCase();
  return EXTENSION_MIME[ext] || declared || 'application/octet-stream';
}

function dataUrlBytes(url) {
  const [header, payload = ''] = url.split(',');
  return header.includes(';base64')
    ? Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(payload));
}

function dataUrlToBlob(url, name) {
  return new Blob([dataUrlBytes(url)], { type: documentMime(url, name) });
}

function decodeDataUrlText(url) {
  return new TextDecoder().decode(dataUrlBytes(url));
}

// Returns a blob: URL for data: URLs (caller revokes it); other URLs pass through.
function toBlobUrl(url, name) {
  if (!url) return '';
  if (!url.startsWith('data:')) return url;
  try {
    return URL.createObjectURL(dataUrlToBlob(url, name));
  } catch {
    return '';
  }
}

function openDocumentInNewTab(url, name) {
  const target = toBlobUrl(url, name);
  if (!target) return;
  window.open(target, '_blank', 'noopener');
  if (target !== url) setTimeout(() => URL.revokeObjectURL(target), 60000);
}

function downloadDocument(url, name) {
  const target = toBlobUrl(url, name);
  if (!target) return;
  const a = document.createElement('a');
  a.href = target;
  a.download = name || 'document';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (target !== url) setTimeout(() => URL.revokeObjectURL(target), 10000);
}

// ===================== 7. Confirmation Modals =====================

function ApprovalModal({ onConfirm }) {
  const dispatch = useDispatch();
  const { approvalTarget: target, saving: inProgress } = useSelector(selectUi);
  const onCancel = () => dispatch(setApprovalTarget(null));
  const name = getDisplayName(target);
  return (
    <div className="va-approval-modal-overlay active">
      <div className="va-approval-modal">
        <div className="va-approval-icon-wrapper">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>
        <h3 className="va-approval-title">Approve Supervisor Verification?</h3>
        <p className="va-approval-message">
          You are about to approve <strong>{escapeHtml(name)}</strong>. Make sure you have reviewed the submitted documents and qualifications.
        </p>
        <div className="va-approval-actions">
          <button className="va-approval-btn va-approval-btn-cancel" onClick={onCancel} disabled={inProgress}>
            Cancel
          </button>
          <button className="va-approval-btn va-approval-btn-confirm" onClick={onConfirm} disabled={inProgress}>
            <span className="va-btn-text">{inProgress ? 'Approving...' : 'Approve Supervisor'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function RejectModal({ onConfirm }) {
  const dispatch = useDispatch();
  const { rejectTarget: target, rejectReason: reason, saving: inProgress } = useSelector(selectUi);
  const onCancel = () => dispatch(setRejectTarget(null));
  const name = getDisplayName(target);
  return (
    <div className="va-reject-modal">
      <div className="va-reject-content">
        <h3>Reject Verification for {escapeHtml(name)}</h3>
        <p style={{ fontSize: 14, color: '#6B7280', marginBottom: 16 }}>
          Please provide a reason for rejecting this supervisor's verification request. This reason will be recorded in the audit log.
        </p>
        <textarea
          className="va-reject-textarea"
          placeholder="Enter reason for rejection (e.g. invalid identification document, missing certification)..."
          value={reason}
          onChange={(e) => dispatch(setRejectReason(e.target.value))}
        />
        <div className="va-reject-actions">
          <button className="va-btn va-btn-secondary" onClick={onCancel} disabled={inProgress}>
            Cancel
          </button>
          <button className="va-btn va-btn-reject" onClick={onConfirm} disabled={inProgress}>
            {inProgress ? 'Rejecting...' : 'Reject Supervisor'}
          </button>
        </div>
      </div>
    </div>
  );
}

function SuccessModal() {
  const dispatch = useDispatch();
  const message = useSelector(selectUi).successMessage;
  const onClose = () => dispatch(setSuccessMessage(''));
  return (
    <div className="va-success-modal-overlay active">
      <div className="va-success-modal">
        <div className="va-success-icon-wrapper">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>
        <h3 className="va-success-title">Success!</h3>
        <p className="va-success-message">{message}</p>
        <button className="va-success-btn" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}

// ===================== Small display helpers =====================

function LastUpdated({ at }) {
  if (!at) return null;
  return <span className="va-last-updated">Updated {new Date(at).toLocaleTimeString()}</span>;
}

function LoadError({ message }) {
  if (!message) return null;
  return <p className="va-load-error" role="alert">Could not load the latest data: {message}</p>;
}

// ===================== UI Formatters =====================

function escapeHtml(text) {
  if (!text && text !== 0) return '';
  return String(text);
}

function getDisplayName(item) {
  if (!item) return 'N/A';
  if (item.name && item.name !== 'N/A') return item.name;
  if (item.user?.name && item.user.name !== 'N/A') return item.user.name;
  const first = item.firstName || item.user?.firstName || '';
  const last = item.lastName || item.user?.lastName || '';
  if (first && last) return `${first} ${last}`;
  if (first) return first;
  if (item.email) return item.email;
  if (item.user?.email) return item.user.email;
  if (item.userId) return `Supervisor #${item.userId}`;
  return 'N/A';
}

function normalizeStatus(status) {
  if (!status) return 'pending';
  const s = status.toUpperCase();
  if (s === 'PENDING_VERIFICATION' || s === 'PENDING') return 'pending';
  if (s === 'VERIFIED' || s === 'APPROVED' || s === 'ACTIVE') return 'approved';
  if (s === 'REJECTED') return 'rejected';
  return s.toLowerCase();
}

function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function loadingText(text) {
  return <div className="va-loading" style={{ textAlign: 'center', padding: '40px 0', color: '#6B7280' }}>{text}</div>;
}

function StatCard({ label, value, warning, danger, success }) {
  const cls = warning ? ' va-stat-card-warning' : danger ? ' va-stat-card-danger' : success ? ' va-stat-card-success' : '';
  return (
    <div className={`va-stat-card${cls}`}>
      <div className="va-stat-value">{value}</div>
      <div className="va-stat-label">{label}</div>
    </div>
  );
}

// ===================== 5. Customer Care Section =====================

function CustomerCareSection() {
  const dispatch = useDispatch();
  const { items: tickets, status, error, refreshing, lastUpdated } = useSelector(selectTickets);
  const { search: searchTerm, status: statusFilter, priority: priorityFilter } =
    useSelector(selectUi).filters.support;
  const refresh = useSection('support');
  const changeFilter = (name, value) => dispatch(setFilter({ section: 'support', name, value }));

  const filteredTickets = tickets.filter((t) => {
    const search = searchTerm.toLowerCase().trim();
    const num = (t.ticketNumber || String(t.id || '')).toLowerCase();
    const subj = (t.subject || '').toLowerCase();
    const cust = (t.customerName || t.customer?.name || '').toLowerCase();
    const matchSearch = !search || num.includes(search) || subj.includes(search) || cust.includes(search);
    const matchStatus = !statusFilter || String(t.status || '').toUpperCase() === statusFilter.toUpperCase();
    const matchPriority = !priorityFilter || String(t.priority || '').toUpperCase() === priorityFilter.toUpperCase();
    return matchSearch && matchStatus && matchPriority;
  });

  const stats = {
    total: tickets.length,
    open: tickets.filter((t) => ['OPEN', 'WAITING_FOR_CUSTOMER'].includes(String(t.status || '').toUpperCase())).length,
    inProgress: tickets.filter((t) => String(t.status || '').toUpperCase() === 'IN_PROGRESS').length,
    resolved: tickets.filter((t) => ['RESOLVED', 'CLOSED'].includes(String(t.status || '').toUpperCase())).length,
  };

  if (status === 'idle' || status === 'loading') return <div className="va-section active">{loadingText('Loading customer care requests...')}</div>;

  return (
    <div id="section-support" className="va-section active">
      <div className="va-welcome-card">
        <h2>Customer Care Management</h2>
        <p>Review, track, and directly respond to support tickets from farmers, workers, and supervisors</p>
      </div>

      <div className="va-stats-grid">
        <StatCard label="Total Tickets" value={stats.total} />
        <StatCard label="Open & Pending" value={stats.open} warning />
        <StatCard label="In Progress" value={stats.inProgress} success />
        <StatCard label="Resolved / Closed" value={stats.resolved} />
      </div>

      <div className="va-card">
        <LoadError message={error} />
        <div className="va-card-header">
          <h2>Support Tickets</h2>
          <div className="va-refresh-group">
            <LastUpdated at={lastUpdated} />
            <button
              className={`va-btn-refresh ${refreshing ? 'spinning' : ''}`}
              onClick={refresh}
              title="Refresh tickets"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="va-filters" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <input
            type="text"
            className="va-search-input"
            placeholder="Search by Ticket #, subject, customer..."
            value={searchTerm}
            onChange={(e) => changeFilter('search', e.target.value)}
            style={{ minWidth: 260 }}
          />

          <select
            className="va-filter-select"
            value={statusFilter}
            onChange={(e) => changeFilter('status', e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="WAITING_FOR_CUSTOMER">Waiting for Customer</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>

          <select
            className="va-filter-select"
            value={priorityFilter}
            onChange={(e) => changeFilter('priority', e.target.value)}
          >
            <option value="">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <span style={{ marginLeft: 'auto', fontSize: 13, color: '#6B7280' }}>
            Showing <strong>{filteredTickets.length}</strong> of {tickets.length} tickets
          </span>
        </div>

        <div className="va-table-container">
          {filteredTickets.length === 0 ? (
            <div className="va-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ width: 56, height: 56, opacity: 0.5, marginBottom: 12, margin: '0 auto', display: 'block' }}>
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <p>No customer care requests found</p>
              <p style={{ fontSize: 13, marginTop: 4, color: '#9CA3AF' }}>Tickets submitted by farmers, workers, or supervisors will appear here.</p>
            </div>
          ) : (
            <table className="va-table">
              <thead>
                <tr>
                  <th>Ticket #</th>
                  <th>Customer</th>
                  <th>Subject</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredTickets.map((item) => {
                  const pri = String(item.priority || 'MEDIUM').toUpperCase();
                  const sta = String(item.status || 'OPEN').toUpperCase();
                  return (
                    <tr key={item.id}>
                      <td><strong>{item.ticketNumber || `#${item.id}`}</strong></td>
                      <td>
                        <div><strong>{item.customerName || item.customer?.name || 'Customer'}</strong></div>
                        <span className="va-badge" style={{ fontSize: 11, background: '#F3F4F6', color: '#4B5563' }}>
                          {item.customerRole || 'User'}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#111827' }}>{item.subject || 'Untitled'}</div>
                        {item.categoryName && <span style={{ fontSize: 12, color: '#6B7280' }}>{item.categoryName}</span>}
                      </td>
                      <td>
                        <span className={`va-badge ${pri}`}>
                          {pri}
                        </span>
                      </td>
                      <td>
                        <span className={`va-badge ${sta}`}>
                          {sta.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td style={{ fontSize: 13, color: '#6B7280' }}>{formatDateTime(item.createdAt)}</td>
                      <td>
                        <button className="va-btn va-btn-approve" onClick={() => dispatch(openTicket(item))}>
                          💬 Reply / Message
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

// ===================== 6. Customer Care Detail & Response Modal =====================

function SupportTicketDetailModal() {
  const dispatch = useDispatch();
  const currentTicket = useSelector(selectTickets).current;
  const { items: messages, status, error: loadError } = useSelector(selectTicketMessages);
  const { items: attachments } = useSelector(selectTicketAttachments);
  const { action: statusAction, text: replyBody, sending: isSubmitting, feedback: feedbackMsg, error: sendError } =
    useSelector(selectUi).response;
  const ticketId = currentTicket.id;
  const loading = status === 'idle' || status === 'loading';
  const errorMsg = sendError || (loadError ? 'Failed to load full ticket details.' : '');
  const onClose = () => dispatch(ticketClosed());

  useEffect(() => {
    dispatch(fetchTicketDetail(ticketId));
  }, [dispatch, ticketId]);

  async function handleSendReply() {
    const text = replyBody.trim();
    if (!text) {
      dispatch(setResponseError('Please write a message before sending.'));
      return;
    }
    const result = await dispatch(sendTicketResponse({ id: ticketId, action: statusAction, text }));
    if (result.error) return;
    dispatch(refreshActiveSection());
    // Re-read the thread, unless the admin has closed or changed the ticket meanwhile.
    dispatch((_, getState) => {
      if (selectTickets(getState()).current?.id === ticketId) dispatch(fetchTicketDetail(ticketId));
    });
  }

  async function handleDownloadAttachment(attachmentId, fileName) {
    const result = await dispatch(
      downloadTicketAttachment({ ticketId, attachmentId, fileName: fileName || `attachment-${attachmentId}` }),
    );
    if (result.error) alert('Could not download attachment.');
  }

  const pri = String(currentTicket.priority || 'MEDIUM').toUpperCase();
  const sta = String(currentTicket.status || 'OPEN').toUpperCase();

  return (
    <div className="va-detail-modal" onClick={onClose}>
      <div className="va-detail-content va-ticket-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="va-detail-header" style={{ borderBottom: '1px solid #E5E7EB', paddingBottom: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <span style={{ fontSize: 18, fontWeight: 700, color: '#111827' }}>
                {currentTicket.ticketNumber || `#${currentTicket.id}`}
              </span>
              <span className={`va-badge ${sta}`}>
                {sta.replace(/_/g, ' ')}
              </span>
              <span className={`va-badge ${pri}`}>
                {pri}
              </span>
            </div>
            <h3 style={{ margin: 0, fontSize: 16, color: '#374151', fontWeight: 600 }}>{currentTicket.subject}</h3>
          </div>
          <button
            onClick={onClose}
            className="va-modal-close-btn"
            title="Close"
          >
            &times;
          </button>
        </div>

        <div className="va-detail-body" style={{ overflowY: 'auto', padding: '16px 0', maxHeight: 'calc(90vh - 150px)' }}>
          {loading ? (
            <p className="va-loading">Loading ticket details...</p>
          ) : (
            <>
              {/* Customer & Ticket Info Meta */}
              <div className="va-modal-section" style={{ background: '#F9FAFB', padding: 14, borderRadius: 8, marginBottom: 16 }}>
                <div className="va-detail-grid">
                  <div className="va-detail-grid-item">
                    <span className="va-detail-label">Customer</span>
                    <span className="va-detail-value">
                      <strong>{currentTicket.customerName || currentTicket.customer?.name || '—'}</strong>
                      <span style={{ fontSize: 12, color: '#6B7280', display: 'block' }}>Role: {currentTicket.customerRole || 'User'}</span>
                    </span>
                  </div>
                  <div className="va-detail-grid-item">
                    <span className="va-detail-label">Category</span>
                    <span className="va-detail-value">
                      <strong>{currentTicket.categoryName || 'General'}</strong>
                    </span>
                  </div>
                  <div className="va-detail-grid-item">
                    <span className="va-detail-label">Submitted Date &amp; Time</span>
                    <span className="va-detail-value">{formatDateTime(currentTicket.createdAt)}</span>
                  </div>
                  <div className="va-detail-grid-item">
                    <span className="va-detail-label">Assigned To</span>
                    <span className="va-detail-value">{currentTicket.assignedAgentName || currentTicket.assignedAgent?.name || 'Unassigned'}</span>
                  </div>
                </div>
              </div>

              {/* Initial Problem Description */}
              <div className="va-modal-section">
                <div className="va-modal-section-title">Problem Description</div>
                <div className="va-ticket-desc-box">
                  {currentTicket.description || 'No description provided.'}
                </div>
              </div>

              {/* Attachments */}
              {attachments.length > 0 && (
                <div className="va-modal-section">
                  <div className="va-modal-section-title">Attachments ({attachments.length})</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {attachments.map((att) => (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => handleDownloadAttachment(att.id, att.originalName || att.filename)}
                        className="va-ticket-att-btn"
                      >
                        📎 {att.originalName || att.filename || `File #${att.id}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Conversation Messages */}
              <div className="va-modal-section">
                <div className="va-modal-section-title">Conversation Thread</div>
                <div className="va-ticket-thread">
                  {messages.length === 0 ? (
                    <p style={{ color: '#94A3B8', fontSize: 13, margin: 0, textAlign: 'center', padding: '12px 0' }}>
                      No replies in this thread yet.
                    </p>
                  ) : (
                    messages.map((m) => {
                      const isCustomer = m.senderRole === 'Farmer' || m.senderRole === 'Worker' || m.senderRole === 'Supervisor';
                      const isInternal = m.visibility === 'INTERNAL';
                      const bubbleClass = isInternal ? 'internal' : isCustomer ? 'customer' : 'staff';
                      return (
                        <div key={m.id} className={`va-ticket-bubble ${bubbleClass}`}>
                          <div className="va-ticket-bubble-meta">
                            <strong>{m.senderName || (isCustomer ? 'Customer' : 'Verification Admin')} ({m.senderRole || ''})</strong>
                            <span>{formatDateTime(m.createdAt)}</span>
                          </div>
                          {isInternal && (
                            <span className="va-ticket-internal-pill">
                              Internal Note (Staff only)
                            </span>
                          )}
                          <div style={{ whiteSpace: 'pre-wrap' }}>{m.body}</div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Response / Reply Form */}
              <div className="va-card" style={{ padding: 16, marginTop: 16, marginBottom: 0, border: '1px solid #E5E7EB' }}>
                <div className="va-ticket-action-bar">
                  <h4 style={{ margin: 0, fontSize: 14, color: '#111827', fontWeight: 600 }}>Verification Admin Response:</h4>
                  <div className="va-ticket-action-btn-group">
                    <button
                      type="button"
                      onClick={() => dispatch(setResponseAction('REPLY'))}
                      className={`va-ticket-action-tab ${statusAction === 'REPLY' ? 'active-reply' : ''}`}
                    >
                      Reply / Message
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch(setResponseAction('REQUEST_INFO'))}
                      className={`va-ticket-action-tab ${statusAction === 'REQUEST_INFO' ? 'active-request' : ''}`}
                    >
                      Request Info
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch(setResponseAction('RESOLVE'))}
                      className={`va-ticket-action-tab ${statusAction === 'RESOLVE' ? 'active-resolve' : ''}`}
                    >
                      Resolve &amp; Reply
                    </button>
                    {['RESOLVED', 'CLOSED'].includes(sta) && (
                      <button
                        type="button"
                        onClick={() => dispatch(setResponseAction('REOPEN'))}
                        className={`va-ticket-action-tab ${statusAction === 'REOPEN' ? 'active-reopen' : ''}`}
                      >
                        Reopen Ticket
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => dispatch(setResponseAction('NOTE'))}
                      className={`va-ticket-action-tab ${statusAction === 'NOTE' ? 'active-note' : ''}`}
                    >
                      Internal Note
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div style={{ background: '#FEE2E2', color: '#991B1B', padding: '8px 12px', borderRadius: 6, fontSize: 13, marginBottom: 10 }}>
                    {errorMsg}
                  </div>
                )}
                {feedbackMsg && (
                  <div style={{ background: '#DCFCE7', color: '#166534', padding: '8px 12px', borderRadius: 6, fontSize: 13, marginBottom: 10 }}>
                    {feedbackMsg}
                  </div>
                )}

                <textarea
                  className="va-ticket-textarea"
                  rows={3}
                  placeholder={
                    statusAction === 'RESOLVE'
                      ? 'Type the resolution explanation for the customer...'
                      : statusAction === 'REQUEST_INFO'
                        ? 'Specify what additional information is needed from the customer...'
                        : statusAction === 'NOTE'
                          ? 'Add an internal staff note (will not be visible to the customer)...'
                          : statusAction === 'REOPEN'
                            ? 'Reason for reopening this ticket...'
                            : 'Write your message or reply to the customer...'
                  }
                  value={replyBody}
                  onChange={(e) => dispatch(setResponseText(e.target.value))}
                />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontSize: 12, color: '#6B7280' }}>
                    {statusAction === 'NOTE' ? '🔒 Internal note — only staff see this.' : '✉ Response will be sent directly to the customer.'}
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="va-btn va-btn-secondary"
                      onClick={onClose}
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      className="va-btn va-btn-approve"
                      onClick={handleSendReply}
                      disabled={isSubmitting}
                      style={{
                        background:
                          statusAction === 'RESOLVE'
                            ? '#047857'
                            : statusAction === 'NOTE'
                              ? '#D97706'
                              : statusAction === 'REQUEST_INFO'
                                ? '#1D4ED8'
                                : statusAction === 'REOPEN'
                                  ? '#7C3AED'
                                  : '#15803D',
                      }}
                    >
                      {isSubmitting
                        ? 'Sending...'
                        : statusAction === 'RESOLVE'
                          ? 'Resolve & Send'
                          : statusAction === 'NOTE'
                            ? 'Save Note'
                            : statusAction === 'REQUEST_INFO'
                              ? 'Send Request'
                              : statusAction === 'REOPEN'
                                ? 'Reopen Ticket'
                                : 'Send Message'}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
