/**
 * WorkerAttendance — React port of frontend_V0/worker-dashboard/attendance/.
 * Monthly calendar view of attendance with present/absent/total-hours stats,
 * a legend, and an "Apply for Leave" modal wired to the applyLeave API.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAttendance, applyLeave } from '../../services/endpoints';
import { on, registerSocket } from '../../services/socket';
import { showToast } from '../../components/feedback/Toast';
import { isValidLeaveDateRange, leaveEndLimits, leaveStartLimits } from '../../utils/dateLimits';
import './WorkerAttendance.css';
import { getSession } from '../../services/storage';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const LEAVE_TYPES = ['Casual Leave', 'Sick Leave', 'Earned Leave', 'Other'];

function getWorkerId() {
  return Number(getSession().userId);
}

function calculateHours(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const [inH, inM] = checkIn.split(':').map(Number);
  const [outH, outM] = checkOut.split(':').map(Number);
  return outH + outM / 60 - (inH + inM / 60);
}

export default function WorkerAttendance({ onNavigate }) {
  const [records, setRecords] = useState([]);
  const [leaveModal, setLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ leaveType: '', startDate: '', endDate: '', reason: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadAttendance = useCallback(async () => {
    const workerId = getWorkerId();
    try {
      const data = workerId ? await getAttendance(workerId) : [];
      setRecords(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to load attendance:', error);
      setRecords([]);
    }
  }, []);

  useEffect(() => {
    loadAttendance();
    const offAttendance = on('attendance:change', loadAttendance);
    registerSocket(getSession().role || 'Worker', getWorkerId());
    const pollId = setInterval(loadAttendance, 15000);
    return () => {
      offAttendance();
      clearInterval(pollId);
    };
  }, [loadAttendance]);

  const calendar = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const today = now.getDate();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const recordFor = (day) => {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return records.find((r) => r.date === dateStr);
    };

    const cells = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push({ key: `empty-${i}`, empty: true });
    }

    let presentCount = 0;
    let absentCount = 0;
    let totalHours = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const record = recordFor(day);
      const isToday = day === today;
      const isWeekend = new Date(year, month, day).getDay() === 0;
      const cls = [];
      let hours = 0;

      if (isWeekend) {
        cls.push('weekend');
      } else if (day < today) {
        const hasRecord = record && record.checkIn;
        cls.push(hasRecord ? 'present' : 'absent');
        hours = hasRecord ? (record.checkOut ? calculateHours(record.checkIn, record.checkOut) : 8) : 0;
        if (hours > 0) {
          presentCount++;
          totalHours += hours;
        } else {
          absentCount++;
        }
      } else if (day === today) {
        const isCheckedIn = Boolean(record && record.checkIn);
        cls.push(isCheckedIn ? 'present' : 'pending');
        hours = isCheckedIn ? (record.checkOut ? calculateHours(record.checkIn, record.checkOut) : 8) : 0;
        if (hours > 0) {
          presentCount++;
          totalHours += hours;
        }
      } else {
        cls.push('pending');
      }

      if (isToday) cls.push('today');

      cells.push({ key: `day-${day}`, day, cls: cls.join(' '), hours });
    }

    return {
      monthYear: `${MONTH_NAMES[month]} ${year}`,
      cells,
      presentCount,
      absentCount,
      totalHours: Math.round(totalHours * 10) / 10,
    };
  }, [records]);

  const submitLeave = async (e) => {
    e.preventDefault();
    const { leaveType, startDate, endDate, reason } = leaveForm;
    if (!leaveType) {
      showToast('Please select a leave type.', 'error');
      return;
    }
    if (!startDate) {
      showToast('Please select a start date.', 'error');
      return;
    }
    if (!endDate) {
      showToast('Please select an end date.', 'error');
      return;
    }
    if (!isValidLeaveDateRange(startDate, endDate)) {
      showToast('Choose leave dates from tomorrow through the next 60 days. Leave can last up to 30 days.', 'error');
      return;
    }
    if (reason.trim().length < 10) {
      showToast('Please provide a reason (min 10 characters).', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await applyLeave({
        userId: getWorkerId(),
        leaveType,
        startDate,
        endDate,
        reason: reason.trim(),
      });
      showToast('Leave request submitted successfully!', 'success');
      setLeaveModal(false);
      setLeaveForm({ leaveType: '', startDate: '', endDate: '', reason: '' });
    } catch (error) {
      showToast(error.message || 'Failed to submit leave request', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page worker-attendance-port">
      <div className="page-header">
        <div className="header-left">
          <button className="btn-back" onClick={() => onNavigate && onNavigate('dashboard')} aria-label="Go back">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <h1>My Attendance</h1>
        </div>
        <div className="header-right">
          <button className="btn-apply-leave" onClick={() => setLeaveModal(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Apply for Leave
          </button>
        </div>
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <span className="stat-value">{calendar.presentCount}</span>
          <span className="stat-label">PRESENT</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{calendar.absentCount}</span>
          <span className="stat-label">ABSENT</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{calendar.totalHours}</span>
          <span className="stat-label">TOTAL HOURS</span>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2>{calendar.monthYear}</h2>
          <div className="legend">
            <div className="legend-item">
              <div className="legend-dot present" />Present
            </div>
            <div className="legend-item">
              <div className="legend-dot leave" />Leave
            </div>
            <div className="legend-item">
              <div className="legend-dot absent" />Absent
            </div>
            <div className="legend-item">
              <div className="legend-dot weekend" />Weekend
            </div>
          </div>
        </div>
        <div className="calendar-grid">
          {DAY_NAMES.map((name) => (
            <div className="calendar-day-name" key={name}>
              {name}
            </div>
          ))}
          {calendar.cells.map((cell) =>
            cell.empty ? (
              <div className="calendar-day empty" key={cell.key} />
            ) : (
              <div className={`calendar-day ${cell.cls}`} key={cell.key}>
                <span>{cell.day}</span>
                <span className="day-hours">{cell.hours > 0 ? cell.hours + 'h' : '--'}</span>
              </div>
            ),
          )}
        </div>
      </div>

      {/* Apply for Leave Modal */}
      {leaveModal && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setLeaveModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <h3 className="modal-title">Apply for Leave</h3>
              <button className="modal-close" onClick={() => setLeaveModal(false)}>
                &times;
              </button>
            </div>
            <form className="modal-body" onSubmit={submitLeave}>
              <div className="form-group">
                <label className="form-label" htmlFor="leaveType">
                  Leave Type
                </label>
                <select
                  id="leaveType"
                  className="form-input"
                  value={leaveForm.leaveType}
                  onChange={(e) => setLeaveForm((f) => ({ ...f, leaveType: e.target.value }))}
                >
                  <option value="">Select leave type</option>
                  {LEAVE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="startDate">
                  Start Date
                </label>
                <input
                  type="date"
                  id="startDate"
                  {...leaveStartLimits()}
                  className="form-input"
                  value={leaveForm.startDate}
                  onChange={(e) => setLeaveForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="endDate">
                  End Date
                </label>
                <input
                  type="date"
                  id="endDate"
                  {...leaveEndLimits(leaveForm.startDate)}
                  className="form-input"
                  value={leaveForm.endDate}
                  onChange={(e) => setLeaveForm((f) => ({ ...f, endDate: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="leaveReason">
                  Reason
                </label>
                <textarea
                  id="leaveReason"
                  className="form-textarea"
                  rows="3"
                  placeholder="Reason for leave (min 10 characters)"
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm((f) => ({ ...f, reason: e.target.value }))}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="modal-btn cancel" onClick={() => setLeaveModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="modal-btn" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}