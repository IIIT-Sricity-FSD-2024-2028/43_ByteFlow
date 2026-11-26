import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../../components/Modal/Modal';
import TaskCard from '../../components/TaskCard/TaskCard';
import WeeklyAttendance from '../../components/WeeklyAttendance/WeeklyAttendance';
import Notifications from '../../components/Notifications/Notifications';
import NotificationBell from '../../components/layout/NotificationBell';
import WeatherWidget from '../../components/WeatherWidget/WeatherWidget';
import { useToast } from '../../components/feedback/ToastProvider';
import { useAuth } from '../../features/auth/useAuth';
import { useAttendance, useCheckInOut } from '../../features/attendance/hooks';
import RatingBadge from '../../features/ratings/RatingBadge';
import { useWorkerTasks } from '../../features/tasks/hooks';
import { useWorkerRequests } from '../../features/people/hooks';
import { useMyWorkerPayments } from '../../features/payments/hooks';
import useAsyncData from '../../hooks/useAsyncData';
import useSocketEvent from '../../hooks/useSocketEvent';
import { api } from '../../services/apiClient';
import { markMessageAsRead } from '../../services/endpoints';
import './WorkerDashboard.css';

const ACTIVE_STATUSES = ['present', 'approved', 'pending_checkout'];
import { getTestDate } from '../../services/storage';
import { goTo } from '../../services/navigation';

const todayISO = () => getTestDate() || new Date().toISOString().split('T')[0];

function hoursBetween(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const [inH, inM] = checkIn.split(':').map(Number);
  const [outH, outM] = checkOut.split(':').map(Number);
  return Math.max(0, (outH * 60 + outM - (inH * 60 + inM)) / 60);
}

const QUICK_ACTIONS = [
  {
    key: 'schedule',
    to: '/worker/schedule',
    label: 'View My Schedule',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    key: 'attendance',
    to: '/worker/attendance',
    label: 'Attendance',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
  },
  {
    key: 'issues',
    to: '/worker/issues',
    label: 'My Issues',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="8" y1="6" x2="21" y2="6" />
        <line x1="8" y1="12" x2="21" y2="12" />
        <line x1="8" y1="18" x2="21" y2="18" />
        <line x1="3" y1="6" x2="3.01" y2="6" />
        <line x1="3" y1="12" x2="3.01" y2="12" />
        <line x1="3" y1="18" x2="3.01" y2="18" />
      </svg>
    ),
  },
  {
    key: 'wages',
    to: '/worker/wages',
    label: 'My Wages',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="12" y1="1" x2="12" y2="23" />
        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
  },
  {
    key: 'requests',
    to: '/worker/requests',
    label: 'Requests & Invitations',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8M8 17h8" />
      </svg>
    ),
  },
  {
    key: 'support',
    to: '/worker/support',
    label: 'Help & Support',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3.5" />
        <path d="M5.6 5.6l3.8 3.8M14.6 14.6l3.8 3.8M18.4 5.6l-3.8 3.8M9.4 14.6l-3.8 3.8" />
      </svg>
    ),
  },
];

