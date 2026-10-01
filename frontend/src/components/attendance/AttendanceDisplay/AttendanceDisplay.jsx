import './AttendanceDisplay.css';

export default function AttendanceDisplay({ 
  workers = [], 
  date = new Date(),
  onCheckIn,
  onCheckOut,
  onViewDetails,
  loading = false,
  userRole = 'farmer'
}) {
  const formatDate = (d) => {
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatTime = (isoString) => {
    if (!isoString) return '--:--';
    return new Date(isoString).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const getStatus = (worker) => {
    if (worker.checkedIn && !worker.checkedOut) return { label: 'Working', class: 'status-working', icon: '🟢' };
    if (worker.checkedIn && worker.checkedOut) return { label: 'Completed', class: 'status-completed', icon: '✅' };
    if (worker.isLate) return { label: 'Late', class: 'status-late', icon: '🟡' };
    if (worker.isAbsent) return { label: 'Absent', class: 'status-absent', icon: '🔴' };
    return { label: 'Not Started', class: 'status-pending', icon: '⚪' };
  };

  const getHoursWorked = (worker) => {
    if (!worker.checkedIn) return 0;
    const start = new Date(worker.checkedIn).getTime();
    const end = worker.checkedOut ? new Date(worker.checkedOut).getTime() : Date.now();
    return Math.max(0, (end - start) / (1000 * 60 * 60));
  };

  const formatHours = (hours) => {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    if (h === 0) return `${m}m`;
    return `${h}h ${m}m`;
  };

  const handleCheckIn = (workerId) => {
    onCheckIn?.(workerId);
  };

  const handleCheckOut = (workerId) => {
    onCheckOut?.(workerId);
  };

  if (loading) {
    return (
      <div className="attendance-display">
        <div className="attendance-header">
          <h3>Today's Attendance</h3>
          <span className="date-badge">{formatDate(date)}</span>
        </div>
        <div className="attendance-list">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="attendance-card skeleton">
              <div className="skeleton-avatar"></div>
              <div className="skeleton-text"></div>
              <div className="skeleton-text short"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="attendance-display">
      <div className="attendance-header">
        <h3>Today's Attendance</h3>
        <span className="date-badge">{formatDate(date)}</span>
      </div>

      <div className="attendance-summary">
        <div className="summary-item">
          <span className="summary-value">{workers.filter(w => w.checkedIn && !w.checkedOut).length}</span>
          <span className="summary-label">Working</span>
        </div>
        <div className="summary-item">
          <span className="summary-value">{workers.filter(w => w.checkedIn && w.checkedOut).length}</span>
          <span className="summary-label">Completed</span>
        </div>
        <div className="summary-item">
          <span className="summary-value">{workers.filter(w => w.isLate).length}</span>
          <span className="summary-label">Late</span>
        </div>
        <div className="summary-item">
          <span className="summary-value">{workers.filter(w => w.isAbsent).length}</span>
          <span className="summary-label">Absent</span>
        </div>
      </div>

      <div className="attendance-list" role="list">
        {workers.length === 0 ? (
          <div className="attendance-empty">
            <span className="empty-icon">👥</span>
            <p>No workers assigned for today</p>
          </div>
        ) : (
          workers.map((worker) => {
            const status = getStatus(worker);
            const hours = getHoursWorked(worker);
            const canCheckIn = !worker.checkedIn;
            const canCheckOut = worker.checkedIn && !worker.checkedOut;

            return (
              <article key={worker.id} className="attendance-card" role="listitem">
                <div className="worker-avatar" style={{ backgroundColor: worker.color || '#2563eb' }}>
                  {worker.name?.charAt(0).toUpperCase() || 'W'}
                </div>
                
                <div className="worker-info">
                  <div className="worker-header">
                    <span className="worker-name">{worker.name}</span>
                    <span className={`status-badge ${status.class}`}>
                      {status.icon} {status.label}
                    </span>
                  </div>
                  <div className="worker-details">
                    <span className="worker-role">{worker.role || 'Worker'}</span>
                    {worker.field && <span className="worker-field">📍 {worker.field}</span>}
                  </div>
                </div>

                <div className="worker-times">
                  <div className="time-item">
                    <span className="time-label">In</span>
                    <span className="time-value">{formatTime(worker.checkedIn)}</span>
                  </div>
                  <div className="time-item">
                    <span className="time-label">Out</span>
                    <span className="time-value">{formatTime(worker.checkedOut)}</span>
                  </div>
                  {hours > 0 && (
                    <div className="time-item hours">
                      <span className="time-label">Duration</span>
                      <span className="time-value">{formatHours(hours)}</span>
                    </div>
                  )}
                </div>

                <div className="worker-actions">
                  {canCheckIn && userRole !== 'worker' && (
                    <button 
                      className="btn-sm btn-checkin-action"
                      onClick={() => handleCheckIn(worker.id)}
                      disabled={loading}
                    >
                      Check In
                    </button>
                  )}
                  {canCheckOut && userRole !== 'worker' && (
                    <button 
                      className="btn-sm btn-checkout-action"
                      onClick={() => handleCheckOut(worker.id)}
                      disabled={loading}
                    >
                      Check Out
                    </button>
                  )}
                  {onViewDetails && (
                    <button 
                      className="btn-sm btn-view-action"
                      onClick={() => onViewDetails(worker.id)}
                    >
                      View
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}