import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import BackButton from '../../components/BackButton/BackButton';
import StatCard from '../../components/StatCard/StatCard';
import Modal from '../../components/Modal/Modal';
import '../../components/Modal/Modal.css';
import './WorkerManagementFarmer.css';
import WorkerCard from './components/WorkerCard';
import PendingRequestCard from './components/PendingRequestCard';
import PaymentSection from './components/PaymentSection';
import Tasks from '../farmer/Tasks/Tasks';
import Attendance from '../farmer/Attendance/Attendance';
import { useToast } from '../../components/feedback/ToastProvider';
import { usersSlice } from '../../features/farmerDashboard/farmerDashboardSlices';
import {
  cancelFarmerWorkerPayment,
  confirmFarmerWorkerPayment,
  createFarmerWorkerPayment,
  fetchFarmerWorkerPayments,
  fetchFarmerWorkerRequests,
  respondToFarmerWorkerRequest,
  unassignFarmerWorker,
} from '../../features/farmerWorkers/farmerWorkersSlice';

const MANAGEMENT_SECTIONS = ['workers', 'tasks', 'attendance', 'wages'];

export default function WorkerManagementFarmer({ onNavigate }) {
  const dispatch = useDispatch();
  const workersState = useSelector((state) => state.farmerUsers);
  const farmerWorkersState = useSelector((state) => state.farmerWorkers);
  const workers = workersState.items;
  const pendingRequests = farmerWorkersState.requests.items;
  const paymentHistory = farmerWorkersState.payments.items.filter((payment) => payment.status === 'paid');
  const isLoading = workersState.status === 'loading';
  const error = workersState.error;
  const [searchTerm, setSearchTerm] = useState('');
  const [paymentWorker, setPaymentWorker] = useState(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [pendingPayment, setPendingPayment] = useState(null);
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [paymentRefreshKey, setPaymentRefreshKey] = useState(0);

  const filteredWorkers = useMemo(() => {
    if (!searchTerm) return workers;
    const term = searchTerm.toLowerCase();
    return workers.filter(w => 
      (w.name || '').toLowerCase().includes(term) ||
      (w.role || '').toLowerCase().includes(term) ||
      (w.phone || '').includes(term)
    );
  }, [workers, searchTerm]);

  const stats = useMemo(() => {
    const total = workers.length;
    const active = workers.filter(w => w.status === 'active').length;
    const onLeave = workers.filter(w => w.status === 'pending' || w.status === 'on-leave').length;
    const avgAttendance = workers.length > 0
      ? Math.round(workers.reduce((sum, w) => sum + (w.attendance || 0), 0) / workers.length)
      : 0;
    return { total, active, onLeave, avgAttendance };
  }, [workers]);

  // App-wide toast: the page's own .toast clashed with the global .toast styles.
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSection = searchParams.get('section');
  const activeSection = MANAGEMENT_SECTIONS.includes(requestedSection)
    ? requestedSection
    : 'workers';

  const refreshData = () => Promise.all([
    dispatch(usersSlice.fetchItems()),
    dispatch(fetchFarmerWorkerRequests()),
    dispatch(fetchFarmerWorkerPayments()),
  ]);

  async function handleAcceptRequest(requestId) {
    try {
      await dispatch(respondToFarmerWorkerRequest({ requestId, status: 'accepted' })).unwrap();
      showToast('Worker accepted!');
      await Promise.all([dispatch(usersSlice.fetchItems()), dispatch(fetchFarmerWorkerRequests())]);
    } catch (err) {
      showToast(err.message || 'Failed to accept request', 'error');
    }
  }

  async function handleRejectRequest(requestId) {
    try {
      await dispatch(respondToFarmerWorkerRequest({ requestId, status: 'rejected' })).unwrap();
      showToast('Worker rejected.');
      await dispatch(fetchFarmerWorkerRequests());
    } catch (err) {
      showToast(err.message || 'Failed to reject request', 'error');
    }
  }

  function handleViewWorker(workerId) {
    if (onNavigate) {
      onNavigate('view-worker', workerId);
    } else {
      window.location.href = `/farmer/workers/${workerId}`;
    }
  }

  function handleAssignTask(workerId) {
    // Opens the Tasks tab with the create form ready for this worker.
    navigate(`/farmer/workers?section=tasks&assign=${workerId}`);
  }

  function handleAddWorker() {
    if (onNavigate) {
      onNavigate('add-worker');
    } else {
      window.location.href = '/farmer/workers/add';
    }
  }

  function handleClosePayments() {
    setPaymentWorker(null);
  }

  function handleSelectSection(section) {
    const params = new URLSearchParams(searchParams);
    if (section === 'workers') params.delete('section');
    else params.set('section', section);
    setSearchParams(params);
  }

  function handleSelectWorkerForPayment(worker) {
    setPaymentWorker(worker);
  }

  async function handleUnassign(worker) {
    const label = worker?.name || `Worker #${worker?.id}`;
    if (!window.confirm(`Unassign ${label}? Their completed tasks, attendance and wages stay in history.`)) return;
    try {
      await dispatch(unassignFarmerWorker(worker.id)).unwrap();
      await dispatch(usersSlice.fetchItems());
      window.alert(`${label} has been unassigned.`);
    } catch (err) {
      window.alert(err?.message || farmerWorkersState.unassign.error || 'Could not unassign this worker.');
    }
  }

  function handleCreatePayment(paymentData) {
    setPendingPayment(paymentData);
    setConfirmModalOpen(true);
  }

  async function handleConfirmPayment() {
    if (!pendingPayment || paymentSubmitting) return;
    setPaymentSubmitting(true);
    try {
      let paymentId = pendingPayment.paymentId;
      let calculatedAmount = pendingPayment.totalAmount;
      if (!paymentId) {
        const created = await dispatch(createFarmerWorkerPayment({
          workerId: pendingPayment.workerId,
          periodStart: pendingPayment.periodStart,
          periodEnd: pendingPayment.periodEnd,
          overrideWageRate: pendingPayment.wageRate,
        })).unwrap();
        paymentId = created.id;
        calculatedAmount = created.calculatedAmount;
        setPendingPayment((current) => ({ ...current, paymentId }));
      }
      await dispatch(confirmFarmerWorkerPayment({ paymentId, payload: {
        actualAmount: Number(calculatedAmount ?? pendingPayment.totalAmount),
        paymentMethod: pendingPayment.paymentMethod || 'cash',
        transactionRef: pendingPayment.transactionRef || undefined,
        notes: pendingPayment.notes || undefined,
      } })).unwrap();
      showToast('Wage recorded as paid. The worker has been notified.');
      setConfirmModalOpen(false);
      setPendingPayment(null);
      setPaymentRefreshKey((key) => key + 1);
      await Promise.all([dispatch(fetchFarmerWorkerPayments()), dispatch(usersSlice.fetchItems())]);
    } catch (err) {
      showToast(err.message || 'Failed to record wage payment', 'error');
    } finally {
      setPaymentSubmitting(false);
    }
  }

  async function handleClosePaymentModal() {
    if (paymentSubmitting) return;
    if (pendingPayment?.paymentId) {
      try {
        await dispatch(cancelFarmerWorkerPayment(pendingPayment.paymentId)).unwrap();
      } catch (err) {
        showToast(err.message || 'Could not cancel the pending wage record', 'error');
        return;
      }
    }
    setConfirmModalOpen(false);
    setPendingPayment(null);
  }

  function handleBack() {
    if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      window.location.href = '/farmer/dashboard';
    }
  }

  useEffect(() => {
    if (workersState.status === 'idle') dispatch(usersSlice.fetchItems());
    if (farmerWorkersState.requests.status === 'idle') dispatch(fetchFarmerWorkerRequests());
    if (farmerWorkersState.payments.status === 'idle') dispatch(fetchFarmerWorkerPayments());
  }, [
    dispatch,
    workersState.status,
    farmerWorkersState.requests.status,
    farmerWorkersState.payments.status,
  ]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (confirmModalOpen) return;
        if (paymentWorker) handleClosePayments();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmModalOpen, paymentWorker]);

  const getInitials = (name) => {
    if (!name) return 'UN';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getStatusClass = (status) => {
    if (status === 'pending' || status === 'on-leave') return 'on-leave';
    if (status === 'active') return 'active';
    return 'inactive';
  };

  const getStatusText = (status) => {
    if (status === 'pending' || status === 'on-leave') return 'On Leave';
    if (status === 'active') return 'Active';
    return 'Inactive';
  };

  return (
    <div className="worker-management-page">
      <div className="worker-management-container">
      <header className="page-header">
        <div className="header-left">
          <BackButton onClick={handleBack} />
          <div className="header-title-group">
            <h1 className="page-title">Worker Management</h1>
          </div>
        </div>
        <div className="header-actions">
          {activeSection === 'workers' && (
            <button className="add-worker-btn" onClick={handleAddWorker}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Add Worker
            </button>
          )}
        </div>
      </header>

      <nav className="worker-management-tabs" aria-label="Worker management sections">
        {MANAGEMENT_SECTIONS.map((section) => (
          <button
            key={section}
            type="button"
            className={`worker-management-tab${activeSection === section ? ' active' : ''}`}
            aria-current={activeSection === section ? 'page' : undefined}
            onClick={() => handleSelectSection(section)}
          >
            {section === 'workers' ? 'Workers' : section === 'tasks' ? 'Tasks' : section === 'attendance' ? 'Attendance' : 'Wages'}
          </button>
        ))}
      </nav>

      {activeSection === 'workers' && (
      <main className="main-content" id="mainContent">
        <div className="stats-row">
          <StatCard
            className="gradient-green"
            icon={null}
            label="Total Workers"
            value={stats.total}
          />
          <StatCard
            className="gradient-blue"
            icon={null}
            label="Active Today"
            value={stats.active}
          />
          <StatCard
            className="gradient-red"
            icon={null}
            label="On Leave"
            value={stats.onLeave}
          />
          <StatCard
            className="gradient-purple"
            icon={null}
            label="Avg Attendance"
            value={`${stats.avgAttendance}%`}
          />
        </div>

        <div className="section-header">
          <h2 className="section-title">Worker Profiles</h2>
          <div className="search-box">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              id="searchInput"
              placeholder="Search workers..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {pendingRequests.length > 0 && (
          <div id="pendingRequestsSection" style={{ marginBottom: '32px' }}>
            <div className="section-header">
              <h2 className="section-title" style={{ color: '#b45309' }}>Pending Worker Requests</h2>
              <span className="stat-new-badge">{pendingRequests.length} pending</span>
            </div>
            <div className="pending-requests-list">
              {pendingRequests.map(req => (
                <PendingRequestCard
                  key={req.id}
                  request={req}
                  onAccept={() => handleAcceptRequest(req.id)}
                  onReject={() => handleRejectRequest(req.id)}
                />
              ))}
            </div>
          </div>
        )}

        <div className="workers-grid" id="workersGrid">
          {isLoading ? (
            <div className="loading" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '32px' }}>
              <p>Loading workers...</p>
            </div>
          ) : error ? (
            <div className="error" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '32px' }}>
              <p>{error}</p>
              <button onClick={refreshData} style={{ marginTop: '12px', padding: '8px 16px', background: '#266210', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>
                Retry
              </button>
            </div>
          ) : filteredWorkers.length === 0 ? (
            <div className="no-workers" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '32px', color: '#64748B' }}>
              No workers found. Add a new worker to get started.
            </div>
          ) : (
            filteredWorkers.map(worker => (
              <WorkerCard
                key={worker.id}
                worker={worker}
                initials={getInitials(worker.name)}
                statusClass={getStatusClass(worker.status)}
                statusText={getStatusText(worker.status)}
                onViewDetails={() => handleViewWorker(worker.id)}
                onAssignTask={() => handleAssignTask(worker.id)}
                onUnassign={() => handleUnassign(worker)}
              />
            ))
          )}
        </div>
      </main>
      )}

      {activeSection === 'tasks' && (
        <div className="worker-management-tab-content">
          <Tasks onBack={handleBack} onNavigate={onNavigate} embedded />
        </div>
      )}
      {activeSection === 'attendance' && (
        <div className="worker-management-tab-content">
          <Attendance onBack={handleBack} onNavigate={onNavigate} embedded />
        </div>
      )}
      {activeSection === 'wages' && (
        <div className="worker-management-tab-content">
          <PaymentSection
            workers={workers}
            selectedWorker={paymentWorker}
            onClose={handleClosePayments}
            onSelectWorker={handleSelectWorkerForPayment}
            onCreatePayment={handleCreatePayment}
            payments={paymentHistory}
            paymentRefreshKey={paymentRefreshKey}
          />
        </div>
      )}
      </div>

      <Modal
        id="confirmModal"
        active={confirmModalOpen}
        onClose={handleClosePaymentModal}
      >
        <div className="modal">
          <div className="modal-header">
            <h3>Confirm Payment</h3>
            <button className="modal-close" onClick={handleClosePaymentModal} disabled={paymentSubmitting}>&times;</button>
          </div>
          {pendingPayment && (
            <div className="modal-body">
              <div className="payment-summary">
                <h4>Payment Summary</h4>
                <div className="summary-row">
                  <span>Worker:</span>
                  <span>{pendingPayment.workerName}</span>
                </div>
                <div className="summary-row">
                  <span>Days Worked:</span>
                  <span>{pendingPayment.eligibleDays}</span>
                </div>
                <div className="summary-row">
                  <span>Hours Worked:</span>
                  <span>{pendingPayment.hoursWorked}</span>
                </div>
                {pendingPayment.periodStart && pendingPayment.periodEnd && (
                  <div className="summary-row">
                    <span>Attendance Period:</span>
                    <span>{pendingPayment.periodStart} to {pendingPayment.periodEnd}</span>
                  </div>
                )}
                <div className="summary-row highlight">
                  <span>Daily Wage Rate:</span>
                  <span>₹{pendingPayment.wageRate}/day</span>
                </div>
                <div className="summary-row total">
                  <span>Total Amount:</span>
                  <span>₹{pendingPayment.totalAmount}</span>
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="paymentMethod">Payment Method</label>
                <select id="paymentMethod" defaultValue={pendingPayment.paymentMethod} onChange={(e) => setPendingPayment({ ...pendingPayment, paymentMethod: e.target.value })}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI Transfer</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="transactionRef">Transaction Reference (Optional)</label>
                <input
                  type="text"
                  id="transactionRef"
                  placeholder="Enter reference number"
                  value={pendingPayment.transactionRef || ''}
                  onChange={(e) => setPendingPayment({ ...pendingPayment, transactionRef: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label htmlFor="paymentNotes">Notes (Optional)</label>
                <textarea
                  id="paymentNotes"
                  rows="2"
                  placeholder="Add any notes..."
                  value={pendingPayment.notes || ''}
                  onChange={(e) => setPendingPayment({ ...pendingPayment, notes: e.target.value })}
                />
              </div>
            </div>
          )}
          <div className="modal-actions">
            <button className="modal-btn modal-btn-cancel" onClick={handleClosePaymentModal} disabled={paymentSubmitting}>
              {pendingPayment?.paymentId ? 'Cancel payment record' : 'Cancel'}
            </button>
            <button className="modal-btn modal-btn-confirm" onClick={handleConfirmPayment} disabled={paymentSubmitting}>
              {paymentSubmitting ? 'Recording payment…' : 'Confirm & Pay'}
            </button>
          </div>
        </div>
      </Modal>

    </div>
  );
}