export default function WorkerDashboard() {
  const { user, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const { tasks, loading: tasksLoading, error: tasksError, reload: reloadTasks } = useWorkerTasks(user?.id);
  const { records, reload: reloadAttendance } = useAttendance(user?.id);
  const { payments, reload: reloadPayments } = useMyWorkerPayments();
  const {
    requests: farmerRequests,
    invitations,
    loading: farmersLoading,
    error: farmersError,
  } = useWorkerRequests();
  const { data: messages, reload: reloadMessages } = useAsyncData(
    useCallback(() => (user?.id ? api.getMessagesByUser(user.id) : Promise.resolve([])), [user?.id]),
    [user?.id],
  );

  // Fresh profile: the farmer may have accepted the worker after sign-in.
  const { data: profile } = useAsyncData(
    useCallback(() => (user?.id ? api.getUser(user.id) : Promise.resolve(null)), [user?.id]),
    [user?.id],
  );
  const hasFarmer = Boolean(profile?.assignedFarmerId);
  const farmerId = profile?.assignedFarmerId ? Number(profile.assignedFarmerId) : null;

  // The assigned farmer's name, for the message notifications.
  const { data: farmer } = useAsyncData(
    useCallback(() => (farmerId ? api.getUser(farmerId) : Promise.resolve(null)), [farmerId]),
    [farmerId],
  );
  const farmerName = farmer?.name || 'Your farmer';
  const farmerRelationships = useMemo(() => {
    const relationships = new Map();
    farmerRequests.forEach((request) => {
      if (!['accepted', 'ended'].includes(request.status)) return;
      const id = Number(request.farmerId);
      if (!Number.isFinite(id)) return;

      const existing = relationships.get(id);
      if (
        !existing
        || (request.status === 'accepted' && existing.status !== 'accepted')
        || (request.status === existing.status && new Date(request.createdAt || 0) > new Date(existing.createdAt || 0))
      ) {
        relationships.set(id, request);
      }
    });

    if (farmerId) {
      const existing = relationships.get(farmerId);
      relationships.set(farmerId, {
        ...existing,
        farmerId,
        farmerName: existing?.farmerName || farmer?.name || `Farmer #${farmerId}`,
        farmerLocation: existing?.farmerLocation || farmer?.farmerProfile?.location,
        status: 'accepted',
      });
    }

    return [...relationships.values()].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'accepted' ? -1 : 1;
      return String(a.farmerName || '').localeCompare(String(b.farmerName || ''));
    });
  }, [farmerRequests, farmerId, farmer]);
  // Messages from the assigned farmer, newest first.
  const farmerMessages = useMemo(
    () =>
      (messages || [])
        .filter((m) => farmerId && Number(m.senderId) === farmerId)
        .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)),
    [messages, farmerId],
  );
  const unreadFarmerMessages = farmerMessages.filter((m) => !m.isRead);
  const [markingRead, setMarkingRead] = useState(false);

  // Live: the backend pushes "messages:change" to the receiver when a message is sent.
  const handleMessageEvent = useCallback(
    (event) => {
      const msg = event?.data;
      if (event?.action === 'created' && msg && Number(msg.receiverId) === Number(user?.id)) {
        if (farmerId && Number(msg.senderId) === farmerId) {
          showToast(`New message from ${farmerName}`);
        }
      }
      reloadMessages();
    },
    [user?.id, farmerId, farmerName, reloadMessages, showToast],
  );
  useSocketEvent('messages:change', handleMessageEvent);

  async function handleMarkMessagesRead() {
    setMarkingRead(true);
    try {
      await Promise.all(unreadFarmerMessages.map((m) => markMessageAsRead(m.id)));
      await reloadMessages();
    } catch (err) {
      showToast(err?.message || 'Could not update messages', 'error');
    } finally {
      setMarkingRead(false);
    }
  }

  const reloadAll = useCallback(async () => {
    await Promise.all([reloadTasks(), reloadAttendance()]);
  }, [reloadTasks, reloadAttendance]);

  const { checkIn, checkOut, submitting } = useCheckInOut(user?.id, async (result, action) => {
    if (action === 'in') {
      const verification = result?.locationVerification;
      const suffix =
        verification && verification.status !== 'verified'
          ? ` · ${String(verification.status).replace(/_/g, ' ')}`
          : verification?.status === 'verified'
            ? ' · location verified'
            : '';
      showToast(`Checked in — waiting for farmer approval${suffix}`);
    } else {
      showToast('Checked out successfully');
    }
    await reloadAll();
  });

  useSocketEvent('worker-payment:confirmed', reloadPayments);

  // Latest session today: a worker can check in again after checking out.
  const today = records
    .filter((record) => record.date === todayISO())
    .sort((a, b) => Number(a.id) - Number(b.id))
    .pop();

  const stats = useMemo(() => {
    const completed = tasks.filter((task) => task.status === 'completed').length;
    const last30 = records.filter((record) => (Date.now() - new Date(record.date).getTime()) / 86400000 <= 30);
    const attended = last30.filter((record) => ACTIVE_STATUSES.includes(record.status)).length;
    const attendancePct = last30.length ? Math.round((attended / last30.length) * 100) : 0;

    const startOfWeek = new Date();
    startOfWeek.setHours(0, 0, 0, 0);
    startOfWeek.setDate(startOfWeek.getDate() - ((startOfWeek.getDay() + 6) % 7));
    const paidPayments = (payments || []).filter((payment) => String(payment.status).toLowerCase() === 'paid');
    const paidRecordIds = new Set(paidPayments
      .flatMap((payment) => payment.attendanceDetails?.attendanceRecordIds || [])
      .map(String));
    const weekHours = records
      .filter((record) => {
        if (new Date(record.date) < startOfWeek || paidRecordIds.has(String(record.id))) return false;
        return !paidPayments.some((payment) =>
          record.date >= String(payment.periodStart || '').slice(0, 10)
          && record.date <= String(payment.periodEnd || '').slice(0, 10));
      })
      .reduce((total, record) => total + hoursBetween(record.checkIn, record.checkOut), 0);

    return { completed, attendancePct, weekHours: Math.round(weekHours * 10) / 10 };
  }, [tasks, records, payments]);

  const activeTasks = tasks.filter((task) => task.status !== 'completed');
  const latestPaidPayment = [...(payments || [])]
    .filter((payment) => String(payment.status).toLowerCase() === 'paid')
    .sort((a, b) => new Date(b.paymentDate || b.updatedAt || b.createdAt) - new Date(a.paymentDate || a.updatedAt || a.createdAt))[0];
  const sessionOpen = today?.status === 'pending_checkin' || today?.status === 'present';
  const canCheckIn = hasFarmer && !sessionOpen;
  const canCheckOut = today?.status === 'present';

  const initials = (user?.name || 'Worker')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const notifications = [...(messages || [])]
    .sort((a, b) => new Date(b.timestamp || b.createdAt || 0) - new Date(a.timestamp || a.createdAt || 0))
    .map((message) => {
      const fromFarmer = farmerId && Number(message.senderId) === farmerId;
      const when = message.timestamp || message.createdAt;
      return {
        title: fromFarmer ? `Message from ${farmerName}` : message.senderName || message.subject || 'Message',
        description: message.content || message.message || message.text || '',
        time: when
          ? new Date(when).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
          : '',
        read: Boolean(message.isRead || message.read),
        type: fromFarmer ? 'green' : 'blue',
      };
    });

  // "Done" asks the farmer to inspect; they approve it or send it back.
  function handleLogout() {
    signOut();
    navigate('/login', { replace: true });
  }

  return (
    <div className="worker-dashboard">
      <header className="wd-header">
        <div className="wd-user">
          <div className="wd-avatar">{initials}</div>
          <div className="wd-user-text">
            <h1>Welcome back, {(user?.name || 'Worker').split(' ')[0]}!</h1>
            <span>{user?.role || 'Worker'}</span>
          </div>
        </div>

        <div className="wd-actions">
          {today?.status === 'pending_checkin' && (
            <span className="status-info status-pending">
              <span className="status-title">Checked in</span>
              <span className="status-detail">
                Status: <span className="status-badge-text pending">Pending approval</span>
              </span>
            </span>
          )}
          {today?.status === 'pending_checkout' && (
            <span className="status-info status-pending">
              <span className="status-title">Checked out</span>
              <span className="status-detail">
                Status: <span className="status-badge-text pending">Checkout pending</span>
              </span>
            </span>
          )}
          {profile && !hasFarmer && (
            <span className="status-info status-rejected">
              Not working under any farmer —{' '}
              <button type="button" className="wd-link-btn" onClick={() => navigate('/worker/find-farmer')}>find a farmer</button>{' '}
              to check in
            </span>
          )}
          {today?.status === 'rejected' && (
            <span className="status-info status-rejected">Today’s check-in was rejected by your farmer</span>
          )}
          <button
            type="button"
            className="wd-btn wd-btn-primary"
            disabled={!canCheckIn || submitting}
            onClick={() => checkIn().catch((err) => showToast(err.message, 'error'))}
          >
            {sessionOpen ? 'Checked In' : 'Check In'}
          </button>
          <button
            type="button"
            className="wd-btn wd-btn-soft"
            disabled={!canCheckOut || submitting}
            onClick={() => checkOut().catch((err) => showToast(err.message, 'error'))}
          >
            {today?.checkOut ? 'Checked Out' : 'Check Out'}
          </button>
          <NotificationBell />
          <RatingBadge />
          <button type="button" className="wd-icon-btn" title="Settings" aria-label="Settings" onClick={() => goTo('/worker/settings')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
          <button type="button" className="wd-icon-btn" title="Logout" aria-label="Logout" onClick={() => setLogoutOpen(true)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </header>

      <section className="stats-section">
        <div className="stat-card fade-in">
          <div className="stat-icon stat-icon-green">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div className="stat-content">
            <span className="stat-value">{stats.completed}</span>
            <span className="stat-label">Tasks Completed</span>
            <span className="stat-sub">This month</span>
          </div>
        </div>

        <div className="stat-card fade-in">
          <div className="stat-icon stat-icon-blue">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div className="stat-content">
            <span className="stat-value">{stats.attendancePct}%</span>
            <span className="stat-label">Attendance</span>
            <span className="stat-sub">Last 30 days</span>
          </div>
        </div>

        <div className="stat-card fade-in">
          <div className="stat-icon stat-icon-orange">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div className="stat-content">
            <span className="stat-value">
              {stats.weekHours}
              <span className="stat-total">/40</span>
            </span>
            <span className="stat-label">Hours This Week</span>
            <div className="stat-progress">
              <div className="stat-progress-bar" style={{ width: `${Math.min(100, (stats.weekHours / 40) * 100)}%` }} />
            </div>
          </div>
        </div>
      </section>

      <div className="main-grid">
        <div className="left-column">
          <section className="section fade-in">
            <div className="section-header">
              <div className="section-title-group">
                <h2>My Farmers</h2>
                <span className="section-badge">{farmerRelationships.length}</span>
              </div>
              <button type="button" className="wd-btn wd-btn-soft" onClick={() => navigate('/worker/find-farmer')}>
                Find a farmer
              </button>
            </div>
            {farmersError && <div className="error-banner">{farmersError}</div>}
            {farmersLoading && <div className="loading-state">Loading farmers…</div>}
            {!farmersLoading && !farmersError && farmerRelationships.length === 0 && (
              <div className="empty-state">You haven’t worked with any farmers yet.</div>
            )}
            {!farmersError && farmerRelationships.length > 0 && (
              <div className="wd-farmer-list">
                {farmerRelationships.map((relationship) => {
                  const current = relationship.status === 'accepted';
                  const location = typeof relationship.farmerLocation === 'string'
                    ? relationship.farmerLocation
                    : [
                        relationship.farmerLocation?.villageTown,
                        relationship.farmerLocation?.district,
                        relationship.farmerLocation?.state,
                      ].filter(Boolean).join(', ');
                  const started = relationship.createdAt
                    ? new Date(relationship.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                    : null;
                  const ended = !current && relationship.updatedAt
                    ? new Date(relationship.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                    : null;

                  return (
                    <article className="wd-farmer-card" key={relationship.farmerId}>
                      <div className="wd-farmer-info">
                        <strong>{relationship.farmerName || `Farmer #${relationship.farmerId}`}</strong>
                        {location && <span>{location}</span>}
                        {(current && started) || (!current && (started || ended)) ? (
                          <span>
                            {current ? `Working since ${started}` : `Worked ${started ? `from ${started} ` : ''}${ended ? `until ${ended}` : ''}`}
                          </span>
                        ) : null}
                      </div>
                      <span className={`wd-farmer-status${current ? ' is-current' : ''}`}>
                        {current ? 'Currently working' : 'Past farmer'}
                      </span>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="section fade-in">
            {unreadFarmerMessages.length > 0 && (
              <div className="worker-message-alert" role="status" data-testid="farmer-message-alert">
                <div className="wma-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                </div>
                <div className="wma-body">
                  <strong>
                    {unreadFarmerMessages.length === 1
                      ? `New message from ${farmerName}`
                      : `${unreadFarmerMessages.length} new messages from ${farmerName}`}
                  </strong>
                  <p>“{unreadFarmerMessages[0].content}”</p>
                </div>
                <button
                  type="button"
                  className="wd-btn wd-btn-primary"
                  onClick={handleMarkMessagesRead}
                  disabled={markingRead}
                >
                  {markingRead ? 'Updating...' : 'Mark as read'}
                </button>
              </div>
            )}
            {invitations.length > 0 && (
              <div className="worker-invitation-alert" role="status">
                <div>
                  <strong>
                    {invitations.length === 1
                      ? 'You have a farmer invitation'
                      : `You have ${invitations.length} farmer invitations`}
                  </strong>
                  <p>
                    {invitations.length === 1
                      ? `${invitations[0].farmerName || `Farmer #${invitations[0].farmerId}`} invited you to join their farm.`
                      : 'Review and respond to your pending farmer invitations.'}
                  </p>
                  {invitations.length === 1 && Number(invitations[0].dailyWageRate) > 0 && (
                    <p>Offered daily wage: ₹{Number(invitations[0].dailyWageRate).toLocaleString('en-IN')}/day</p>
                  )}
                </div>
                <button type="button" className="wd-btn wd-btn-primary" onClick={() => navigate('/worker/requests')}>
                  Review invitation{invitations.length === 1 ? '' : 's'}
                </button>
              </div>
            )}
            <div className="section-header">
              <div className="section-title-group">
                <h2>Today’s Tasks</h2>
                <span className="section-badge">
                  {activeTasks.length} Active | {tasks.length} Total
                </span>
              </div>
            </div>

            {tasksError && <div className="error-banner">{tasksError}</div>}
            {tasksLoading && <div className="loading-state">Loading tasks…</div>}
            {!tasksLoading && tasks.length === 0 && (
              <div className="empty-state">No tasks assigned yet. Once your farmer assigns work it will appear here.</div>
            )}

            <div className="tasks-list">
              {tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onStartTask={(id) => navigate(`/worker/tasks/${id}`)}
                  onViewDetails={(id) => navigate(`/worker/tasks/${id}`)}
                />
              ))}
            </div>
          </section>

          {latestPaidPayment && (
            <section className="section fade-in worker-latest-payment">
              <div className="section-header">
                <h2>Latest wage payment</h2>
                <button type="button" className="wd-btn wd-btn-soft" onClick={() => navigate('/worker/wages')}>
                  Payment history
                </button>
              </div>
              <p>
                ₹{Number(latestPaidPayment.actualAmount ?? latestPaidPayment.calculatedAmount ?? 0).toLocaleString('en-IN')} paid
                {latestPaidPayment.paymentDate ? ` on ${new Date(latestPaidPayment.paymentDate).toLocaleDateString('en-IN')}` : ''}
                {Number(latestPaidPayment.totalHoursWorked) > 0 ? ` for ${latestPaidPayment.totalHoursWorked} hours` : ''}.
              </p>
            </section>
          )}

          <WeeklyAttendance records={records} />

          <div className="wd-secondary">
            <Notifications notifications={notifications} />
            <WeatherWidget />
          </div>
        </div>

        <aside className="sidebar">
          <div className="sidebar-card fade-in">
            <h3>Quick Actions</h3>
            <div className="quick-actions">
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.key}
                  type="button"
                  className="btn-quick-action"
                  onClick={() => navigate(action.to)}
                >
                  {action.icon}
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <Modal active={logoutOpen} onClose={() => setLogoutOpen(false)}>
        <div className="wd-modal">
          <h3>Do you want to log out?</h3>
          <div className="wd-modal-actions">
            <button type="button" className="wd-btn wd-btn-soft" onClick={() => setLogoutOpen(false)}>
              No
            </button>
            <button type="button" className="wd-btn wd-btn-primary" onClick={handleLogout}>
              Yes
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
