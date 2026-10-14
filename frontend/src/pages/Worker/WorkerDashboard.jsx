import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import TaskCard from '../../components/TaskCard/TaskCard';
import WeeklyAttendance from '../../components/WeeklyAttendance/WeeklyAttendance';
import Notifications from '../../components/Notifications/Notifications';
import WeatherWidget from '../../components/WeatherWidget/WeatherWidget';
import { useToast } from '../../components/feedback/ToastProvider';
import { useAuth } from '../../features/auth/useAuth';
import { useAttendance, useCheckInOut } from '../../features/attendance/hooks';
import { useWorkerTasks } from '../../features/tasks/hooks';
import { setTaskStatus } from '../../features/tasks/api';
import useAsyncData from '../../hooks/useAsyncData';
import { api } from '../../services/apiClient';
import './WorkerDashboard.css';

const ACTIVE_STATUSES = ['present', 'approved', 'pending_checkout'];
const todayISO = () => new Date().toISOString().split('T')[0];

function hoursBetween(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const [inH, inM] = checkIn.split(':').map(Number);
  const [outH, outM] = checkOut.split(':').map(Number);
  return Math.max(0, (outH * 60 + outM - (inH * 60 + inM)) / 60);
}

export default function WorkerDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const { tasks, loading: tasksLoading, error: tasksError, reload: reloadTasks } = useWorkerTasks(user?.id);
  const { records, reload: reloadAttendance } = useAttendance(user?.id);
  const { data: messages } = useAsyncData(
    useCallback(() => (user?.id ? api.getMessagesByUser(user.id) : Promise.resolve([])), [user?.id]),
    [user?.id],
  );

  const reloadAll = useCallback(async () => {
    await Promise.all([reloadTasks(), reloadAttendance()]);
  }, [reloadTasks, reloadAttendance]);

  const { checkIn, checkOut, submitting } = useCheckInOut(user?.id, async (_result, action) => {
    showToast(action === 'in' ? 'Checked in — waiting for farmer approval' : 'Checked out successfully');
    await reloadAll();
  });

  const today = records.find((record) => record.date === todayISO());

  const stats = useMemo(() => {
    const completed = tasks.filter((task) => task.status === 'completed').length;
    const last30 = records.filter((record) => (Date.now() - new Date(record.date).getTime()) / 86400000 <= 30);
    const attended = last30.filter((record) => ACTIVE_STATUSES.includes(record.status)).length;
    const attendancePct = last30.length ? Math.round((attended / last30.length) * 100) : 0;

    const startOfWeek = new Date();
    startOfWeek.setHours(0, 0, 0, 0);
    startOfWeek.setDate(startOfWeek.getDate() - ((startOfWeek.getDay() + 6) % 7));
    const weekHours = records
      .filter((record) => new Date(record.date) >= startOfWeek)
      .reduce((total, record) => total + hoursBetween(record.checkIn, record.checkOut), 0);

    return { completed, attendancePct, weekHours: Math.round(weekHours * 10) / 10 };
  }, [tasks, records]);

  const activeTasks = tasks.filter((task) => task.status !== 'completed');
  const canCheckIn = !today || today.status === 'rejected';
  const canCheckOut = today?.status === 'present';

  const notifications = (messages || []).map((message) => ({
    title: message.senderName || message.subject || 'Message',
    description: message.content || message.message || message.text || '',
    time: message.createdAt ? new Date(message.createdAt).toLocaleDateString() : '',
    read: Boolean(message.isRead || message.read),
    type: 'blue',
  }));

  async function handleMarkComplete(taskId) {
    try {
      await setTaskStatus(taskId, 'completed');
      showToast('Task marked complete');
      await reloadTasks();
    } catch (err) {
      showToast(err?.message || 'Could not update the task', 'error');
    }
  }

  return (
    <div className="page">
      <header className="dashboard-topbar">
        <div>
          <h1>Welcome back, {(user?.name || 'Worker').split(' ')[0]}!</h1>
          <p className="muted">Worker · {activeTasks.length} active task{activeTasks.length === 1 ? '' : 's'}</p>
        </div>
        <div className="header-right">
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
          {today?.status === 'rejected' && (
            <span className="status-info status-rejected">Today’s check-in was rejected by your farmer</span>
          )}
          <button
            type="button"
            className="btn-checkin"
            disabled={!canCheckIn || submitting}
            onClick={() => checkIn().catch((err) => showToast(err.message, 'error'))}
          >
            {canCheckIn ? 'Check In' : 'Checked In'}
          </button>
          <button
            type="button"
            className="btn-checkout"
            disabled={!canCheckOut || submitting}
            onClick={() => checkOut().catch((err) => showToast(err.message, 'error'))}
          >
            {today?.checkOut ? 'Checked Out' : 'Check Out'}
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
            <span className="stat-sub">All time</span>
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
              <span className="stat-total">h</span>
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
                <h2>Today’s Tasks</h2>
                <span className="section-badge">
                  {activeTasks.length} active | {tasks.length} total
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
                  onMarkComplete={handleMarkComplete}
                  onViewDetails={(id) => navigate(`/worker/tasks/${id}`)}
                />
              ))}
            </div>
          </section>

          <WeeklyAttendance records={records} />
        </div>

        <aside className="sidebar">
          <div className="sidebar-card fade-in">
            <h3>Quick Actions</h3>
            <div className="quick-actions">
              <button type="button" className="btn-quick-action" onClick={() => navigate('/worker/schedule')}>
                View My Schedule
              </button>
              <button type="button" className="btn-quick-action" onClick={() => navigate('/worker/attendance')}>
                Attendance
              </button>
              <button type="button" className="btn-quick-action" onClick={() => navigate('/worker/issues/new')}>
                Report Issue
              </button>
              <button type="button" className="btn-quick-action" onClick={() => navigate('/worker/wages')}>
                My Wages
              </button>
            </div>
          </div>

          <Notifications notifications={notifications} />
          <WeatherWidget />
        </aside>
      </div>
    </div>
  );
}
