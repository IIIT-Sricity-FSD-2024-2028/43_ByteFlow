import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getTestDate } from '../../../services/storage';
import useSocketEvent from '../../../hooks/useSocketEvent';
import { useToast } from '../../../components/feedback/ToastProvider';
import { usersSlice } from '../../../features/farmerDashboard/farmerDashboardSlices';
import {
  farmerAttendanceRepository,
  farmerLeavesRepository,
} from '../../../features/farmerWorkers/repositories';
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

function errorMessage(error, fallback) {
  return typeof error === 'string' ? error : error?.message || fallback;
}

export default function Attendance({ onBack, onNavigate, embedded = false }) {
  const dispatch = useDispatch();
  const workersState = useSelector((state) => state.farmerUsers);
  const attendanceState = useSelector((state) => state.farmerAttendance);
  const leaveState = useSelector((state) => state.farmerLeaves);
  const { showToast } = useToast();
  const workers = workersState.items;
  const leaveRequests = leaveState.items;
  const [filter, setFilter] = useState('all');

  const todayStr = useMemo(
    () => getTestDate() || new Date().toISOString().split('T')[0],
    [],
  );

  const loadAttendanceData = useCallback(() => Promise.all([
    dispatch(usersSlice.fetchItems()),
    dispatch(farmerAttendanceRepository.readAll()),
    dispatch(farmerLeavesRepository.readAll()),
  ]), [dispatch]);

  useEffect(() => {
    loadAttendanceData();
    const timer = setInterval(() => loadAttendanceData(true), 30000);
    return () => clearInterval(timer);
  }, [loadAttendanceData]);

  // A worker's check-in/check-out shows up here without reloading the page.
  useSocketEvent('attendance:change', () => loadAttendanceData(true));

  const { attendanceRecords, workedIds, pendingRequests } = useMemo(() => {
    const workerIds = new Set(workers.map((worker) => Number(worker.id)));
    const todays = [...attendanceState.items]
      .filter((record) => workerIds.has(Number(record.userId)) && String(record.date || '').slice(0, 10) === todayStr)
      .sort((a, b) => Number(a.id) - Number(b.id));
    const attendanceByWorker = new Map(todays.map((record) => [Number(record.userId), record]));
    const nameById = new Map(workers.map((worker) => [Number(worker.id), worker.name]));
    return {
      workedIds: [...new Set(
        todays.filter((record) => WORKED_STATUSES.includes(record.status)).map((record) => Number(record.userId)),
      )],
      pendingRequests: todays
        .filter((record) => nameById.has(Number(record.userId)) && String(record.status).startsWith('pending'))
        .map((record) => ({
          workerId: record.userId,
          attendanceId: record.id,
          workerName: nameById.get(Number(record.userId)),
          status: record.status,
          checkIn: record.checkIn || '-',
          checkOut: record.checkOut || '-',
        })),
      attendanceRecords: workers.map((worker) => {
        const attendance = attendanceByWorker.get(Number(worker.id));
        return {
          workerId: worker.id,
          attendanceId: attendance?.id ?? null,
          workerName: worker.name,
          status: attendance?.status || 'absent',
          checkIn: attendance?.checkIn || '-',
          checkOut: attendance?.checkOut || '-',
          hours: attendance?.hoursWorked || 0,
          date: todayStr,
          locationVerification: attendance?.locationVerification || null,
          checkInLocation: attendance?.checkInLocation || null,
        };
      }),
    };
  }, [attendanceState.items, todayStr, workers]);

  const loading = workersState.status === 'loading' || attendanceState.status === 'loading';
  const loadError = workersState.error || attendanceState.error || leaveState.error;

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
      await dispatch(farmerLeavesRepository.approve(id)).unwrap();
      showToast('Leave request approved');
    } catch (error) {
      showToast(errorMessage(error, 'Failed to approve leave.'), 'error');
    }
  };

  const handleRejectLeave = async (id) => {
    try {
      await dispatch(farmerLeavesRepository.reject(id)).unwrap();
      showToast('Leave request rejected');
    } catch (error) {
      showToast(errorMessage(error, 'Failed to reject leave.'), 'error');
    }
  };

  // Real approval flow (V0 parity): pending check-ins grant 8 hours on
  // approval, rejections count 0. Persists through the attendance API.
  const handleAttendanceAction = async (record, action) => {
    if (!record.attendanceId) return;
    const isCheckout = record.status === 'pending_checkout';
    try {
      if (action === 'approve') {
        await dispatch(farmerAttendanceRepository.approve(record.attendanceId)).unwrap();
        showToast(isCheckout ? `${record.workerName}'s check-out approved` : `${record.workerName}'s check-in approved — 8 hours counted`);
      } else {
        await dispatch(farmerAttendanceRepository.reject(record.attendanceId)).unwrap();
        showToast(`${record.workerName}'s ${isCheckout ? 'check-out' : 'check-in'} rejected — 0 hours`);
      }
    } catch (err) {
      showToast(errorMessage(err, `Failed to ${action} attendance.`), 'error');
    }
  };

  return (
    <div className="farmer-attendance-page">
      <div className="container">
        {/* Header */}
        <header className="page-header">
          <div className="header-left">
            {!embedded && (
              <button
                className="back-btn"
                onClick={() => (onBack ? onBack() : onNavigate ? onNavigate('dashboard') : window.history.back())}
                title="Back to Dashboard"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
              </button>
            )}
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

        {loadError && (
          <div className="attendance-load-error" role="alert">
            {loadError}
            <button type="button" onClick={loadAttendanceData}>Retry</button>
          </div>
        )}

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
                      <button className="btn-sm btn-approve" disabled={attendanceState.mutationStatus === 'saving'} onClick={() => handleAttendanceAction(r, 'approve')}>
                        Approve
                      </button>
                      <button className="btn-sm btn-reject" disabled={attendanceState.mutationStatus === 'saving'} onClick={() => handleAttendanceAction(r, 'reject')}>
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
                      disabled={leaveState.mutationStatus === 'saving'}
                      onClick={() => handleApproveLeave(leave.id)}
                    >
                      Approve
                    </button>
                    <button
                      className="btn-sm btn-reject"
                      disabled={leaveState.mutationStatus === 'saving'}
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
                          <button className="btn-sm btn-approve" disabled={attendanceState.mutationStatus === 'saving'} onClick={() => handleAttendanceAction(r, 'approve')}>
                            Approve
                          </button>
                          <button className="btn-sm btn-reject" disabled={attendanceState.mutationStatus === 'saving'} onClick={() => handleAttendanceAction(r, 'reject')}>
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
