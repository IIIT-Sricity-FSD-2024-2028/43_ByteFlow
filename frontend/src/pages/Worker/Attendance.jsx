import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { useAttendance } from '../../features/attendance/hooks';
import { useLeaves } from '../../features/leaves/hooks';
import './Attendance.css';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const ACTIVE_STATUSES = ['present', 'approved', 'pending_checkout'];

function iso(date) {
  return date.toISOString().split('T')[0];
}

function isWithinLeave(record, dateString) {
  return record.status !== 'rejected' && dateString >= record.startDate && dateString <= record.endDate;
}

export default function Attendance() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { records, loading, error } = useAttendance(user?.id);
  const { leaves } = useLeaves(user?.id);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { month: now.getMonth(), year: now.getFullYear() };
  });

  const attendanceByDate = useMemo(() => {
    const map = new Map();
    records.forEach((record) => map.set(record.date, record));
    return map;
  }, [records]);

  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const leading = (first.getDay() + 6) % 7;
    const list = [];
    for (let i = 0; i < leading; i += 1) list.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(cursor.year, cursor.month, day);
      const dateString = iso(date);
      const record = attendanceByDate.get(dateString);
      const leave = (leaves || []).find((item) => isWithinLeave(item, dateString));
      let state = 'future';
      if (record && ACTIVE_STATUSES.includes(record.status)) state = 'present';
      else if (record && record.status === 'rejected') state = 'absent';
      else if (record && String(record.status).startsWith('pending')) state = 'pending';
      else if (leave) state = 'leave';
      else if (new Date(dateString) <= new Date()) state = 'absent';
      list.push({ day, dateString, state, leave: leave?.leaveType });
    }
    return list;
  }, [cursor, attendanceByDate, leaves]);

  const monthRecords = records.filter((record) => {
    const date = new Date(record.date);
    return date.getMonth() === cursor.month && date.getFullYear() === cursor.year;
  });

  const presentCount = monthRecords.filter((record) => ACTIVE_STATUSES.includes(record.status)).length;
  const absentCount = monthRecords.filter((record) => record.status === 'rejected').length;
  const pendingCount = monthRecords.filter((record) => String(record.status).startsWith('pending')).length;

  function shiftMonth(step) {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + step, 1);
      return { month: next.getMonth(), year: next.getFullYear() };
    });
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>My Attendance</h1>
        <div className="header-spacer" />
        <button type="button" className="btn-primary" onClick={() => navigate('/worker/leave')}>
          Apply for Leave
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="main-grid">
        <section className="section">
          <div className="section-header">
            <h2>
              {MONTHS[cursor.month]} {cursor.year}
            </h2>
            <div className="badges">
              <button type="button" className="btn-secondary btn-small" onClick={() => shiftMonth(-1)}>
                ←
              </button>
              <button type="button" className="btn-secondary btn-small" onClick={() => shiftMonth(1)}>
                →
              </button>
            </div>
          </div>

          {loading ? (
            <div className="loading-state">Loading attendance…</div>
          ) : (
            <>
              <div className="calendar-grid">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="calendar-weekday">
                    {day}
                  </div>
                ))}
                {cells.map((cell, index) =>
                  cell === null ? (
                    <div key={`empty-${index}`} className="day-cell empty" />
                  ) : (
                    <div key={cell.dateString} className={`day-cell ${cell.state}`}>
                      <span>{cell.day}</span>
                      {cell.leave && <span className="day-note">{cell.leave.slice(0, 4)}</span>}
                    </div>
                  ),
                )}
              </div>

              <div className="calendar-legend">
                <span>
                  <span className="legend-dot present" />
                  Present
                </span>
                <span>
                  <span className="legend-dot pending" />
                  Pending
                </span>
                <span>
                  <span className="legend-dot absent" />
                  Absent
                </span>
                <span>
                  <span className="legend-dot leave" />
                  Leave
                </span>
              </div>
            </>
          )}
        </section>

        <aside className="sidebar">
          <div className="sidebar-card">
            <h3>This month</h3>
            <div className="info-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="info-item">
                <span className="info-label">Days attended</span>
                <span className="info-value">{presentCount}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Pending approval</span>
                <span className="info-value">{pendingCount}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Rejected / absent</span>
                <span className="info-value">{absentCount}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Leave requests</span>
                <span className="info-value">{(leaves || []).length}</span>
              </div>
            </div>
          </div>

          <div className="sidebar-card">
            <h3>My leave requests</h3>
            {(leaves || []).length === 0 && <p className="muted">No leave requests yet.</p>}
            {(leaves || []).map((leave) => (
              <div key={leave.id} className="leave-row">
                <div>
                  <div className="list-row-title">{leave.leaveType} leave</div>
                  <div className="list-row-meta">
                    {leave.startDate} → {leave.endDate}
                  </div>
                </div>
                <span
                  className={`badge ${
                    leave.status === 'approved'
                      ? 'badge-success'
                      : leave.status === 'rejected'
                        ? 'badge-danger'
                        : 'badge-warning'
                  }`}
                >
                  {leave.status}
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
