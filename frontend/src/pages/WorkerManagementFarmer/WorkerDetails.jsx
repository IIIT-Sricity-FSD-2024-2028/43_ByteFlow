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
import './WorkerDetails.css';
import { goTo } from '../../services/navigation';

function initials(name) {
  return (name || 'W')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function attendanceHours(record, currentTime) {
  const date = String(record.date || record.createdAt || '').slice(0, 10);
  const parseTime = (value) => {
    if (!value) return null;
    const [hour, minute, second = 0] = String(value).split(':').map(Number);
    if (![hour, minute, second].every(Number.isFinite)) return null;
    const timestamp = new Date(`${date}T00:00:00`);
    timestamp.setHours(hour, minute, second, 0);
    return timestamp;
  };
  const checkIn = parseTime(record.checkIn);
  const checkOut = parseTime(record.checkOut);
  const isActiveToday = record.status === 'present'
    && date === `${currentTime.getFullYear()}-${String(currentTime.getMonth() + 1).padStart(2, '0')}-${String(currentTime.getDate()).padStart(2, '0')}`;
  if (checkIn && (checkOut || isActiveToday)) {
    let end = checkOut || currentTime;
    if (checkOut && end < checkIn) end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    return Math.max(0, (end.getTime() - checkIn.getTime()) / (60 * 60 * 1000));
  }
  const recorded = Number(record.hoursWorked ?? record.hours);
  return Number.isFinite(recorded) ? recorded : 0;
}

export default function WorkerDetails({ workerId, onBack, onNavigate }) {
  const [worker, setWorker] = useState(null);
  const [tasks, setTasks] = useState(null);
  const [attendance, setAttendance] = useState(null);
  const [wages, setWages] = useState([]);
  const [payments, setPayments] = useState([]);
  const [currentTime, setCurrentTime] = useState(() => new Date());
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
    else goTo('/farmer/workers');
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!workerId) {
        setError('No worker ID provided');
        return;
      }
      try {
        const [workerData, taskList, attendanceList, wageList, paymentList] = await Promise.all([
          apiClient.getUser(workerId),
          apiClient.getWorkerTasks(workerId).catch(() => []),
          apiClient.getAttendance(workerId).catch(() => []),
          apiClient.getWages(workerId).catch(() => []),
          apiClient.getWorkerPaymentsByWorker(workerId).catch(() => []),
        ]);
        if (cancelled) return;
        if (!workerData) throw new Error('Worker not found');
        setWorker(workerData);
        setTasks(Array.isArray(taskList) ? taskList : []);
        setAttendance(Array.isArray(attendanceList) ? attendanceList : []);
        setWages(Array.isArray(wageList) ? wageList : []);
        setPayments(Array.isArray(paymentList) ? paymentList : []);
      } catch (err) {
        if (!cancelled) setError(err?.message || 'Failed to load worker details');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workerId]);

  useEffect(() => {
    const clockInterval = window.setInterval(() => setCurrentTime(new Date()), 60_000);
    const attendanceInterval = window.setInterval(async () => {
      try {
        const records = await apiClient.getAttendance(workerId);
        setAttendance(Array.isArray(records) ? records : []);
      } catch {
        // Keep the last loaded attendance if a background refresh fails.
      }
    }, 30_000);
    const paymentInterval = window.setInterval(async () => {
      try {
        const records = await apiClient.getWorkerPaymentsByWorker(workerId);
        setPayments(Array.isArray(records) ? records : []);
      } catch {
        // Keep the last loaded payment history if a refresh fails.
      }
    }, 30_000);
    return () => {
      window.clearInterval(clockInterval);
      window.clearInterval(attendanceInterval);
      window.clearInterval(paymentInterval);
    };
  }, [workerId]);

  const activeTasks = (tasks || []).filter((t) => t.status === 'in-progress' || t.status === 'pending');
  const completedTasks = (tasks || []).filter((t) => t.status === 'completed');
  const currentMonth = `${currentTime.getFullYear()}-${String(currentTime.getMonth() + 1).padStart(2, '0')}`;
  const paidPayments = [...payments]
    .filter((payment) => String(payment.status).toLowerCase() === 'paid')
    .sort((a, b) => new Date(b.paymentDate || b.createdAt) - new Date(a.paymentDate || a.createdAt));
  const hasBeenPaid = (record) => paidPayments.some((payment) => {
    const ids = payment.attendanceDetails?.attendanceRecordIds;
    if (Array.isArray(ids)) return ids.some((id) => String(id) === String(record.id));
    const date = String(record.date || record.createdAt || '').slice(0, 10);
    return date >= String(payment.periodStart || '').slice(0, 10)
      && date <= String(payment.periodEnd || '').slice(0, 10);
  });
  const acceptedAttendance = (attendance || []).filter((record) =>
    ['present', 'pending_checkout', 'approved'].includes(record.status)
  );
  const hoursThisMonth = acceptedAttendance.reduce((total, record) => {
    const date = String(record.date || record.createdAt || '').slice(0, 10);
    if (!date.startsWith(currentMonth) || hasBeenPaid(record)) return total;
    return total + attendanceHours(record, currentTime);
  }, 0);
  const unpaidAttendance = acceptedAttendance.filter((record) => {
    const date = String(record.date || record.createdAt || '').slice(0, 10);
    return record.status === 'approved'
      && date.startsWith(currentMonth)
      && attendanceHours(record, currentTime) > 0
      && !hasBeenPaid(record);
  });
  const unpaidHours = unpaidAttendance.reduce((total, record) => total + attendanceHours(record, currentTime), 0);
  const unpaidDays = new Set(unpaidAttendance.map((record) => String(record.date || record.createdAt || '').slice(0, 10))).size;
  const latestWageRate = [...wages].reverse().find((wage) => Number(wage.dailyRate) > 0)?.dailyRate;
  const dailyWageRate = Number(worker?.dailyWageRate) || Number(latestWageRate) || 500;
  const hourlyWageRate = dailyWageRate / 8;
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
                <span className="stat-value">{Number(hoursThisMonth.toFixed(2))} h</span>
                <span className="stat-label">Hours Worked This Month</span>
              </div>
            </section>

            <section className="tasks-panel worker-pay-summary">
              <h3>Pay Summary</h3>
              <div className="info-grid">
                <div>
                  <span className="info-label">Daily wage</span>
                  <span className="info-value">₹{dailyWageRate.toLocaleString('en-IN')} / day</span>
                </div>
                <div>
                  <span className="info-label">Eligible days not yet paid</span>
                  <span className="info-value">{unpaidDays}</span>
                </div>
                <div>
                  <span className="info-label">Hourly wage rate</span>
                  <span className="info-value">₹{hourlyWageRate.toFixed(2)} / hour</span>
                </div>
                <div>
                  <span className="info-label">Unpaid eligible hours</span>
                  <span className="info-value">{Number(unpaidHours.toFixed(2))} h</span>
                </div>
                <div>
                  <span className="info-label">Estimated unpaid pay</span>
                  <span className="info-value">₹{(hourlyWageRate * unpaidHours).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                </div>
              </div>
              <p className="no-data">Hours and days already paid stay in payment history and no longer count toward the current payable total.</p>
            </section>

            <section className="tasks-panel worker-payment-history">
              <h3>Payment History</h3>
              {paidPayments.length === 0 ? (
                <p className="no-data">No completed payments for this worker yet.</p>
              ) : (
                <div className="worker-payment-history-list">
                  {paidPayments.map((payment) => (
                    <div className="worker-payment-history-row" key={payment.id}>
                      <div>
                        <strong>Payment #{payment.id}</strong>
                        <span>{payment.eligibleDays || 0} eligible days · {payment.totalHoursWorked || 0} hours</span>
                      </div>
                      <div className="worker-payment-history-amount">
                        <strong>₹{Number(payment.actualAmount ?? payment.calculatedAmount ?? 0).toLocaleString('en-IN')}</strong>
                        <span>{payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString('en-IN') : 'Paid'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
