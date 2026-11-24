import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useAuth } from '../../features/auth/useAuth';
import { useAttendance } from '../../features/attendance/hooks';
import { useLeaves } from '../../features/leaves/hooks';
import ApplyLeave from './ApplyLeave';
import './Attendance.css';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const ACTIVE_STATUSES = ['present', 'approved', 'pending_checkout'];
const TAB_ATTENDANCE = 'attendance';
const TAB_LEAVE = 'leave';

function iso(date) {
  return date.toISOString().split('T')[0];
}

function isWithinLeave(record, dateString) {
  return record.status !== 'rejected' && dateString >= record.startDate && dateString <= record.endDate;
}

function CalendarTabIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function LeaveTabIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M9 15l2 2 4-4" />
    </svg>
  );
}

export default function Attendance() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === TAB_LEAVE ? TAB_LEAVE : TAB_ATTENDANCE;
  const { records, loading, error } = useAttendance(user?.id);
  const { leaves, loading: leavesLoading, error: leavesError, reload: reloadLeaves } = useLeaves(user?.id);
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

  function selectTab(tab) {
    const next = new URLSearchParams(searchParams);
    if (tab === TAB_LEAVE) next.set('tab', TAB_LEAVE);
    else next.delete('tab');
    setSearchParams(next);
  }

  async function handleLeaveSubmitted() {
    await reloadLeaves();
    selectTab(TAB_ATTENDANCE);
  }

  return (
    <div className="page attendance-page">
      <div className="page-header">
        <BackButton onClick={() => navigate('/worker/dashboard')} />
        <h1>Attendance</h1>
      </div>

      <div className="page-tabs" role="tablist" aria-label="Attendance sections">
        <button
          type="button"
          role="tab"
          id="attendance-tab-calendar"
          aria-controls="attendance-panel"
          aria-selected={activeTab === TAB_ATTENDANCE}
          className={`page-tab${activeTab === TAB_ATTENDANCE ? ' active' : ''}`}
          onClick={() => selectTab(TAB_ATTENDANCE)}
        >
          <CalendarTabIcon />
          Attendance
        </button>
        <button
          type="button"
          role="tab"
          id="attendance-tab-leave"
          aria-controls="attendance-panel"
          aria-selected={activeTab === TAB_LEAVE}
          className={`page-tab${activeTab === TAB_LEAVE ? ' active' : ''}`}
          onClick={() => selectTab(TAB_LEAVE)}
        >
          <LeaveTabIcon />
          Leave
          {(leaves || []).length > 0 && <span className="page-tab-count">{leaves.length}</span>}
        </button>
      </div>

      {activeTab === TAB_ATTENDANCE ? (
        <div
          className="tab-panel"
          id="attendance-panel"
          role="tabpanel"
          aria-labelledby="attendance-tab-calendar"
          key="attendance"
        >
          {error && <div className="error-banner">{error}</div>}

          <div className="card">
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

            <div className="attendance-summary attendance-summary--stats">
              <div>
                <h3>This month</h3>
                <div className="info-grid">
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
            </div>
          </div>
        </div>
      ) : (
        <div
          className="tab-panel"
          id="attendance-panel"
          role="tabpanel"
          aria-labelledby="attendance-tab-leave"
          key="leave"
        >
          {leavesError && <div className="error-banner">{leavesError}</div>}

          <ApplyLeave
            embedded
            onDone={handleLeaveSubmitted}
            onCancel={() => selectTab(TAB_ATTENDANCE)}
          />

          <div className="card">
            <div className="section-header">
              <div className="section-title-group">
                <h2>My leave requests</h2>
                <span className="section-badge">{(leaves || []).length}</span>
              </div>
            </div>

            {leavesLoading && <div className="loading-state">Loading leave requests…</div>}
            {!leavesLoading && (leaves || []).length === 0 && (
              <div className="empty-state">No leave requests yet.</div>
            )}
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
        </div>
      )}
    </div>
  );
}
