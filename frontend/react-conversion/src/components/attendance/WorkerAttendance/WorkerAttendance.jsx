import { useState, useEffect } from 'react';
import CheckInButton from '../../buttons/CheckInButton/CheckInButton';
import CheckOutButton from '../../buttons/CheckOutButton/CheckOutButton';
import './WorkerAttendance.css';

export default function WorkerAttendance({ 
  worker,
  onCheckIn,
  onCheckOut,
  onViewHistory,
  loading = false
}) {
  const [currentStatus, setCurrentStatus] = useState('not_started');
  const [hoursWorked, setHoursWorked] = useState(0);
  const [timer, setTimer] = useState('00:00:00');
  const timerRef = useState(null);

  useEffect(() => {
    if (worker.checkedIn && !worker.checkedOut) {
      setCurrentStatus('working');
      startTimer();
    } else if (worker.checkedIn && worker.checkedOut) {
      setCurrentStatus('completed');
      stopTimer();
      const start = new Date(worker.checkedIn).getTime();
      const end = new Date(worker.checkedOut).getTime();
      setHoursWorked((end - start) / (1000 * 60 * 60));
    } else if (worker.isLate) {
      setCurrentStatus('late');
    } else if (worker.isAbsent) {
      setCurrentStatus('absent');
    } else {
      setCurrentStatus('not_started');
    }
  }, [worker]);

  const startTimer = () => {
    stopTimer();
    const startTime = new Date(worker.checkedIn).getTime();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const hrs = Math.floor(elapsed / (1000 * 60 * 60));
      const mins = Math.floor((elapsed % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((elapsed % (1000 * 60)) / 1000);
      setTimer(`${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
      setHoursWorked(elapsed / (1000 * 60 * 60));
    }, 1000);
    timerRef.current = interval;
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopTimer();
  }, []);

  const handleCheckIn = async (data) => {
    await onCheckIn(data);
    setCurrentStatus('working');
    startTimer();
  };

  const handleCheckOut = async (data) => {
    await onCheckOut(data);
    setCurrentStatus('completed');
    stopTimer();
  };

  const formatDate = (d) => {
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  };

  const statusConfig = {
    not_started: { label: 'Not Started', icon: '⏳', color: '#94a3b8', bg: '#f1f5f9' },
    working: { label: 'Working', icon: '🟢', color: '#16a34a', bg: '#dcfce7' },
    completed: { label: 'Completed', icon: '✅', color: '#2563eb', bg: '#eff6ff' },
    late: { label: 'Late', icon: '⚠️', color: '#f59e0b', bg: '#fef3c7' },
    absent: { label: 'Absent', icon: '🚫', color: '#ef4444', bg: '#fee2e2' },
  };

  const status = statusConfig[currentStatus];

  if (loading) {
    return (
      <div className="worker-attendance">
        <div className="attendance-header skeleton">
          <div className="skeleton-text"></div>
        </div>
        <div className="status-card skeleton">
          <div className="skeleton-text"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="worker-attendance">
      <div className="attendance-header">
        <div className="worker-info">
          <div className="worker-avatar" style={{ backgroundColor: worker.color || '#2563eb' }}>
            {worker.name?.charAt(0).toUpperCase() || 'W'}
          </div>
          <div>
            <h2 className="worker-name">{worker.name}</h2>
            <p className="worker-role">{worker.role || 'Worker'}</p>
          </div>
        </div>
        <div className="date-display">{formatDate(new Date())}</div>
      </div>

      <div className="status-card" style={{ background: status.bg, borderColor: status.color }}>
        <div className="status-main">
          <span className="status-icon">{status.icon}</span>
          <div>
            <span className="status-label" style={{ color: status.color }}>{status.label}</span>
            {currentStatus === 'working' && (
              <div className="live-timer" style={{ color: status.color }}>
                {timer}
              </div>
            )}
          </div>
        </div>
        
        {(currentStatus === 'working' || currentStatus === 'completed') && hoursWorked > 0 && (
          <div className="hours-worked">
            <span className="hours-label">Total Hours</span>
            <span className="hours-value">{hoursWorked.toFixed(2)}h</span>
          </div>
        )}
      </div>

      <div className="action-section">
        {currentStatus === 'not_started' && (
          <CheckInButton 
            onCheckIn={handleCheckIn}
            isLoading={loading}
            requireLocation={true}
            requirePhoto={false}
          />
        )}
        
        {currentStatus === 'working' && (
          <CheckOutButton 
            onCheckOut={handleCheckOut}
            isLoading={loading}
            hoursWorked={hoursWorked}
            requireLocation={true}
            requirePhoto={false}
          />
        )}
        
        {currentStatus === 'completed' && (
          <button className="btn-completed" disabled>
            <span className="btn-icon">✅</span>
            <span>Shift Completed</span>
          </button>
        )}

        {currentStatus === 'late' && (
          <div className="late-notice">
            <span className="late-icon">⚠️</span>
            <span>You checked in late today</span>
          </div>
        )}

        {currentStatus === 'absent' && (
          <div className="absent-notice">
            <span className="absent-icon">🚫</span>
            <span>Marked absent for today</span>
          </div>
        )}
      </div>

      <div className="quick-stats">
        <div className="stat">
          <span className="stat-value">{worker.thisWeekHours || 0}h</span>
          <span className="stat-label">This Week</span>
        </div>
        <div className="stat">
          <span className="stat-value">{worker.thisMonthHours || 0}h</span>
          <span className="stat-label">This Month</span>
        </div>
        <div className="stat">
          <span className="stat-value">{worker.overtimeHours || 0}h</span>
          <span className="stat-label">Overtime</span>
        </div>
      </div>

      {onViewHistory && (
        <button className="history-btn" onClick={onViewHistory}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          View History
        </button>
      )}
    </div>
  );
}