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
  workerManagementUiActions,
  workerPaymentsRepository,
  workerRequestsRepository,
  workerManagementUiReset,
} from '../../features/farmerWorkers/repositories';
import { goTo } from '../../services/navigation';

const MANAGEMENT_SECTIONS = ['workers', 'tasks', 'attendance', 'wages'];

function errorMessage(error, fallback) {
  return typeof error === 'string' ? error : error?.message || fallback;
}

export default function WorkerManagementFarmer({ onNavigate }) {
  const dispatch = useDispatch();
  const workersState = useSelector((state) => state.farmerUsers);
  const requestsState = useSelector((state) => state.farmerWorkerRequests);
  const paymentsState = useSelector((state) => state.farmerWorkerPayments);
  const workerUi = useSelector((state) => state.farmerWorkersUi);
  const workers = workersState.items;
  const pendingRequests = requestsState.items.filter((request) => request.type === 'worker_request' && request.status === 'pending');
  const selectedPaymentWorker = workers.find((worker) => Number(worker.id) === Number(workerUi.selectedPaymentWorkerId)) || null;
  const pendingPayment = workerUi.pendingPayment;
  const confirmModalOpen = workerUi.confirmPaymentOpen;
  const paymentSubmitting = paymentsState.mutationStatus === 'saving';
  const isLoading = workersState.status === 'loading';
  const error = workersState.error;
  const [searchTerm, setSearchTerm] = useState('');

  const updatePendingPayment = (changes) => {
    if (pendingPayment) {
      dispatch(workerManagementUiActions.setPendingPayment({ ...pendingPayment, ...changes }));
    }
  };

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
    dispatch(workerRequestsRepository.readAll()),
    dispatch(workerPaymentsRepository.readAll()),
  ]);

  async function handleAcceptRequest(requestId) {
    try {
      await dispatch(workerRequestsRepository.respond({ id: requestId, status: 'accepted' })).unwrap();
      showToast('Worker accepted!');
      await Promise.all([dispatch(usersSlice.fetchItems()), dispatch(workerRequestsRepository.readAll())]);
    } catch (err) {
      showToast(errorMessage(err, 'Failed to accept request'), 'error');
    }
  }

  async function handleRejectRequest(requestId) {
    try {
      await dispatch(workerRequestsRepository.respond({ id: requestId, status: 'rejected' })).unwrap();
      showToast('Worker rejected.');
      await dispatch(workerRequestsRepository.readAll());
    } catch (err) {
      showToast(errorMessage(err, 'Failed to reject request'), 'error');
    }
  }

  function handleViewWorker(workerId) {
    if (onNavigate) {
      onNavigate('view-worker', workerId);
    } else {
      goTo(`/farmer/workers/${workerId}`);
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
      goTo('/farmer/workers/add');
    }
  }

  function handleSelectSection(section) {
    const params = new URLSearchParams(searchParams);
    if (section === 'workers') params.delete('section');
    else params.set('section', section);
    setSearchParams(params);
  }

  async function handleUnassign(worker) {
    const label = worker?.name || `Worker #${worker?.id}`;
    if (!window.confirm(`Unassign ${label}? Their completed tasks, attendance and wages stay in history.`)) return;
    try {
      await dispatch(usersSlice.unassignWorker(worker.id)).unwrap();
      window.alert(`${label} has been unassigned.`);
    } catch (err) {
      window.alert(errorMessage(err, 'Could not unassign this worker.'));
    }
  }

  async function handleConfirmPayment() {
    if (!pendingPayment || paymentSubmitting) return;
    try {
      let paymentId = pendingPayment.paymentId;
      let calculatedAmount = pendingPayment.totalAmount;
      if (!paymentId) {
        const created = await dispatch(workerPaymentsRepository.createOne({
          workerId: pendingPayment.workerId,
          periodStart: pendingPayment.periodStart,
          periodEnd: pendingPayment.periodEnd,
          overrideWageRate: pendingPayment.wageRate,
        })).unwrap();
        paymentId = created.id;
        calculatedAmount = created.calculatedAmount;
        dispatch(workerManagementUiActions.setPendingPayment({
          ...pendingPayment,
          paymentId,
          totalAmount: calculatedAmount,
        }));
      }
      await dispatch(workerPaymentsRepository.updateOne({ id: paymentId, changes: {
        actualAmount: Number(calculatedAmount ?? pendingPayment.totalAmount),
        paymentMethod: pendingPayment.paymentMethod || 'cash',
        transactionRef: pendingPayment.transactionRef || undefined,
        notes: pendingPayment.notes || undefined,
      } })).unwrap();
      showToast('Wage recorded as paid. The worker has been notified.');
      dispatch(workerManagementUiActions.closePaymentConfirmation());
      await dispatch(workerPaymentsRepository.readAll());
      if (workerUi.selectedPaymentWorkerId) {
        await dispatch(workerPaymentsRepository.calculate(workerUi.selectedPaymentWorkerId));
      }
    } catch (err) {
      showToast(errorMessage(err, 'Failed to record wage payment'), 'error');
    }
  }

  async function handleClosePaymentModal() {
    if (paymentSubmitting) return;
    if (pendingPayment?.paymentId) {
      try {
        await dispatch(workerPaymentsRepository.deleteOne(pendingPayment.paymentId)).unwrap();
      } catch (err) {
        showToast(errorMessage(err, 'Could not cancel the pending wage record'), 'error');
        return;
      }
    }
    dispatch(workerManagementUiActions.closePaymentConfirmation());
  }

  function handleBack() {
    if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      goTo('/farmer/dashboard');
    }
  }

  useEffect(() => {
    if (workersState.status === 'idle') dispatch(usersSlice.fetchItems());
    if (requestsState.status === 'idle') dispatch(workerRequestsRepository.readAll());
    if (paymentsState.status === 'idle') dispatch(workerPaymentsRepository.readAll());
  }, [
    dispatch,
    workersState.status,
    requestsState.status,
    paymentsState.status,
  ]);

  useEffect(() => {
    if (activeSection !== 'wages') dispatch(workerManagementUiActions.resetPaymentSelection());
  }, [activeSection, dispatch]);

  useEffect(() => () => dispatch(workerManagementUiReset()), [dispatch]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (confirmModalOpen) handleClosePaymentModal();
        else if (selectedPaymentWorker) dispatch(workerManagementUiActions.selectPaymentWorker(null));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmModalOpen, selectedPaymentWorker, pendingPayment, paymentSubmitting, dispatch]);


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
                  requestId={req.id}
                  onAccept={handleAcceptRequest}
                  onReject={handleRejectRequest}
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
                workerId={worker.id}
                onViewDetails={handleViewWorker}
                onAssignTask={handleAssignTask}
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
          <PaymentSection />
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
                <div className="summary-row">
                  <span>Completed Tasks:</span>
                  <span>{pendingPayment.completedTaskCount || 0}</span>
                </div>
                {(pendingPayment.tipsAmount || 0) > 0 && (
                  <div className="summary-row">
                    <span>Completed Task Rewards:</span>
                    <span>₹{pendingPayment.tipsAmount}</span>
                  </div>
                )}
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
                <select id="paymentMethod" value={pendingPayment.paymentMethod || 'cash'} onChange={(e) => updatePendingPayment({ paymentMethod: e.target.value })}>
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
                  onChange={(e) => updatePendingPayment({ transactionRef: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label htmlFor="paymentNotes">Notes (Optional)</label>
                <textarea
                  id="paymentNotes"
                  rows="2"
                  placeholder="Add any notes..."
                  value={pendingPayment.notes || ''}
                  onChange={(e) => updatePendingPayment({ notes: e.target.value })}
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
