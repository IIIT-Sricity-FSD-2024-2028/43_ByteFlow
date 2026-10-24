/**
 * WorkerDetails — React port of frontend_V0/worker-details-farmer/.
 * Farmer views a single worker: profile, active/completed task counts and
 * recent attendance summary. Data comes from the real API for that worker id.
 */
import { useEffect, useState } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import { apiClient } from '../../services/apiClient';
import { updateUser } from '../../services/endpoints';
import { dialog } from '../../components/feedback/Dialog';
import WorkerLoginCard, { generateWorkerPassword } from './components/WorkerLoginCard';
import MessageWorkerPanel from './components/MessageWorkerPanel';
import { useAuth } from '../../features/auth/useAuth';
import './WorkerDetails.css';

function initials(name) {
  return (name || 'W')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function WorkerDetails({ workerId, onBack, onNavigate }) {
  const { user } = useAuth();
  const [worker, setWorker] = useState(null);
  const [tasks, setTasks] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [error, setError] = useState(null);
  // New password after a reset — shown once so the farmer can pass it on.
  const [newPassword, setNewPassword] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState(null);

  const handleResetPassword = async () => {
    const ok = await dialog.confirm(
      'This creates a new password for the worker. Their old password will stop working.',
      { title: 'Reset worker password?', confirmText: 'Reset Password' },
    );
    if (!ok) return;
    setResetting(true);
    setResetError(null);
    try {
      const password = generateWorkerPassword();
      await updateUser(worker.id, { password });
      setNewPassword(password);
    } catch (err) {
      setResetError(err?.message || 'Could not reset the password. Please try again.');
    } finally {
      setResetting(false);
    }
  };

  const handleBack = () => {
    if (onBack) onBack();
    else if (onNavigate) onNavigate('worker-management-farmer');
    else window.location.assign('/farmer/workers');
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!workerId) {
        setError('No worker ID provided');
        return;
      }
      try {
        const [workerData, taskList, attendanceList] = await Promise.all([
          apiClient.getUser(workerId),
          apiClient.getWorkerTasks(workerId).catch(() => []),
          apiClient.getAttendance(workerId).catch(() => []),
        ]);
        if (cancelled) return;
        if (!workerData) throw new Error('Worker not found');
        setWorker(workerData);
        setTasks(Array.isArray(taskList) ? taskList : []);
        setAttendance(Array.isArray(attendanceList) ? attendanceList : []);
      } catch (err) {
        if (!cancelled) setError(err?.message || 'Failed to load worker details');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workerId]);

  const activeTasks = (tasks || []).filter((t) => t.status === 'in-progress' || t.status === 'pending');
  const completedTasks = (tasks || []).filter((t) => t.status === 'completed');
  const attendancePct =
    attendance && attendance.length
      ? Math.round((attendance.filter((a) => a.status === 'present' || a.checkIn).length / attendance.length) * 100)
      : null;

  const name = worker ? worker.name || `${worker.firstName || ''} ${worker.lastName || ''}`.trim() : '';
  const joined = worker?.createdAt
    ? new Date(worker.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : null;

  return (
    <div className="worker-details-page">
      <header className="page-header">
        <div className="header-left">
          <BackButton onClick={handleBack} />
          <h1 className="page-title">Worker Details</h1>
        </div>
      </header>

      <main className="main-content">
        {error && <div className="error-banner">{error}</div>}
        {!worker && !error && <div className="loading-state">Loading worker information...</div>}

        {worker && (
          <>
            <section className="profile-card">
              <div className="profile-avatar">{initials(name)}</div>
              <div className="profile-info">
                <div className="profile-name-row">
                  <h2 className="profile-name">{name || 'Worker'}</h2>
                  <span className={`status-badge ${(worker.status || 'active').toLowerCase()}`}>
                    {worker.status || 'Active'}
                  </span>
                </div>
                <p className="profile-subtitle">
                  {worker.role || 'Worker'} {joined ? `• Joined ${joined}` : ''}
                </p>
                <div className="info-grid">
                  <div>
                    <span className="info-label">Phone</span>
                    <span className="info-value">{worker.phone || worker.phoneNumber || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="info-label">Email</span>
                    <span className="info-value">{worker.email || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="info-label">Field</span>
                    <span className="info-value">{worker.field || 'Main Field'}</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="login-access-panel">
              <div className="login-access-head">
                <div>
                  <h3>Login Access</h3>
                  <p>Worker forgot their password, or never got one? Create a new one here.</p>
                </div>
                <button
                  type="button"
                  className="btn-reset-password"
                  onClick={handleResetPassword}
                  disabled={resetting}
                >
                  {resetting ? 'Resetting...' : 'Reset Password'}
                </button>
              </div>
              {resetError && <div className="error-banner">{resetError}</div>}
              {newPassword && (
                <WorkerLoginCard
                  title="New login details"
                  phone={worker.phone || worker.phoneNumber}
                  email={worker.email}
                  password={newPassword}
                />
              )}
            </section>

            <MessageWorkerPanel farmerId={user?.id} worker={worker} />

            <section className="stats-row">
              <div className="stat-card">
                <span className="stat-value">{activeTasks.length}</span>
                <span className="stat-label">Active Tasks</span>
              </div>
              <div className="stat-card">
                <span className="stat-value">{completedTasks.length}</span>
                <span className="stat-label">Completed Tasks</span>
              </div>
              <div className="stat-card">
                <span className="stat-value">{attendancePct != null ? `${attendancePct}%` : '—'}</span>
                <span className="stat-label">Attendance</span>
              </div>
            </section>

            <section className="tasks-panel">
              <h3>Assigned Tasks</h3>
              {activeTasks.length === 0 ? (
                <p className="no-data">No active tasks assigned.</p>
              ) : (
                <div className="task-list">
                  {activeTasks.map((task) => (
                    <div className="task-item" key={task.id}>
                      <div className="task-info">
                        <span className="task-name">{task.title || task.taskName}</span>
                        <div className="task-badges">
                          <span className={`badge badge-${task.status}`}>
                            {task.status === 'in-progress' ? 'In Progress' : 'Pending'}
                          </span>
                          <span className={`badge badge-${task.priority || 'medium'}`}>{task.priority || 'Medium'}</span>
                        </div>
                      </div>
                      <span className="task-deadline">Due: {task.deadline || task.dueDate || 'N/A'}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
