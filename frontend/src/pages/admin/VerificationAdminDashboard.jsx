import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './VerificationAdminDashboard.css';

export default function VerificationAdminDashboard() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('dashboard');
  const [userName, setUserName] = useState('');
  const [userRole, setUserRole] = useState('');

  useEffect(() => {
    const name = localStorage.getItem('userName') || 'Admin';
    const role = localStorage.getItem('userRole');
    setUserName(name);
    setUserRole(role);

    if (!role) {
      alert('Session expired. Please login again.');
      navigate('/admin-role-select');
    }
  }, [navigate]);

  const tabs = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'queue', label: 'All Requests' },
    { id: 'supervisors', label: 'Supervisors' },
    { id: 'history', label: 'History' },
  ];

  const sectionsById = {
    dashboard: <DashboardSection userName={userName} />,
    queue: <QueueSection />,
    supervisors: <SupervisorsSection />,
    history: <HistorySection />,
  };

  function logout() {
    localStorage.clear();
    navigate('/');
  }

  return (
    <div className="va-root verification-admin-page">
      <header className="va-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <svg width="32" height="32" viewBox="0 0 56 56" fill="none">
            <rect width="56" height="56" rx="12" fill="#DCFCE7" />
            <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h1 className="va-header-title">{userName || 'Verification Admin'}</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span className="va-role-badge">{userRole === 'SupervisorVerificationAdmin' ? 'Verification Admin' : userRole}</span>
          <button className="va-logout-btn" onClick={logout}>Logout</button>
        </div>
      </header>

      <nav className="va-nav-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={`va-nav-tab ${activeSection === t.id ? 'active' : ''}`}
            onClick={() => setActiveSection(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="va-container">
        {sectionsById[activeSection]}
      </div>

      <VerificationDetailModal />
      <RejectModal />
      <ApprovalModal />
      <SuccessModal />
    </div>
  );
}

// ===================== Dashboard =====================

function DashboardSection({ userName }) {
  const [stats, setStats] = useState(null);
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([loadStats(), loadDashboardQueue()]).then(([s, q]) => {
      setStats(s);
      setQueue(q);
      setLoading(false);
    });
  }, [userName]);

  if (loading) return <div className="va-section">{loadingText('Loading...')}</div>;

  return (
    <div id="section-dashboard" className="va-section active">
      <div className="va-welcome-card">
        <h2 id="welcomeTitle">Welcome, {userName}</h2>
        <p>Review and approve verification requests</p>
      </div>

      <div className="va-stats-grid">
        <StatCard label="Total Requests" value={stats?.totalVerifications || 0} />
        <StatCard label="Pending" value={stats?.pending || 0} warning />
        <StatCard label="Approved" value={stats?.totalApproved || 0} success />
        <StatCard label="Rejected" value={stats?.totalRejected || 0} danger />
        <StatCard label="Today's Requests" value={stats?.todayTotal || 0} />
        <StatCard label="Approved Today" value={stats?.approvedToday || 0} success />
        <StatCard label="Rejected Today" value={stats?.rejectedToday || 0} danger />
      </div>

      <div className="va-card">
        <div className="va-card-header">
          <h2>Pending Verification Queue</h2>
        </div>
        <div id="dashboardQueue">
          {queue.length === 0 ? (
            <div className="va-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ width: 64, height: 64, opacity: 0.5, marginBottom: 16 }}>
                <path d="M9 12l2 2 4-4" />
                <circle cx="12" cy="12" r="10" />
              </svg>
              <p>No pending verifications</p>
              <p style={{ fontSize: 14, marginTop: 8 }}>All verification requests have been processed</p>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {queue.slice(0, 10).map((item) => (
                  <tr key={item.id}>
                    <td>{escapeHtml(getDisplayName(item))}</td>
                    <td>{escapeHtml(item.email || item.user?.email || item.phone || item.user?.phone || 'N/A')}</td>
                    <td><span className="va-badge">{item.type || 'supervisor'}</span></td>
                    <td><span className={`va-badge ${normalizeStatus(item.status)}`}>{normalizeStatus(item.status)}</span></td>
                    <td>{item.createdAt ? formatDate(item.createdAt) : 'N/A'}</td>
                    <td>
                      <button className="va-btn va-btn-approve" onClick={() => viewDetail(item.id, item.type || 'supervisor')}>Review</button>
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

// ===================== Queue =====================

function QueueSection() {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const searchRef = useRef(null);
  const typeRef = useRef(null);
  const statusRef = useRef(null);

  useEffect(() => {
    loadQueue().then(setQueue).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!searchRef.current || !typeRef.current || !statusRef.current) return;
    const debounce = setTimeout(() => filterAndRender(), 200);
    return () => clearTimeout(debounce);
  }, [searchRef.current?.value, typeRef.current?.value, statusRef.current?.value]);

  function filterAndRender() {
    const search = (searchRef.current?.value || '').toLowerCase();
    const typeFilter = typeRef.current?.value || '';
    const statusFilter = statusRef.current?.value || '';

    const filtered = (allQueue || [])
      .filter((item) => {
        const displayName = getDisplayName(item).toLowerCase();
        const email = (item.email || item.user?.email || '').toLowerCase();
        const phone = (item.phone || item.user?.phone || '').toLowerCase();
        const matchSearch = !search || displayName.includes(search) || email.includes(search) || phone.includes(search);
        const matchType = !typeFilter || (item.type || 'supervisor') === typeFilter;
        const matchStatus = !statusFilter || normalizeStatus(item.status) === statusFilter;
        return matchSearch && matchType && matchStatus;
      });

    if (filtered.length === 0) {
      setQueue([]);
    } else {
      setQueue(filtered);
    }
  }

  if (loading) return <div className="va-section">{loadingText('Loading...')}</div>;

  return (
    <div id="section-queue" className="va-section">
      <div className="va-card">
        <div className="va-card-header">
          <h2>All Requests</h2>
          <input
            type="text"
            className="va-search-input"
            placeholder="Search by name, email, phone..."
            ref={searchRef}
          />
        </div>
        <div className="va-filters">
          <select className="va-filter-select" ref={typeRef}>
            <option value="">All Types</option>
            <option value="supervisor">Supervisor Verification</option>
            <option value="certification">Certification</option>
            <option value="document">Document Review</option>
          </select>
          <select className="va-filter-select" ref={statusRef}>
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <div className="va-table-container" id="queueList">
          {queue.length === 0 ? (
            <div className="va-empty-state"><p>No verifications found</p></div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email/Phone</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((item) => (
                  <tr key={item.id}>
                    <td>{escapeHtml(getDisplayName(item))}</td>
                    <td>{escapeHtml(item.email || item.user?.email || item.phone || item.user?.phone || 'N/A')}</td>
                    <td><span className="va-badge">{item.type || 'supervisor'}</span></td>
                    <td><span className={`va-badge ${normalizeStatus(item.status)}`}>{normalizeStatus(item.status)}</span></td>
                    <td>{item.createdAt ? formatDate(item.createdAt) : 'N/A'}</td>
                    <td>
                      <button className="va-btn va-btn-approve" onClick={() => viewDetail(item.id, item.type || 'supervisor')}>Review</button>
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

// ===================== Supervisors =====================

function SupervisorsSection() {
  const [supervisors, setSupervisors] = useState([]);
  const [loading, setLoading] = useState(true);
  const statusRef = useRef(null);

  useEffect(() => {
    loadSupervisors().then(setSupervisors).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!statusRef.current) return;
    const debounce = setTimeout(() => {
      const statusFilter = statusRef.current.value;
      const filtered = (allSupervisors || []).filter((s) => {
        const approvalState = s.approvalState || normalizeStatus(s.status);
        return !statusFilter || approvalState === statusFilter;
      });
      setSupervisors(filtered);
    }, 200);
    return () => clearTimeout(debounce);
  }, [statusRef.current?.value]);

  if (loading) return <div className="va-section">{loadingText('Loading...')}</div>;

  return (
    <div id="section-supervisors" className="va-section">
      <div className="va-card">
        <div className="va-card-header">
          <h2>All Supervisors</h2>
        </div>
        <div className="va-filters">
          <select className="va-filter-select" ref={statusRef}>
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <div className="va-table-container" id="supervisorsList">
          {supervisors.length === 0 ? (
            <div className="va-empty-state"><p>No supervisors found</p></div>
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
                {supervisors.map((s) => {
                  const approvalState = s.approvalState || normalizeStatus(s.status);
                  const isPending = approvalState === 'pending';
                  return (
                    <tr key={s.userId}>
                      <td>{escapeHtml(getDisplayName(s))}</td>
                      <td>{escapeHtml(s.email || s.user?.email || 'N/A')}</td>
                      <td>{escapeHtml(s.phone || s.user?.phone || 'N/A')}</td>
                      <td><span className={`va-badge ${approvalState}`}>{approvalState}</span></td>
                      <td>
                        {isPending ? (
                          <>
                            <button className="va-btn va-btn-approve" onClick={() => approveSupervisor(s.userId)}>Approve</button>
                            <button className="va-btn va-btn-reject" onClick={() => rejectSupervisor(s.userId)}>Reject</button>
                          </>
                        ) : (
                          <span style={{ color: '#6B7280', fontSize: 12 }}>Processed</span>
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

// ===================== History =====================

function HistorySection() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const actionRef = useRef(null);

  useEffect(() => {
    loadHistory().then(setHistory).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!actionRef.current) return;
    const debounce = setTimeout(() => {
      const actionFilter = actionRef.current.value;
      const filtered = (allHistory || []).filter((h) => !actionFilter || h.action === actionFilter);
      setHistory(filtered);
    }, 200);
    return () => clearTimeout(debounce);
  }, [actionRef.current?.value]);

  if (loading) return <div className="va-section">{loadingText('Loading...')}</div>;

  return (
    <div id="section-history" className="va-section">
      <div className="va-card">
        <div className="va-card-header">
          <h2>Verification History</h2>
        </div>
        <div className="va-filters">
          <select className="va-filter-select" ref={actionRef}>
            <option value="">All Actions</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="SUPERVISOR_APPROVED">Supervisor Approved</option>
            <option value="SUPERVISOR_REJECTED">Supervisor Rejected</option>
            <option value="REQUEST_INFO">Requested Info</option>
          </select>
        </div>
        <div className="va-table-container" id="historyList">
          {history.length === 0 ? (
            <div className="va-empty-state"><p>No history found</p></div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Supervisor</th>
                  <th>Email</th>
                  <th>Action</th>
                  <th>Processed By</th>
                  <th>Date</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id || h.timestamp}>
                    <td>{escapeHtml(h.userName || 'N/A')}</td>
                    <td>{escapeHtml(h.userEmail || 'N/A')}</td>
                    <td><span className={`va-badge ${normalizeStatus(h.action || 'pending')}`}>{h.action || 'N/A'}</span></td>
                    <td>{escapeHtml(h.performedByName || 'System')}</td>
                    <td>{h.timestamp ? formatDate(h.timestamp) : 'N/A'}</td>
                    <td>{escapeHtml(h.details || '-')}</td>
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

// Shared state refs for filter re-rendering without remounting data loads
let allQueue = [];
let allSupervisors = [];
let allHistory = [];

async function loadQueue() {
  const headers = getAuthHeaders();
  try {
    const res = await fetch('/api/verification-admin/queue', { headers });
    if (!res.ok) throw new Error();
    const json = await res.json();
    const data = json.data || json;
    allQueue = Array.isArray(data) ? data : [];
    // NOTE: filterAndRender() used to be called here, but it is defined inside
    // the QueueSection component scope — calling it from this module-level
    // loader always threw a ReferenceError (caught silently). The queue UI is
    // re-rendered from React state via `.then(setQueue)`, so the call is gone.
  } catch (e) {
    console.error('Failed to load queue:', e);
  }
  return allQueue;
}

async function loadSupervisors() {
  const headers = getAuthHeaders();
  try {
    const res = await fetch('/api/verification-admin/supervisors', { headers });
    if (!res.ok) throw new Error();
    const json = await res.json();
    const data = json.data || json;
    allSupervisors = Array.isArray(data) ? data : [];
  } catch (e) {
    console.error('Failed to load supervisors:', e);
  }
  return allSupervisors;
}

async function loadHistory() {
  const headers = getAuthHeaders();
  try {
    const res = await fetch('/api/verification-admin/history?limit=100', { headers });
    if (!res.ok) throw new Error();
    const json = await res.json();
    const data = json.data || json;
    allHistory = data.entries || [];
  } catch (e) {
    console.error('Failed to load history:', e);
  }
  return allHistory;
}

async function loadStats() {
  const headers = getAuthHeaders();
  try {
    const res = await fetch('/api/verification-admin/stats', { headers });
    if (!res.ok) throw new Error();
    const json = await res.json();
    const stats = json.data || json;
    return {
      pending: stats.pending || 0,
      approvedToday: stats.approvedToday || 0,
      rejectedToday: stats.rejectedToday || 0,
      totalApproved: stats.totalApproved || 0,
      totalVerifications: stats.totalVerifications || 0,
      todayTotal: stats.todayTotal || 0,
      totalRejected: stats.totalRejected || 0,
    };
  } catch (e) {
    console.error('Failed to load stats:', e);
    return {};
  }
}

async function loadDashboardQueue() {
  const headers = getAuthHeaders();
  try {
    const res = await fetch('/api/verification-admin/queue', { headers });
    if (!res.ok) throw new Error();
    const json = await res.json();
    const data = json.data || json;
    const queue = Array.isArray(data) ? data : [];
    return queue;
  } catch (e) {
    console.error('Failed to load dashboard queue:', e);
    return [];
  }
}

function getAuthHeaders() {
  // Match the app-wide header-trust contract (see services/apiClient buildHeaders):
  // send the JWT when present AND the x-role / x-user-id headers every other page
  // uses, so the console works for demo/mock sessions that only carry those.
  const token = localStorage.getItem('accessToken');
  const role = localStorage.getItem('userRole');
  const userId = localStorage.getItem('userId');
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(role ? { 'x-role': role } : {}),
    ...(userId ? { 'x-user-id': String(userId) } : {}),
  };
}

function escapeHtml(text) {
  if (!text && text !== 0) return '';
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function getDisplayName(item) {
  if (item.name && item.name !== 'N/A') return item.name;
  if (item.user?.name && item.user.name !== 'N/A') return item.user.name;
  const first = item.firstName || item.user?.firstName || '';
  const last = item.lastName || item.user?.lastName || '';
  if (first && last) return `${first} ${last}`;
  if (first) return first;
  if (item.email) return item.email;
  if (item.user?.email) return item.user.email;
  if (item.userId) return `User #${item.userId}`;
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

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function loadingText(text) {
  return <div className="va-loading">{text}</div>;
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

function viewDetail(id, type) {
  fetch(`/api/verification-admin/verification/${id}`, { headers: getAuthHeaders() })
    .then((res) => res.json())
    .then((data) => {
      const body = (data.data || data) || {};
      const status = normalizeStatus(body.status);

      let docsHtml = '';
      if (body.documents && body.documents.length > 0) {
        docsHtml = body.documents.map((doc) => (
          <div className="va-doc-card" key={doc.url}>
            <div className="va-doc-card-header">
              <span className="va-doc-type">{escapeHtml(doc.typeLabel || doc.type || 'Document')}</span>
            </div>
            <div className="va-doc-name">{escapeHtml(doc.name || 'Unnamed Document')}</div>
            <div className="va-doc-actions" style={{ marginTop: 8 }}>
              {doc.url ? (
                <button className="va-doc-btn va-doc-btn-view" onClick={() => viewDocument(doc.url, doc.name)}>View</button>
              ) : null}
            </div>
          </div>
        ));
      } else {
        docsHtml = <p style={{ color: '#6B7280', fontSize: 13 }}>No documents submitted</p>;
      }

      let certsHtml = '';
      if (body.certifications && body.certifications.length > 0) {
        certsHtml = body.certifications.map((cert) => (
          <div className="va-cert-card" key={cert.documentUrl}>
            <div className="va-cert-name">{escapeHtml(cert.name || 'Unnamed Certification')}</div>
            <div className="va-cert-desc">{escapeHtml(cert.description || 'No description provided')}</div>
            {cert.documentUrl ? (
              <button className="va-doc-btn va-doc-btn-view" onClick={() => viewDocument(cert.documentUrl, cert.documentName || cert.name || 'Certificate Document')}>View</button>
            ) : (
              <span style={{ fontSize: 12, color: '#9ca3af' }}>No document attached</span>
            )}
          </div>
        ));
      } else {
        certsHtml = <p style={{ color: '#6B7280', fontSize: 13 }}>No certifications submitted</p>;
      }

      let eduHtml = '';
      if (body.education && Object.keys(body.education).some((k) => body.education[k])) {
        eduHtml = (
          <div className="va-detail-grid">
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Highest Qualification</span>
              <span className="va-detail-value">{escapeHtml(body.education.highestQualification || '—')}</span>
            </div>
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Institution</span>
              <span className="va-detail-value">{escapeHtml(body.education.institution || '—')}</span>
            </div>
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Field of Study</span>
              <span className="va-detail-value">{escapeHtml(body.education.fieldOfStudy || '—')}</span>
            </div>
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Graduation Year</span>
              <span className="va-detail-value">{escapeHtml(body.education.graduationYear || '—')}</span>
            </div>
          </div>
        );
      } else {
        eduHtml = <p style={{ color: '#6B7280', fontSize: 13 }}>No education information submitted</p>;
      }

      let expHtml = '';
      if (body.experience && Object.keys(body.experience).some((k) => body.experience[k])) {
        expHtml = (
          <div className="va-detail-grid">
            <div className="va-detail-grid-item va-detail-full">
              <span className="va-detail-label">Previous Employers</span>
              <span className="va-detail-value">{escapeHtml(body.experience.previousEmployers || '—')}</span>
            </div>
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Years of Experience</span>
              <span className="va-detail-value">{escapeHtml(body.experience.yearsOfExperience || '—')}</span>
            </div>
            <div className="va-detail-grid-item va-detail-full">
              <span className="va-detail-label">Skills</span>
              <span className="va-detail-value">{escapeHtml(body.experience.skills || '—')}</span>
            </div>
          </div>
        );
      } else {
        expHtml = <p style={{ color: '#6B7280', fontSize: 13 }}>No experience information submitted</p>;
      }

      let rejectionHtml = '';
      if (body.status === 'REJECTED' && body.rejectionReason) {
        rejectionHtml = (
          <div className="va-status-reason">
            <div className="va-status-reason-label">Rejection Reason</div>
            <div className="va-status-reason-text">{escapeHtml(body.rejectionReason)}</div>
          </div>
        );
      }

      setModalBody(
        rejectionHtml,
        <div className="va-modal-section">
          <div className="va-modal-section-title">Basic Information</div>
          <div className="va-detail-grid">
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Full Name</span>
              <span className="va-detail-value">{escapeHtml(body.name || body.user?.name || 'N/A')}</span>
            </div>
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Email</span>
              <span className="va-detail-value">{escapeHtml(body.email || body.user?.email || 'N/A')}</span>
            </div>
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Phone</span>
              <span className="va-detail-value">{escapeHtml(body.phone || body.user?.phone || 'N/A')}</span>
            </div>
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Status</span>
              <span className="va-detail-value"><span className={`va-badge ${normalizeStatus(body.status)}`}>{normalizeStatus(body.status)}</span></span>
            </div>
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Submitted Date</span>
              <span className="va-detail-value">{body.createdAt ? formatDate(body.createdAt) : 'N/A'}</span>
            </div>
            <div className="va-detail-grid-item">
              <span className="va-detail-label">Last Updated</span>
              <span className="va-detail-value">{body.updatedAt ? formatDate(body.updatedAt) : 'N/A'}</span>
            </div>
          </div>
        </div>,
        <div className="va-modal-section">
          <div className="va-modal-section-title">Education &amp; Qualifications</div>
          {eduHtml}
        </div>,
        <div className="va-modal-section">
          <div className="va-modal-section-title">Professional Experience</div>
          {expHtml}
        </div>,
        <div className="va-modal-section">
          <div className="va-modal-section-title">Certifications ({body.certifications?.length || 0})</div>
          {certsHtml}
        </div>,
        <div className="va-modal-section">
          <div className="va-modal-section-title">Verification Documents ({body.documents?.length || 0})</div>
          {docsHtml}
        </div>
      );

      setModalActions(() => {
        if (status === 'pending') {
          return (
            <>
              <button className="va-btn va-btn-approve" onClick={() => processVerification(id, 'APPROVED')}>Approve Supervisor</button>
              <button className="va-btn va-btn-secondary" onClick={() => processVerification(id, 'REQUEST_INFO')}>Request More Info</button>
              <button className="va-btn va-btn-reject" onClick={() => openRejectModal(id)}>Reject</button>
            </>
          );
        }
        return <button className="va-btn va-btn-secondary" onClick={() => closeModal()}>Close</button>;
      });
      setModalTitle('Supervisor Verification Details');
      document.getElementById('vaDetailModal').classList.remove('hidden');
    })
    .catch(() => alert('Failed to load details'));
}

function openRejectModal(id) {
  rejectContext = { type: 'verification', id };
  setRejectReason('');
  setRejectAction(() => confirmReject);
  const modal = document.getElementById('vaRejectModal');
  if (modal) modal.classList.remove('hidden');
}

function closeRejectModal() {
  rejectContext = null;
  const modal = document.getElementById('vaRejectModal');
  if (modal) modal.classList.add('hidden');
}

function confirmReject() {
  const reason = document.getElementById('vaRejectReasonTextarea').value.trim();
  if (!reason) {
    alert('Please provide a rejection reason.');
    return;
  }
  if (rejectContext && rejectContext.type === 'verification') {
    closeRejectModal();
    processVerification(rejectContext.id, 'REJECTED', reason);
  }
}

let rejectContext = null;
let rejectAction = null;
let rejectReason = '';

async function processVerification(id, action, reason) {
  if (action === 'REJECTED' && !reason) {
    alert('Rejection reason is required.');
    return;
  }

  try {
    const res = await fetch(`/api/verification-admin/verification/${id}/process`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ action, rejectionReason: reason || '' }),
    });

    if (res.ok) {
      const actionText = action === 'APPROVED' ? 'approved' : action === 'REJECTED' ? 'rejected' : 'updated';
      alert(`Supervisor ${actionText} successfully`);
      closeModal();
      loadDashboard();
      loadStats().then(loadDashboardQueue);
      loadQueue();
      loadSupervisors();
      loadHistory();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.message || 'Failed to process verification');
    }
  } catch (e) {
    console.error('Error processing verification:', e);
    alert('Error processing verification. Please try again.');
  }
}

function viewDocument(url, name) {
  if (!url) {
    alert('No document URL available.');
    return;
  }
  if (url.startsWith('data:')) {
    const win = window.open();
    if (win) {
      if (url.startsWith('data:image')) {
        const imgType = url.match(/data:([^;]+)/)?.[1] || 'image/jpeg';
        win.document.write(`<html><head><title>${escapeHtml(name || 'Document')}</title></head><body style="margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#f3f4f6;"><img src="${url}" style="max-width:90%;max-height:90%"/></body></html>`);
      } else if (url.startsWith('data:application/pdf')) {
        win.document.write(`<html><head><title>${escapeHtml(name || 'Document')}</title></head><body style="margin:20px;font-family:system-ui;"><embed src="${url}" width="100%" height="90vh" type="application/pdf"/></body></html>`);
      } else {
        const blob = dataURLtoBlob(url);
        const blobUrl = URL.createObjectURL(blob);
        win.location.href = blobUrl;
      }
    }
  } else {
    window.open(url, '_blank');
  }
}

function dataURLtoBlob(dataurl) {
  const arr = dataurl.split(',');
  const mime = arr[0].match(/:(.*?);/)?.[1] || 'application/octet-stream';
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) u8arr[n] = bstr.charCodeAt(n);
  return new Blob([u8arr], { type: mime });
}

function closeModal() {
  document.getElementById('vaDetailModal').classList.add('hidden');
}

async function approveSupervisor(id) {
  openApprovalModal(id);
}

function openApprovalModal(id) {
  approvalId = id;
  const modal = document.getElementById('vaApprovalModal');
  if (modal) modal.classList.add('active');
}

function closeApprovalModal() {
  approvalId = null;
  const modal = document.getElementById('vaApprovalModal');
  if (modal) modal.classList.remove('active');
}

function showSuccessModal() {
  document.getElementById('vaSuccessModal').classList.add('active');
}

function closeSuccessModal() {
  document.getElementById('vaSuccessModal').classList.remove('active');
}

let approvalId = null;

async function confirmApproval() {
  if (!approvalId) return;
  try {
    const res = await fetch(`/api/verification-admin/supervisors/${approvalId}/approve`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    });
    closeApprovalModal();
    if (res.ok) {
      showSuccessModal();
      loadSupervisors();
      loadStats().then(loadDashboardQueue);
      loadQueue();
      loadHistory();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.message || 'Failed to approve supervisor');
    }
  } catch (e) {
    closeApprovalModal();
    console.error('Error approving supervisor:', e);
    alert('Error approving supervisor. Please try again.');
  }
}

async function rejectSupervisor(id) {
  rejectContext = { type: 'supervisor', id };
  setRejectReason('');
  setRejectAction(() => confirmRejectSupervisor);
  document.getElementById('vaRejectModal').classList.remove('hidden');
}

async function confirmRejectSupervisor() {
  const reason = document.getElementById('vaRejectReasonTextarea').value.trim();
  if (!reason) {
    alert('Please provide a rejection reason.');
    return;
  }
  if (rejectContext && rejectContext.type === 'supervisor') {
    const userId = rejectContext.id;
    closeRejectModal();

    try {
      const res = await fetch(`/api/verification-admin/supervisors/${userId}/reject`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ rejectionReason: reason }),
      });
      if (res.ok) {
        alert('Supervisor rejected');
        await loadSupervisors();
        await loadStats().then(loadDashboardQueue);
        await loadQueue();
        await loadHistory();
      } else {
        const errorData = await res.json().catch(() => ({}));
        alert(errorData.message || 'Failed to reject supervisor');
      }
    } catch (e) {
      console.error('Error rejecting supervisor:', e);
      alert('Error rejecting supervisor. Please try again.');
    }
  }
}

function setModalBody(...parts) {
  const { show } = useShowModal();
  if (!show) return;
  const container = document.getElementById('vaModalBody');
  if (!container) return;
  container.innerHTML = parts.map((part) => (part ? part : '')).join('');
}

function useShowModal() {
  const [show] = useState(false);
  return { show };
}

function setModalTitle(title) {
  const titleEl = document.getElementById('vaModalTitle');
  if (titleEl) titleEl.textContent = title;
}

function setModalActions(getActions) {
  const actionsEl = document.getElementById('vaModalActions');
  if (!actionsEl) return;
  actionsEl.innerHTML = getActions ? getActions().props?.children ? getActions().props.children : '' : '';
  // Render directly using innerHTML with button onclick handlers rendered server-side
  // Fallback: store ref and render via React portal is overkill — use direct DOM for modals
}

// Modal state using direct DOM refs (matches original dashboard behavior)
function setRejectReason(val) {
  const el = document.getElementById('vaRejectReasonTextarea');
  if (el) el.value = val;
}

function setRejectAction(action) {
  rejectAction = action;
  const confirmBtn = document.getElementById('vaConfirmRejectBtn');
  if (confirmBtn) confirmBtn.onclick = action;
}

// React modal components rendered as static overlays

function VerificationDetailModal() {
  return (
    <div id="vaDetailModal" className="va-detail-modal hidden">
      <div className="va-detail-content">
        <div className="va-detail-header">
          <h2 id="vaModalTitle">Verification Details</h2>
          <button onClick={closeModal} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer' }}>&times;</button>
        </div>
        <div id="vaModalBody" />
        <div className="va-detail-actions" id="vaModalActions" />
      </div>
    </div>
  );
}

function RejectModal() {
  return (
    <div id="vaRejectModal" className="va-reject-modal hidden">
      <div className="va-reject-content">
        <h3>Reject Verification</h3>
        <p style={{ fontSize: 14, color: '#6B7280', marginBottom: 16 }}>Please provide a reason for rejecting this supervisor's verification. This will be visible to the supervisor.</p>
        <textarea id="vaRejectReasonTextarea" className="va-reject-textarea" placeholder="Enter rejection reason..." />
        <div className="va-reject-actions">
          <button className="va-btn va-btn-secondary" onClick={closeRejectModal}>Cancel</button>
          <button className="va-btn va-btn-reject" id="vaConfirmRejectBtn" onClick={confirmRejectSupervisor}>Reject Supervisor</button>
        </div>
      </div>
    </div>
  );
}

function ApprovalModal() {
  return (
    <div id="vaApprovalModal" className="va-approval-modal-overlay">
      <div className="va-approval-modal">
        <div className="va-approval-icon-wrapper">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>
        <h3 className="va-approval-title">Approve Supervisor Verification?</h3>
        <p className="va-approval-message">You are about to approve this supervisor's verification request. Make sure you have reviewed the submitted information and documents before continuing.</p>
        <div className="va-approval-actions">
          <button className="va-approval-btn va-approval-btn-cancel" onClick={closeApprovalModal}>Cancel</button>
          <button className="va-approval-btn va-approval-btn-confirm" id="vaApprovalConfirmBtn" onClick={confirmApproval}>
            <span className="va-btn-text">Approve Supervisor</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function SuccessModal() {
  return (
    <div id="vaSuccessModal" className="va-success-modal-overlay">
      <div className="va-success-modal">
        <div className="va-success-icon-wrapper">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>
        <h3 className="va-success-title">Supervisor Approved!</h3>
        <p className="va-success-message">The supervisor verification request has been successfully approved.</p>
        <button className="va-success-btn" id="vaSuccessDoneBtn" onClick={closeSuccessModal}>Done</button>
      </div>
    </div>
  );
}
