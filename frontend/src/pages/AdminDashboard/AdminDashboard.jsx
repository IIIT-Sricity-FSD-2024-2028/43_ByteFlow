/**
 * Admin Dashboard — React port of frontend_V0/admin-dashboard/index.html + js/main.js.
 * Full management overview: stats, management grid, complaints & grievances
 * management (search/tabs/filters/CSV), account approvals, and supervisor
 * verifications. Reuses the global Toast + Dialog systems.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getUsers,
  getTasks,
  getIssues,
  getComplaintStats,
  getPendingApprovals,
  getPendingSupervisors,
  approveUser,
  rejectUser,
  approveSupervisor,
  rejectSupervisor,
  updateIssueStatus,
  assignIssue,
  deleteIssue,
} from '../../services/endpoints';
import { showToast } from '../../components/feedback/Toast';
import { dialog } from '../../components/feedback/Dialog';
import { LANDING_URL } from '../../services/storage';
import './AdminDashboard.css';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'in-progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'closed', label: 'Closed' },
];

function getInitials(name) {
  if (!name) return '??';
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function userNameOf(u) {
  return u?.name || `${u?.firstName || ''} ${u?.lastName || ''}`.trim() || `User #${u?.id || '?'}`;
}

export default function AdminDashboard({ onNavigate }) {
  const [stats, setStats] = useState({
    totalUsers: '-',
    activeWorkers: 'Loading...',
    activeSystems: '24 / 26',
    uptime: '92%',
    pendingActions: 0,
    pendingFooter: 'Loading...',
    openComplaints: 0,
    complaintsFooter: 'Loading...',
  });
  const [complaints, setComplaints] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [complaintsError, setComplaintsError] = useState('');
  const [pendingUsers, setPendingUsers] = useState([]);
  const [pendingSupervisors, setPendingSupervisors] = useState([]);
  const [supervisorsError, setSupervisorsError] = useState('');

  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('all');
  const [category, setCategory] = useState('all');

  const [complaintModal, setComplaintModal] = useState(null); // { issue, status, assigneeId, notes, saving, deleting }
  const [reviewModal, setReviewModal] = useState(null); // { record, showRejection, rejectionReason, busy }
  const [approvalBusy, setApprovalBusy] = useState({}); // userId -> 'approve' | 'reject'

  const complaintsRef = useRef(null);

  const userName = localStorage.getItem('userName') || 'Admin';
  const userRole = localStorage.getItem('userRole') || 'Administrator';
  const adminName = userName || 'Admin';

  async function loadAll() {
    const [usersRes, tasksRes, statsRes, issuesRes, pendingRes, supervisorsRes] = await Promise.allSettled([
      getUsers(),
      getTasks(),
      getComplaintStats(),
      getIssues(),
      getPendingApprovals(),
      getPendingSupervisors(),
    ]);

    const users = usersRes.status === 'fulfilled' && Array.isArray(usersRes.value) ? usersRes.value : [];
    const activeWorkers = users.filter((u) => u.role === 'Worker' && u.status === 'active').length + ' active workers';

    const tasks = tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value) ? tasksRes.value : [];
    const taskPending = tasks.filter((t) => t.status === 'Pending').length;

    if (issuesRes.status === 'fulfilled' && Array.isArray(issuesRes.value)) {
      const issues = issuesRes.value;
      setComplaints(issues);
      setStaffList(users.filter((u) => u.role === 'Supervisor' || u.role === 'Admin'));
      setComplaintsError('');
    } else {
      setComplaintsError('Failed to load complaints.');
    }

    let openComplaints = 0;
    let complaintsFooter = 'Loading...';
    if (statsRes.status === 'fulfilled' && statsRes.value) {
      const s = statsRes.value;
      openComplaints = (s.open || 0) + (s.inProgress || 0);
      complaintsFooter =
        (s.highPriority || 0) > 0
          ? `${s.highPriority} urgent / high`
          : `${s.resolved || 0} resolved total`;
    } else if (Array.isArray(issuesRes.value)) {
      const issues = issuesRes.value;
      const highCount = issues.filter((i) => (i.priority || '').toLowerCase() === 'high').length;
      openComplaints = issues.filter(
        (i) => i.status === 'open' || i.status === 'in-progress' || i.status === 'in_progress',
      ).length;
      complaintsFooter = highCount > 0 ? `${highCount} high priority` : 'Normal operational load';
    }

    const pendingArr = pendingRes.status === 'fulfilled' && Array.isArray(pendingRes.value) ? pendingRes.value : [];
    setPendingUsers(pendingArr);

    const supervisorsArr =
      supervisorsRes.status === 'fulfilled' && Array.isArray(supervisorsRes.value) ? supervisorsRes.value : [];
    setPendingSupervisors(supervisorsArr);
    setSupervisorsError(
      supervisorsRes.status === 'rejected' ? 'Unable to load pending supervisors. Please try again later.' : '',
    );

    const pendingActions = taskPending + pendingArr.length;
    setStats({
      totalUsers: users.length.toLocaleString(),
      activeWorkers,
      activeSystems: '24 / 26',
      uptime: '92%',
      pendingActions,
      pendingFooter: pendingActions > 0 ? 'Requires attention' : 'All caught up',
      openComplaints,
      complaintsFooter,
    });
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = async () => {
    const confirmed = await dialog.confirm('Are you sure you want to logout from your account?', {
      title: 'Logout',
      confirmText: 'Logout',
      cancelText: 'Cancel',
    });
    if (!confirmed) return;
    localStorage.clear();
    window.location.assign('/select-role');
  };

  const scrollToComplaints = () => {
    if (complaintsRef.current) complaintsRef.current.scrollIntoView({ behavior: 'smooth' });
  };

  const managementCardClick = (label) => {
    showToast(`${label} management is coming in the next iteration.`, 'warning', 4500);
  };

  // ---------- Complaints ----------

  const counts = useMemo(() => {
    const open = complaints.filter((c) => (c.status || '').toLowerCase() === 'open').length;
    const inProgress = complaints.filter((c) => {
      const s = (c.status || '').toLowerCase();
      return s === 'in-progress' || s === 'in_progress';
    }).length;
    const resolved = complaints.filter((c) => (c.status || '').toLowerCase() === 'resolved').length;
    const closed = complaints.filter((c) => (c.status || '').toLowerCase() === 'closed').length;
    return { all: complaints.length, open, 'in-progress': inProgress, resolved, closed };
  }, [complaints]);

  const activeCount = counts.open + counts['in-progress'];

  const filteredComplaints = useMemo(() => {
    const q = search.toLowerCase().trim();
    return complaints.filter((item) => {
      const status = (item.status || '').toLowerCase();
      const matchesTab =
        tab === 'all' ||
        (tab === 'open' && status === 'open') ||
        (tab === 'in-progress' && (status === 'in-progress' || status === 'in_progress')) ||
        (tab === 'resolved' && status === 'resolved') ||
        (tab === 'closed' && status === 'closed');
      if (!matchesTab) return false;

      if (priority !== 'all' && (item.priority || '').toLowerCase() !== priority.toLowerCase()) return false;
      if (category !== 'all' && (item.category || '').toLowerCase() !== category.toLowerCase()) return false;

      if (q) {
        const haystack = [
          String(item.id),
          item.title,
          item.description,
          item.location,
          item.reporter?.name,
          item.reporterName,
          item.assignee?.name,
          item.assigneeName,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [complaints, tab, search, priority, category]);

  const openComplaintModal = (issue) => {
    setComplaintModal({
      issue,
      status: issue.status === 'in_progress' ? 'in-progress' : issue.status || 'open',
      assigneeId: issue.assigneeId || issue.assignee?.id || '',
      notes: issue.resolutionNotes || '',
      saving: false,
      deleting: false,
    });
  };

  const closeComplaintModal = () => setComplaintModal(null);

  const saveComplaint = async () => {
    if (!complaintModal) return;
    const { issue, status, assigneeId, notes } = complaintModal;
    setComplaintModal((m) => ({ ...m, saving: true }));
    try {
      await updateIssueStatus(issue.id, status, (notes || '').trim(), adminName);
      if (assigneeId) {
        await assignIssue(issue.id, parseInt(assigneeId, 10), adminName);
      }
      showToast(`Ticket #${issue.id} updated successfully.`, 'success');
      setComplaintModal(null);
      await loadAll();
    } catch (error) {
      showToast(error.message || 'Failed to update complaint', 'error');
      setComplaintModal((m) => (m ? { ...m, saving: false } : m));
    }
  };

  const deleteComplaint = async () => {
    if (!complaintModal) return;
    const { issue } = complaintModal;
    const confirmed = await dialog.confirm(`Are you sure you want to permanently delete Ticket #${issue.id}?`, {
      title: 'Delete Ticket',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      destructive: true,
    });
    if (!confirmed) return;
    setComplaintModal((m) => ({ ...m, deleting: true }));
    try {
      await deleteIssue(issue.id);
      showToast(`Ticket #${issue.id} deleted.`, 'success');
      setComplaintModal(null);
      await loadAll();
    } catch (error) {
      showToast(error.message || 'Failed to delete complaint', 'error');
      setComplaintModal((m) => (m ? { ...m, deleting: false } : m));
    }
  };

  const exportComplaintsCSV = () => {
    const items = filteredComplaints;
    if (items.length === 0) {
      showToast('No complaints to export.', 'warning');
      return;
    }
    const headers = [
      'Ticket ID',
      'Title',
      'Description',
      'Category',
      'Priority',
      'Status',
      'Location',
      'Reporter Name',
      'Reporter Role',
      'Assigned To',
      'Resolution Notes',
      'Created At',
    ];
    const q = (v) => `"${(v || '').replace(/"/g, '""')}"`;
    const rows = items.map((c) => [
      c.id,
      q(c.title),
      q(c.description),
      c.category || '',
      c.priority || '',
      c.status || '',
      q(c.location),
      q(c.reporter?.name || c.reporterName),
      c.reporter?.role || c.reporterRole || '',
      q(c.assignee?.name || c.assigneeName || 'Unassigned'),
      q(c.resolutionNotes),
      c.createdAt || '',
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `farmops-complaints-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${items.length} complaints to CSV.`, 'success');
  };

  // ---------- Account approvals ----------

  const approveAccount = async (user) => {
    setApprovalBusy((b) => ({ ...b, [user.id]: 'approve' }));
    try {
      await approveUser(user.id);
      showToast('Account approved successfully! User can now log in.', 'success');
      setPendingUsers((list) => list.map((u) => (u.id === user.id ? { ...u, _approved: true } : u)));
    } catch (error) {
      showToast(error.message || 'Failed to approve account', 'error');
    } finally {
      setApprovalBusy((b) => {
        const next = { ...b };
        delete next[user.id];
        return next;
      });
    }
  };

  const rejectAccount = async (user) => {
    const name = userNameOf(user);
    const confirmed = await dialog.confirm(
      `Are you sure you want to reject ${name}'s account? This will permanently delete their registration.`,
      { title: 'Reject Account', confirmText: 'Reject', cancelText: 'Cancel', destructive: true },
    );
    if (!confirmed) return;
    setApprovalBusy((b) => ({ ...b, [user.id]: 'reject' }));
    try {
      await rejectUser(user.id);
      showToast('Account rejected and removed.', 'success');
      setPendingUsers((list) => list.filter((u) => u.id !== user.id));
    } catch (error) {
      showToast(error.message || 'Failed to reject account', 'error');
    } finally {
      setApprovalBusy((b) => {
        const next = { ...b };
        delete next[user.id];
        return next;
      });
    }
  };

  // ---------- Supervisor verifications ----------

  const openReviewModal = (record) => {
    setReviewModal({ record, showRejection: false, rejectionReason: '', busy: false });
  };

  const approveReview = async () => {
    if (!reviewModal) return;
    setReviewModal((m) => ({ ...m, busy: true }));
    try {
      await approveSupervisor(reviewModal.record.userId);
      showToast('Supervisor approved. They are now visible to farmers.', 'success');
      setReviewModal(null);
      await loadAll();
    } catch (error) {
      showToast(error.message || 'Failed to approve verification', 'error');
      setReviewModal((m) => (m ? { ...m, busy: false } : m));
    }
  };

  const rejectReview = async () => {
    if (!reviewModal) return;
    if (!reviewModal.showRejection) {
      setReviewModal((m) => ({ ...m, showRejection: true }));
      showToast('Please enter the rejection reason and click Reject again.', 'warning');
      return;
    }
    const reason = reviewModal.rejectionReason.trim();
    if (!reason) {
      showToast('Please enter a rejection reason.', 'error');
      return;
    }
    setReviewModal((m) => ({ ...m, busy: true }));
    try {
      await rejectSupervisor(reviewModal.record.userId, reason);
      showToast('Supervisor application rejected.', 'success');
      setReviewModal(null);
      await loadAll();
    } catch (error) {
      showToast(error.message || 'Failed to reject verification', 'error');
      setReviewModal((m) => (m ? { ...m, busy: false } : m));
    }
  };

  // ---------- Render helpers ----------

  const renderStatusBadge = (issue) => {
    const raw = (issue.status || 'open').toLowerCase();
    const cls = raw === 'in_progress' ? 'in-progress' : raw;
    const label =
      raw === 'in-progress' || raw === 'in_progress'
        ? 'In Progress'
        : raw.charAt(0).toUpperCase() + raw.slice(1);
    return <span className={`admin-badge-status ${cls}`}>{label}</span>;
  };

  const renderPriorityBadge = (issue) => {
    const raw = (issue.priority || 'Medium').toLowerCase();
    const cls = raw === 'high' ? 'high' : raw === 'low' ? 'low' : 'medium';
    const label = raw.charAt(0).toUpperCase() + raw.slice(1);
    return <span className={`admin-badge-priority ${cls}`}>{label}</span>;
  };

  return (
    <div className="admin-dashboard">
      <header className="admin-header">
        <div className="admin-header-container">
          <div className="admin-header-left">
            <div className="admin-header-logo">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <div className="admin-header-title">
              <h1>Admin Dashboard</h1>
              <p>System Control &amp; Management</p>
            </div>
          </div>
          <div className="admin-header-right">
            <div className="admin-header-user">
              <div className="admin-header-user-avatar">{getInitials(userName) || 'SU'}</div>
              <div className="admin-header-user-info">
                <span className="admin-header-user-name">{userName}</span>
                <span className="admin-header-user-role">{userRole}</span>
              </div>
            </div>
            <div className="admin-header-divider" />
            <button className="admin-btn-icon" title="Logout" onClick={handleLogout}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="admin-main-content">
        {/* Stats */}
        <section className="admin-stats-grid">
          <div className="admin-stat-card">
            <div className="admin-stat-card-header">
              <div className="admin-stat-card-info">
                <span className="admin-stat-card-label">Total Users</span>
                <span className="admin-stat-card-value">{stats.totalUsers}</span>
              </div>
              <div className="admin-stat-card-icon green">
                <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
            </div>
            <div className="admin-stat-card-footer">{stats.activeWorkers}</div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-card-header">
              <div className="admin-stat-card-info">
                <span className="admin-stat-card-label">Active Systems</span>
                <span className="admin-stat-card-value">{stats.activeSystems}</span>
              </div>
              <div className="admin-stat-card-icon blue">
                <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                  <line x1="8" y1="21" x2="16" y2="21" />
                  <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
              </div>
            </div>
            <div className="admin-stat-card-footer">{stats.uptime} System Uptime</div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-card-header">
              <div className="admin-stat-card-info">
                <span className="admin-stat-card-label">Pending Actions</span>
                <span className="admin-stat-card-value">{stats.pendingActions}</span>
              </div>
              <div className="admin-stat-card-icon orange">
                <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
            </div>
            <div className="admin-stat-card-footer">{stats.pendingFooter}</div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-card-header">
              <div className="admin-stat-card-info">
                <span className="admin-stat-card-label">Open Complaints</span>
                <span className="admin-stat-card-value">{stats.openComplaints}</span>
              </div>
              <div className="admin-stat-card-icon red">
                <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
            </div>
            <div className="admin-stat-card-footer">
              {stats.complaintsFooter}
            </div>
          </div>
        </section>

        {/* Management grid */}
        <section className="admin-section">
          <div className="admin-section-header">
            <h2>Management</h2>
            <div className="admin-section-divider" />
          </div>
          <div className="admin-management-grid">
            <button className="admin-management-card" onClick={() => window.location.assign('/admin/support')}>
              <div className="admin-management-card-header">
                <div className="admin-management-card-icon" style={{ background: 'rgba(37, 99, 235, 0.15)', color: '#2563EB' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    <path d="M9 9h6M9 13h4" />
                  </svg>
                </div>
                <h3 className="admin-management-card-title">Support Management</h3>
              </div>
              <p className="admin-management-card-desc">
                Customer care agents, support tickets, categories, SLA targets, knowledge base and customer satisfaction.
              </p>
            </button>
            <button className="admin-management-card" onClick={scrollToComplaints}>
              <div className="admin-management-card-header">
                <div className="admin-management-card-icon" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#EF4444' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                </div>
                <h3 className="admin-management-card-title">Complaints Management</h3>
              </div>
              <p className="admin-management-card-desc">
                Review, triage, assign, and resolve field complaints and issues filed across all farms.
              </p>
            </button>

            <button className="admin-management-card" onClick={() => managementCardClick('User')}>
              <div className="admin-management-card-header">
                <div className="admin-management-card-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <h3 className="admin-management-card-title">User Management</h3>
              </div>
              <p className="admin-management-card-desc">
                Add, edit, block, or remove system users across all roles and departments.
              </p>
            </button>

            <button className="admin-management-card" onClick={() => managementCardClick('Roles & Permissions')}>
              <div className="admin-management-card-header">
                <div className="admin-management-card-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </div>
                <h3 className="admin-management-card-title">Roles &amp; Permissions</h3>
              </div>
              <p className="admin-management-card-desc">
                Configure access control matrices and define module-level permissions.
              </p>
            </button>

            <button className="admin-management-card" onClick={() => managementCardClick('Audit Logs')}>
              <div className="admin-management-card-header">
                <div className="admin-management-card-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                    <polyline points="10 9 9 9 8 9" />
                  </svg>
                </div>
                <h3 className="admin-management-card-title">Audit Logs</h3>
              </div>
              <p className="admin-management-card-desc">
                View and export immutable system-wide activity tracking and events.
              </p>
            </button>
          </div>
        </section>

        {/* Complaints & Grievances */}
        <section className="admin-section" ref={complaintsRef}>
          <div className="admin-section-header">
            <h2>Complaints &amp; Grievances Management</h2>
            <span className="admin-approvals-count-badge">{activeCount} active</span>
            <div className="admin-section-divider" />
          </div>

          <div className="admin-complaints-toolbar">
            <div className="admin-complaints-toolbar-top">
              <div className="admin-complaints-search">
                <svg className="admin-complaints-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  placeholder="Search by Ticket ID, title, description, reporter, location..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="admin-complaints-tabs">
                {STATUS_TABS.map((t) => (
                  <button
                    key={t.key}
                    className={`admin-complaint-tab-btn${tab === t.key ? ' active' : ''}`}
                    onClick={() => setTab(t.key)}
                  >
                    {t.label} <span className="admin-complaint-tab-badge">{counts[t.key]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="admin-complaints-filters-row">
              <div className="admin-complaints-filter-item">
                <span>Priority:</span>
                <select className="admin-complaints-filter-select" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="all">All Priorities</option>
                  <option value="High">High / Critical</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              <div className="admin-complaints-filter-item">
                <span>Category:</span>
                <select className="admin-complaints-filter-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="all">All Categories</option>
                  <option value="equipment">Equipment Problem</option>
                  <option value="crop">Crop / Pest / Disease</option>
                  <option value="infrastructure">Infrastructure</option>
                  <option value="water">Water Issue</option>
                  <option value="resources">Resources</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <button className="admin-btn-export-complaints" onClick={exportComplaintsCSV}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Export CSV
              </button>
            </div>
          </div>

          <div className="admin-approvals-container">
            <div className="admin-table-container">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '70px' }}>Ticket</th>
                    <th>Complaint Details</th>
                    <th>Reported By</th>
                    <th>Assigned Staff</th>
                    <th style={{ width: '110px' }}>Priority</th>
                    <th style={{ width: '120px' }}>Status</th>
                    <th style={{ width: '130px' }}>Date</th>
                    <th style={{ width: '140px', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {!complaints.length && !complaintsError ? (
                    <tr>
                      <td colSpan="8" className="admin-table-state">
                        {complaintsError ? `Failed to load complaints. ${complaintsError}` : 'Loading complaints and grievances...'}
                      </td>
                    </tr>
                  ) : (
                    filteredComplaints.map((issue) => {
                      const reporterName =
                        issue.reporter?.name || issue.reporterName || `User #${issue.reporterId || '?'}`;
                      const reporterRole = issue.reporter?.role || issue.reporterRole || 'Farmer';
                      const assigneeName = issue.assignee?.name || issue.assigneeName || null;
                      const date = issue.createdAt
                        ? new Date(issue.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : 'Recent';
                      return (
                        <tr key={issue.id}>
                          <td style={{ fontWeight: 700 }} className="admin-ticket-id">#{issue.id}</td>
                          <td>
                            <div className="admin-complaint-title">{issue.title || 'Untitled Complaint'}</div>
                            <div className="admin-complaint-desc">
                              {issue.description || 'No description provided'}
                            </div>
                            <div className="admin-complaint-tags">
                              <span className="admin-badge-category-pill">{issue.category || 'General'}</span>
                              {issue.location ? <span className="admin-complaint-location">📍 {issue.location}</span> : null}
                            </div>
                          </td>
                          <td>
                            <div className="admin-user-cell">
                              <div className="admin-user-avatar">{getInitials(reporterName)}</div>
                              <div>
                                <div className="admin-name-sm">{reporterName}</div>
                                <div className="admin-muted-sm">{reporterRole}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            {assigneeName ? (
                              <span className="admin-assignee">{assigneeName}</span>
                            ) : (
                              <span className="admin-unassigned">Unassigned</span>
                            )}
                          </td>
                          <td>{renderPriorityBadge(issue)}</td>
                          <td>{renderStatusBadge(issue)}</td>
                          <td className="admin-muted-sm">{date}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button className="admin-btn-approve" onClick={() => openComplaintModal(issue)}>
                              Triage
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {filteredComplaints.length === 0 && complaints.length > 0 && (
              <div className="admin-approvals-empty">
                <div className="admin-approvals-empty-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </div>
                <p className="admin-approvals-empty-title">No complaints found</p>
                <p className="admin-approvals-empty-desc">
                  All farm operations complaints have been resolved or filtered out.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Account Approvals */}
        <section className="admin-section">
          <div className="admin-section-header">
            <h2>Account Approvals</h2>
            <span className="admin-approvals-count-badge">{pendingUsers.length} pending</span>
            <div className="admin-section-divider" />
          </div>
          <div className="admin-approvals-container">
            {pendingUsers.length > 0 ? (
              <div className="admin-table-container">
                <table>
                  <thead>
                    <tr>
                      <th className="admin-col-user">User</th>
                      <th className="admin-col-role">Role</th>
                      <th style={{ width: '160px' }}>Registered</th>
                      <th style={{ width: '140px' }}>Status</th>
                      <th style={{ width: '200px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingUsers.map((user) => {
                      const busy = approvalBusy[user.id];
                      return (
                        <tr key={user.id}>
                          <td>
                            <div className="admin-user-cell">
                              <div className="admin-user-avatar">{getInitials(userNameOf(user))}</div>
                              <div className="admin-user-info">
                                <span className="admin-user-name">{userNameOf(user)}</span>
                                <span className="admin-user-email">{user.email || user.phone || '—'}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="admin-badge admin-badge-supervisor">{user.role}</span>
                          </td>
                          <td>
                            <span className="admin-timestamp">
                              {formatDate(user.createdAt || user.joinedDate)}
                            </span>
                          </td>
                          <td>
                            {user._approved ? (
                              <span className="admin-badge admin-badge-active">Approved</span>
                            ) : (
                              <span className="admin-badge admin-badge-pending">Pending</span>
                            )}
                          </td>
                          <td>
                            {user._approved ? (
                              <span className="admin-approved-text">Account activated</span>
                            ) : (
                              <div className="admin-approval-actions">
                                <button
                                  className="admin-btn-approve"
                                  disabled={Boolean(busy)}
                                  onClick={() => approveAccount(user)}
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="20 6 9 17 4 12" />
                                  </svg>
                                  {busy === 'approve' ? 'Approving...' : 'Approve'}
                                </button>
                                <button
                                  className="admin-btn-reject"
                                  disabled={Boolean(busy)}
                                  onClick={() => rejectAccount(user)}
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <line x1="18" y1="6" x2="6" y2="18" />
                                    <line x1="6" y1="6" x2="18" y2="18" />
                                  </svg>
                                  {busy === 'reject' ? 'Rejecting...' : 'Reject'}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="admin-approvals-empty">
                <div className="admin-approvals-empty-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </div>
                <p className="admin-approvals-empty-title">All caught up!</p>
                <p className="admin-approvals-empty-desc">There are no pending account approvals at this time.</p>
              </div>
            )}
          </div>
        </section>

        {/* Supervisor Approval Requests */}
        <section className="admin-section">
          <div className="admin-section-header">
            <h2>Supervisor Approval Requests</h2>
            <span className="admin-approvals-count-badge">{pendingSupervisors.length} pending</span>
            <div className="admin-section-divider" />
          </div>
          <div className="admin-approvals-container">
            {pendingSupervisors.length > 0 ? (
              <div className="admin-table-container">
                <table>
                  <thead>
                    <tr>
                      <th className="admin-col-user">Supervisor</th>
                      <th>Education</th>
                      <th style={{ width: '160px' }}>Registered</th>
                      <th style={{ width: '140px' }}>Status</th>
                      <th style={{ width: '240px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingSupervisors.map((item) => (
                      <tr key={item.userId}>
                        <td>
                          <div className="admin-user-cell">
                            <div className="admin-user-avatar">{getInitials(item.user?.name)}</div>
                            <div className="admin-user-info">
                              <span className="admin-user-name">{item.user?.name || 'Supervisor'}</span>
                              <span className="admin-user-email">{item.user?.email || item.user?.phone || '—'}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="admin-name-sm">{item.education?.highestQualification || '—'}</div>
                          <div className="admin-muted-sm">{item.education?.institution || '—'}</div>
                        </td>
                        <td>
                          <span className="admin-timestamp">{formatDate(item.registeredAt)}</span>
                        </td>
                        <td>
                          <span className="admin-badge admin-badge-pending">PENDING</span>
                          {!item.documentsSubmitted && (
                            <div className="admin-no-docs">No documents submitted</div>
                          )}
                        </td>
                        <td>
                          <button className="admin-btn-review" onClick={() => openReviewModal(item)}>
                            Review Application
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="admin-approvals-empty">
                <div className="admin-approvals-empty-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="admin-approvals-empty-title">No pending supervisors</p>
                <p className="admin-approvals-empty-desc">
                  {supervisorsError || 'All supervisor registrations have been reviewed.'}
                </p>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Complaint Detail & Triage Modal */}
      {complaintModal && (
        <div className="admin-modal-overlay" onClick={(e) => e.target === e.currentTarget && closeComplaintModal()}>
          <div className="admin-modal admin-modal-wide">
            <h3 className="admin-modal-title">
              Ticket #{complaintModal.issue.id}: {complaintModal.issue.title || 'Complaint'}
            </h3>
            <p className="admin-modal-subtitle">
              Filed on{' '}
              {complaintModal.issue.createdAt
                ? new Date(complaintModal.issue.createdAt).toLocaleString()
                : 'N/A'}
            </p>

            <div className="admin-modal-body">
              <div className="admin-complaint-meta-grid">
                <div>
                  <div className="admin-meta-label">Reporter Information</div>
                  <div className="admin-meta-name">
                    {complaintModal.issue.reporter?.name ||
                      complaintModal.issue.reporterName ||
                      `User #${complaintModal.issue.reporterId || '?'}`}{' '}
                    <span className="admin-meta-role">
                      ({complaintModal.issue.reporter?.role || complaintModal.issue.reporterRole || 'Farmer'})
                    </span>
                  </div>
                  <div className="admin-meta-sub">
                    ✉️ {complaintModal.issue.reporter?.email || 'N/A'} | 📞{' '}
                    {complaintModal.issue.reporter?.phone || 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="admin-meta-label">Ticket Metadata</div>
                  <div className="admin-meta-name">
                    Category: <strong>{complaintModal.issue.category || 'General'}</strong> | Priority:{' '}
                    <strong>{complaintModal.issue.priority || 'Medium'}</strong>
                  </div>
                  <div className="admin-meta-sub">
                    Location: 📍 {complaintModal.issue.location || 'Farm Main'}
                  </div>
                </div>
              </div>

              <div className="admin-desc-block">
                <div className="admin-meta-label">Complaint Description</div>
                <div className="admin-desc-box">
                  {complaintModal.issue.description || 'No description provided.'}
                </div>
              </div>

              <div>
                <div className="admin-meta-label">Audit Trail &amp; History</div>
                <div className="admin-complaint-timeline">
                  {Array.isArray(complaintModal.issue.history) && complaintModal.issue.history.length > 0 ? (
                    complaintModal.issue.history.map((h, idx) => (
                      <div className="admin-complaint-timeline-item" key={idx}>
                        <div className="admin-complaint-timeline-action">{h.action || 'Updated'}</div>
                        <div className="admin-complaint-timeline-meta">
                          by {h.user || 'System'} • {h.date ? new Date(h.date).toLocaleString() : ''}
                        </div>
                        {h.notes ? (
                          <div className="admin-complaint-timeline-note">Remarks: {h.notes}</div>
                        ) : null}
                      </div>
                    ))
                  ) : (
                    <div className="admin-muted-sm">No previous history records.</div>
                  )}
                </div>
              </div>

              <div className="admin-action-form">
                <div className="admin-action-form-row">
                  <div>
                    <label className="admin-form-label">Status:</label>
                    <select
                      className="admin-form-input"
                      value={complaintModal.status}
                      onChange={(e) => setComplaintModal((m) => ({ ...m, status: e.target.value }))}
                    >
                      <option value="open">Open</option>
                      <option value="in-progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                  <div>
                    <label className="admin-form-label">Assign Staff:</label>
                    <select
                      className="admin-form-input"
                      value={complaintModal.assigneeId}
                      onChange={(e) => setComplaintModal((m) => ({ ...m, assigneeId: e.target.value }))}
                    >
                      <option value="">-- Unassigned --</option>
                      {staffList.map((u) => (
                        <option key={u.id} value={u.id}>
                          {userNameOf(u)} ({u.role})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="admin-form-label">Admin Resolution Remarks / Notes:</label>
                  <textarea
                    className="admin-form-textarea"
                    placeholder="Add resolution details, corrective actions taken, or remarks..."
                    value={complaintModal.notes}
                    onChange={(e) => setComplaintModal((m) => ({ ...m, notes: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div className="admin-modal-actions">
              <button
                className="admin-btn-delete"
                disabled={complaintModal.deleting}
                onClick={deleteComplaint}
              >
                {complaintModal.deleting ? 'Deleting...' : 'Delete'}
              </button>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button className="admin-btn-secondary" onClick={closeComplaintModal}>
                  Close
                </button>
                <button
                  className="admin-btn-save"
                  disabled={complaintModal.saving}
                  onClick={saveComplaint}
                >
                  {complaintModal.saving ? 'Saving...' : 'Save & Update'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Supervisor Review Modal */}
      {reviewModal && (
        <div
          className="admin-modal-overlay"
          onClick={(e) => e.target === e.currentTarget && setReviewModal(null)}
        >
          <div className="admin-modal admin-modal-wide">
            <h3 className="admin-modal-title">Review Supervisor Registration</h3>
            <p className="admin-modal-subtitle">
              Applicant: {reviewModal.record.user?.name || 'Supervisor'} (
              {reviewModal.record.user?.email || ''})
            </p>

            <div className="admin-modal-body">
              {!reviewModal.record.documentsSubmitted && (
                <div className="admin-review-warning">
                  <strong>⚠️ No verification documents submitted</strong>
                  <p>
                    This supervisor registered but has not uploaded qualifications yet. You can still
                    approve or reject the account.
                  </p>
                </div>
              )}

              <div className="admin-review-block">
                <div className="admin-review-heading">Account Details</div>
                <p><strong>Name:</strong> {reviewModal.record.user?.name || '—'}</p>
                <p><strong>Email:</strong> {reviewModal.record.user?.email || '—'}</p>
                <p><strong>Phone:</strong> {reviewModal.record.user?.phone || '—'}</p>
                <p><strong>Registered:</strong> {formatDate(reviewModal.record.registeredAt)}</p>
              </div>

              <div className="admin-review-block">
                <div className="admin-review-heading">Educational Qualifications</div>
                <p><strong>Highest Qualification:</strong> {reviewModal.record.education?.highestQualification || '—'}</p>
                <p><strong>Institution:</strong> {reviewModal.record.education?.institution || '—'}</p>
                <p><strong>Field of Study:</strong> {reviewModal.record.education?.fieldOfStudy || '—'}</p>
                <p><strong>Graduation Year:</strong> {reviewModal.record.education?.graduationYear || '—'}</p>
              </div>

              <div className="admin-review-block">
                <div className="admin-review-heading">Relevant Certifications &amp; Accreditations</div>
                {(() => {
                  const certs =
                    reviewModal.record.certifications && reviewModal.record.certifications.length > 0
                      ? reviewModal.record.certifications
                      : reviewModal.record.education?.certificationsList || [];
                  if (certs.length > 0) {
                    return (
                      <div className="admin-cert-list">
                        {certs.map((cert, idx) => (
                          <div className="admin-cert-item" key={idx}>
                            <div className="admin-cert-head">
                              <strong>📜 {cert.name || `Certificate #${idx + 1}`}</strong>
                              {cert.documentUrl ? (
                                <a href={cert.documentUrl} target="_blank" rel="noreferrer">
                                  📄 View Certificate
                                </a>
                              ) : (
                                <span className="admin-muted-sm">No document attached</span>
                              )}
                            </div>
                            {cert.description ? <p className="admin-cert-desc">"{cert.description}"</p> : null}
                          </div>
                        ))}
                      </div>
                    );
                  }
                  return (
                    <p className="admin-muted-sm">
                      {reviewModal.record.education?.certifications || 'None submitted'}
                    </p>
                  );
                })()}
              </div>

              <div className="admin-review-block">
                <div className="admin-review-heading">Professional Experience</div>
                <p><strong>Previous Employers:</strong> {reviewModal.record.experience?.previousEmployers || '—'}</p>
                <p><strong>Years of Experience:</strong> {reviewModal.record.experience?.yearsOfExperience || '—'}</p>
                <p><strong>Skills / Specialization:</strong> {reviewModal.record.experience?.skills || '—'}</p>
              </div>

              <div className="admin-review-block">
                <div className="admin-review-heading">
                  General Verification Documents ({reviewModal.record.documents?.length || 0})
                </div>
                {reviewModal.record.documents && reviewModal.record.documents.length > 0 ? (
                  <div className="admin-cert-list">
                    {reviewModal.record.documents.map((doc, idx) => (
                      <div className="admin-cert-item" key={idx}>
                        <div className="admin-cert-head">
                          <div>
                            <strong>{doc.name}</strong>{' '}
                            <span className="admin-muted-sm">({doc.typeLabel || doc.type})</span>
                          </div>
                          {doc.url ? (
                            <a href={doc.url} target="_blank" rel="noreferrer">
                              View File
                            </a>
                          ) : (
                            <span className="admin-muted-sm">No URL</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="admin-muted-sm">None submitted</p>
                )}
              </div>

              {reviewModal.showRejection && (
                <div className="admin-rejection-box">
                  <label className="admin-rejection-label">Reason for Rejection:</label>
                  <textarea
                    className="admin-form-textarea admin-rejection-input"
                    placeholder="Provide details on why the application was rejected..."
                    value={reviewModal.rejectionReason}
                    onChange={(e) => setReviewModal((m) => ({ ...m, rejectionReason: e.target.value }))}
                    autoFocus
                  />
                </div>
              )}
            </div>

            <div className="admin-modal-actions">
              <button className="admin-btn-secondary" onClick={() => setReviewModal(null)}>
                Close
              </button>
              <button
                className="admin-btn-reject-solid"
                disabled={reviewModal.busy}
                onClick={rejectReview}
              >
                {reviewModal.showRejection
                  ? reviewModal.busy
                    ? 'Rejecting...'
                    : 'Confirm Rejection'
                  : 'Reject Application'}
              </button>
              <button className="admin-btn-save" disabled={reviewModal.busy} onClick={approveReview}>
                {reviewModal.busy ? 'Approving...' : 'Approve & Verify'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}