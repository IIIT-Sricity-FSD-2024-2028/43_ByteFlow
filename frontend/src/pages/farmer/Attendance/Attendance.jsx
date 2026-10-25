import React, { useState, useEffect, useMemo } from 'react';
import api from '../../../services/apiClient';
import { getTestDate } from '../../../services/storage';
import useSocketEvent from '../../../hooks/useSocketEvent';
import { useToast } from '../../../components/feedback/ToastProvider';
import './Attendance.css';

// Statuses that mean the worker turned up today.
const WORKED_STATUSES = ['present', 'pending_checkout', 'approved'];

const STATUS_LABELS = {
  pending_checkin: 'Check-in pending',
  pending_checkout: 'Check-out pending',
  present: 'Present',
  approved: 'Checked out',
  rejected: 'Rejected',
  absent: 'Absent',
};

export default function Attendance({ onBack, onNavigate }) {
  const { showToast } = useToast();
  const [workers, setWorkers] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [workedIds, setWorkedIds] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const todayStr = useMemo(
    () => getTestDate() || new Date().toISOString().split('T')[0],
    [],
  );

  // `silent` refreshes in place (live updates) without the loading flash.
  const loadAttendanceData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [usersData, attData, leavesData] = await Promise.all([
        api.getUsers(),
        api.getAttendanceByDate(todayStr),
        api.getPendingLeaves(),
      ]);

      const workerUsers = (usersData || []).filter((u) => u.role === 'Worker');
      setWorkers(workerUsers);

      // Oldest first, so each worker's row shows their latest session today.
      const todays = [...(attData || [])].sort((a, b) => Number(a.id) - Number(b.id));
      const attMap = new Map(todays.map((a) => [a.userId, a]));
      const nameById = new Map(workerUsers.map((w) => [w.id, w.name]));
      // Present = worked any session today, even if the latest one is still pending.
      setWorkedIds([...new Set(todays.filter((a) => WORKED_STATUSES.includes(a.status)).map((a) => a.userId))]);
      // Every session waiting on the farmer, even an earlier one the worker
      // has already moved past by checking in again.
      setPendingRequests(
        todays
          .filter((a) => nameById.has(a.userId) && String(a.status).startsWith('pending'))
          .map((a) => ({
            workerId: a.userId,
            attendanceId: a.id,
            workerName: nameById.get(a.userId),
            status: a.status,
            checkIn: a.checkIn || '-',
            checkOut: a.checkOut || '-',
          })),
      );
      const initialRecords = workerUsers.map((w) => {
        const att = attMap.get(w.id);
        return {
          workerId: w.id,
          attendanceId: att ? att.id : null,
          workerName: w.name,
          status: att ? att.status : 'absent',
          checkIn: att ? att.checkIn : '-',
          checkOut: att ? att.checkOut : '-',
          hours: att ? att.hoursWorked || 0 : 0,
          date: todayStr,
          locationVerification: att?.locationVerification || null,
          checkInLocation: att?.checkInLocation || null,
        };
      });

      setAttendanceRecords(initialRecords);
      setLeaveRequests(leavesData || []);
    } catch (err) {
      console.error('Error fetching attendance data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAttendanceData();
    // Fallback in case the live socket is down.
    const timer = setInterval(() => loadAttendanceData(true), 30000);
    return () => clearInterval(timer);
  }, [todayStr]);

  // A worker's check-in/check-out shows up here without reloading the page.
  useSocketEvent('attendance:change', () => loadAttendanceData(true));

  const stats = useMemo(() => {
    const total = attendanceRecords.length;
    const present = attendanceRecords.filter(
      (r) => WORKED_STATUSES.includes(r.status) || workedIds.includes(r.workerId),
    ).length;
    const pending = pendingRequests.length;
    const absent = attendanceRecords.filter(
      (r) => (r.status === 'absent' || r.status === 'rejected') && !workedIds.includes(r.workerId),
    ).length;
    const leave = leaveRequests.length;
    return { total, present, pending, absent, leave };
  }, [attendanceRecords, leaveRequests, pendingRequests, workedIds]);

  const filteredRecords = useMemo(() => {
    if (filter === 'all') return attendanceRecords;
    if (filter === 'present') {
      return attendanceRecords.filter((r) => WORKED_STATUSES.includes(r.status) || workedIds.includes(r.workerId));
    }
    if (filter === 'pending') return attendanceRecords.filter((r) => String(r.status).startsWith('pending'));
    if (filter === 'absent') {
      return attendanceRecords.filter((r) => (r.status === 'absent' || r.status === 'rejected') && !workedIds.includes(r.workerId));
    }
    return attendanceRecords.filter((r) => r.status === filter);
  }, [attendanceRecords, filter, workedIds]);

  const handleApproveLeave = async (id) => {
    try {
      await api.approveLeave(id);
      showToast('Leave request approved');
      setLeaveRequests((prev) => prev.filter((l) => l.id !== id));
    } catch {
      showToast('Failed to approve leave.', 'error');
    }
  };

  const handleRejectLeave = async (id) => {
    try {
      await api.rejectLeave(id);
      showToast('Leave request rejected');
      setLeaveRequests((prev) => prev.filter((l) => l.id !== id));
    } catch {
      showToast('Failed to reject leave.', 'error');
    }
  };

  // Real approval flow (V0 parity): pending check-ins grant 8 hours on
  // approval, rejections count 0. Persists through the attendance API.
  const handleAttendanceAction = async (record, action) => {
    if (!record.attendanceId) return;
    const isCheckout = record.status === 'pending_checkout';
    try {
      if (action === 'approve') {
        await api.approveAttendance(record.attendanceId);
        showToast(isCheckout ? `${record.workerName}'s check-out approved` : `${record.workerName}'s check-in approved — 8 hours counted`);
      } else {
        await api.rejectAttendance(record.attendanceId);
        showToast(`${record.workerName}'s ${isCheckout ? 'check-out' : 'check-in'} rejected — 0 hours`);
      }
      await loadAttendanceData(true);
    } catch (err) {
      showToast(err?.message || `Failed to ${action} attendance.`, 'error');
    }
  };

  return (
    <div className="farmer-attendance-page">
      <div className="container">
        {/* Header */}
        <header className="page-header">
          <div className="header-left">
            <button
              className="back-btn"
              onClick={() => (onBack ? onBack() : onNavigate ? onNavigate('dashboard') : window.history.back())}
              title="Back to Dashboard"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="page-title">Attendance Management</h1>
          </div>
        </header>

        {/* Filter Tabs */}
        <div className="filter-tabs">
          <button
            className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All Workers
          </button>
          <button
            className={`filter-tab ${filter === 'present' ? 'active' : ''}`}
            onClick={() => setFilter('present')}
          >
            Present ({stats.present})
          </button>
          <button
            className={`filter-tab ${filter === 'pending' ? 'active' : ''}`}
            onClick={() => setFilter('pending')}
          >
            Waiting Approval ({stats.pending})
          </button>
          <button
            className={`filter-tab ${filter === 'absent' ? 'active' : ''}`}
            onClick={() => setFilter('absent')}
          >
            Absent ({stats.absent})
          </button>
        </div>

        {/* Attendance Stats */}
        <div className="attendance-stats">
          <div className="stat-card">
            <span className="stat-value">{stats.total}</span>
            <span className="stat-label">Total Workers</span>
          </div>
          <div className="stat-card">
            <span className="stat-value" style={{ color: '#266210' }}>
              {stats.present}
            </span>
            <span className="stat-label">Present Today</span>
          </div>
          <div className="stat-card">
            <span className="stat-value" style={{ color: '#CC3636' }}>
              {stats.absent}
            </span>
            <span className="stat-label">Absent</span>
          </div>
          <div className="stat-card leave-stat-card">
            <span className="stat-value" style={{ color: '#D97706' }}>
              {stats.leave}
            </span>
            <span className="stat-label">Applied for Leave</span>
          </div>
        </div>

        {/* Check-ins / check-outs waiting for the farmer */}
        {pendingRequests.length > 0 && (
          <div className="leave-requests-section attendance-approvals">
            <h3 className="section-title">Waiting for Your Approval</h3>
            <div className="leave-requests-list">
              {pendingRequests.map((r) => (
                  <div key={r.attendanceId} className="leave-request-card">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <span className="leave-worker-name">{r.workerName}</span>
                        <span className="leave-badge">
                          {r.status === 'pending_checkout' ? 'Check-out request' : 'Check-in request'}
                        </span>
                      </div>
                      <div className="leave-details">
                        <span>🕘 Checked in {r.checkIn || '-'}</span>
                        {r.status === 'pending_checkout' && <span>🕔 Checked out {r.checkOut || '-'}</span>}
                      </div>
                    </div>
                    <div className="leave-actions">
                      <button className="btn-sm btn-approve" onClick={() => handleAttendanceAction(r, 'approve')}>
                        Approve
                      </button>
                      <button className="btn-sm btn-reject" onClick={() => handleAttendanceAction(r, 'reject')}>
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Leave Requests Section */}
        {leaveRequests.length > 0 && (
          <div className="leave-requests-section">
            <h3 className="section-title">Pending Leave Requests</h3>
            <div className="leave-requests-list">
              {leaveRequests.map((leave) => (
                <div key={leave.id} className="leave-request-card">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <span className="leave-worker-name">{leave.userName}</span>
                      <span className="leave-badge">{leave.leaveType || 'Leave'}</span>
                    </div>
                    <div className="leave-details">
                      <span>📅 {leave.startDate} to {leave.endDate}</span>
                      <span>💬 Reason: {leave.reason}</span>
                    </div>
                  </div>
                  <div className="leave-actions">
                    <button
                      className="btn-sm btn-approve"
                      onClick={() => handleApproveLeave(leave.id)}
                    >
                      Approve
                    </button>
                    <button
                      className="btn-sm btn-reject"
                      onClick={() => handleRejectLeave(leave.id)}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Attendance Table */}
        <div className="attendance-table-card">
          <h3 className="section-title">Daily Field Attendance Log ({todayStr})</h3>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '30px', color: '#64748B' }}>
              Loading attendance roster...
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Worker</th>
                  <th>Status</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th>Hours Worked</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((r) => (
                  <tr key={r.workerId}>
                    <td>
                      <div className="worker-info">
                        <div className="worker-avatar">
                          {(r.workerName || 'W')[0]}
                        </div>
                        <span className="worker-name">{r.workerName}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`status-badge ${r.status}`}>
                        {STATUS_LABELS[r.status] || r.status}
                      </span>
                      {r.locationVerification && (
                        <span
                          className={`status-badge ${
                            r.locationVerification.status === 'verified' ? 'present' : 'rejected'
                          }`}
                          style={{ marginLeft: 6 }}
                          title={r.locationVerification.message}
                        >
                          {r.locationVerification.status === 'verified'
                            ? 'location verified'
                            : String(r.locationVerification.status).replace(/_/g, ' ')}
                        </span>
                      )}
                    </td>
                    <td>{r.checkIn}</td>
                    <td>{r.checkOut}</td>
                    <td>{r.hours > 0 ? `${r.hours} hrs` : '-'}</td>
                    <td>{r.date}</td>
                    <td>
                      {String(r.status || '').startsWith('pending') ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn-sm btn-approve" onClick={() => handleAttendanceAction(r, 'approve')}>
                            Approve
                          </button>
                          <button className="btn-sm btn-reject" onClick={() => handleAttendanceAction(r, 'reject')}>
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span style={{ color: '#94A3B8' }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
