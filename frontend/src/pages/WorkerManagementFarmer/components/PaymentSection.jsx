import { useState, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import useSocketEvent from '../../../hooks/useSocketEvent';
import {
  workerManagementUiActions,
  workerPaymentsRepository,
} from '../../../features/farmerWorkers/repositories';
import '../../../components/Modal/Modal.css';

export default function PaymentSection() {
  const dispatch = useDispatch();
  const paymentState = useSelector((state) => state.farmerWorkerPayments);
  const workers = useSelector((state) => state.farmerUsers.items);
  const payments = paymentState.items;
  const selectedWorkerId = useSelector((state) => state.farmerWorkersUi.selectedPaymentWorkerId);
  const selectedWorker = workers.find((worker) => Number(worker.id) === Number(selectedWorkerId)) || null;
  const [workerSearch, setWorkerSearch] = useState('');
  const [showCalculation, setShowCalculation] = useState(false);
  const [showAttendance, setShowAttendance] = useState(false);
  const calculation = paymentState.calculation
    ? {
      ...paymentState.calculation,
      amount: paymentState.calculation.amount ?? paymentState.calculation.calculatedAmount ?? 0,
    }
    : null;
  const attendanceRecords = calculation?.attendanceRecords || [];
  const completedTaskCount = calculation?.completedTaskCount
    ?? calculation?.attendanceDetails?.completedTaskCount
    ?? calculation?.tips?.length
    ?? 0;
  const isCalculating = paymentState.calculationStatus === 'loading';
  const error = paymentState.calculationError;
  const paidPayments = payments.filter((payment) => payment.status === 'paid');
  const totalPaid = paidPayments.reduce((sum, payment) => sum + Number(payment.actualAmount ?? payment.calculatedAmount ?? 0), 0);
  const thisMonth = new Date().toISOString().slice(0, 7);
  const paidThisMonth = paidPayments.filter((payment) => String(payment.paymentDate || '').startsWith(thisMonth))
    .reduce((sum, payment) => sum + Number(payment.actualAmount ?? payment.calculatedAmount ?? 0), 0);
  const workerCountPaid = new Set(paidPayments.map((payment) => payment.workerId)).size;

  const filteredWorkers = workers.filter(w =>
    (w.name || '').toLowerCase().includes(workerSearch.toLowerCase()) ||
    (w.phone || '').includes(workerSearch)
  );

  const calculatePayment = useCallback(async () => {
    if (!selectedWorker) return;

    setShowCalculation(false);
    try {
      const result = await dispatch(workerPaymentsRepository.calculate(selectedWorker.id)).unwrap();
      setShowCalculation(true);
      return result;
    } catch {
      setShowCalculation(false);
    }
  }, [dispatch, selectedWorker?.id]);

  useEffect(() => {
    if (selectedWorker) {
      dispatch(workerPaymentsRepository.actions.clearCalculation());
      calculatePayment();
    } else {
      dispatch(workerPaymentsRepository.actions.clearCalculation());
    }
  }, [selectedWorker?.id, calculatePayment, dispatch]);

  const refreshCalculation = useCallback(() => {
    if (selectedWorker) calculatePayment();
  }, [selectedWorker, calculatePayment]);
  useSocketEvent('attendance:change', refreshCalculation);

  const toggleAttendanceDetails = () => {
    setShowAttendance(!showAttendance);
  };

  const handleSubmitPayment = () => {
    if (!calculation || !selectedWorker || !completedTaskCount) return;

    dispatch(workerManagementUiActions.setPendingPayment({
      workerId: selectedWorker.id,
      workerName: selectedWorker.name,
      eligibleDays: calculation.eligibleDays,
      hoursWorked: calculation.totalHoursWorked ?? calculation.hoursWorked ?? 0,
      completedTaskCount,
      tipsAmount: calculation.tipsAmount ?? 0,
      estimatedTaskHours: calculation.estimatedTaskHours ?? calculation.attendanceDetails?.estimatedTaskHours ?? 0,
      taskHoursAmount: calculation.taskHoursAmount ?? calculation.attendanceDetails?.taskHoursAmount ?? 0,
      otherHoursWorked: calculation.otherHoursWorked ?? calculation.attendanceDetails?.otherHoursWorked ?? 0,
      otherHoursAmount: calculation.otherHoursAmount ?? calculation.attendanceDetails?.otherHoursAmount ?? 0,
      wageRate: calculation.wageRate,
      totalAmount: calculation.amount,
      periodStart: calculation.periodStart,
      periodEnd: calculation.periodEnd,
      paymentMethod: 'cash',
    }));
  };

  const getInitials = (name) => {
    if (!name) return 'UN';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <main className="main-content" id="workerPaymentsSection">
      <div className="summary-cards">
        <div className="summary-card">
          <div className="summary-icon pending">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 6v6l4 2" />
            </svg>
          </div>
          <div className="summary-content">
            <span className="summary-label">Paid Transactions</span>
            <span className="summary-value" id="pendingCount">{paidPayments.length}</span>
          </div>
        </div>
        <div className="summary-card">
          <div className="summary-icon paid">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div className="summary-content">
            <span className="summary-label">Workers Paid</span>
            <span className="summary-value" id="workersPaid">{workerCountPaid}</span>
          </div>
        </div>
        <div className="summary-card">
          <div className="summary-icon total">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </div>
          <div className="summary-content">
            <span className="summary-label">Total Paid (₹)</span>
            <span className="summary-value" id="totalPaid">₹{totalPaid.toLocaleString('en-IN')}</span>
          </div>
        </div>
        <div className="summary-card highlight">
          <div className="summary-icon month">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div className="summary-content">
            <span className="summary-label">This Month (₹)</span>
            <span className="summary-value" id="thisMonthPaid">₹{paidThisMonth.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

      <section className="section worker-selection-section" id="workerSelectionSection">
        <div className="section-header">
          <h2 className="section-title">Select Worker</h2>
          <div className="search-box">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              id="workerSearch"
              placeholder="Search workers..."
              value={workerSearch}
              onChange={(e) => setWorkerSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="workers-list" id="workersList">
          {filteredWorkers.map(worker => (
            <button
              key={worker.id}
              className={`worker-selection-item ${selectedWorker?.id === worker.id ? 'selected' : ''}`}
              onClick={() => dispatch(workerManagementUiActions.selectPaymentWorker(worker.id))}
            >
              <div className="worker-avatar-small">
                {getInitials(worker.name)}
              </div>
              <div className="worker-selection-info">
                <span className="worker-selection-name">{worker.name || 'Unknown'}</span>
                <span className="worker-selection-phone">{worker.phone || 'N/A'}</span>
              </div>
            </button>
          ))}
          {filteredWorkers.length === 0 && (
            <div className="no-workers">No workers found</div>
          )}
        </div>
      </section>

      {selectedWorker && (
        <section className="section payment-section" id="paymentSection">
          <div className="section-header">
            <h2 className="section-title">Calculate Payment</h2>
            <button className="close-section-btn" onClick={() => dispatch(workerManagementUiActions.selectPaymentWorker(null))}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
          <div className="payment-form">
            <div className="selected-worker-card" id="selectedWorkerCard">
              <div className="worker-avatar-small" style={{ width: 48, height: 48, fontSize: 18 }}>
                {getInitials(selectedWorker.name)}
              </div>
              <div className="worker-info">
                <span className="worker-name" id="selectedWorkerName">{selectedWorker.name || 'Unknown'}</span>
                <span className="worker-phone" id="selectedWorkerPhone">{selectedWorker.phone || 'N/A'}</span>
              </div>
            </div>

            <p className="payment-period-note">
              Payment gives 90% weight to estimated hours on completed tasks and 10% to other approved hours. No completed task means no payment.
            </p>

            {error && (
              <div className="error-message" style={{ color: '#cc3636', padding: '12px', background: '#fde3e3', borderRadius: '8px', marginBottom: '16px' }}>
                {error}
              </div>
            )}

            {isCalculating && (
              <div className="loading" style={{ padding: '16px' }}>
                <p>Calculating payment...</p>
              </div>
            )}

            {showCalculation && calculation && (
              <div className="calculation-results" id="calculationResults">
                <h3 className="calculation-title">Payment Calculation</h3>
                <div className="calculation-details">
                  {calculation.periodStart && calculation.periodEnd && (
                    <div className="calc-row">
                      <span className="calc-label">Attendance period</span>
                      <span className="calc-value">{calculation.periodStart} – {calculation.periodEnd}</span>
                    </div>
                  )}
                  <div className="calc-row">
                    <span className="calc-label">Daily Wage</span>
                    <span className="calc-value" id="calcWageRate">₹{calculation.wageRate || 0}</span>
                  </div>
                  <div className="calc-row">
                    <span className="calc-label">Hourly Wage</span>
                    <span className="calc-value">₹{Number(calculation.attendanceDetails?.hourlyWageRate || calculation.wageRate / 8 || 0).toFixed(2)}/hour</span>
                  </div>
                  <div className="calc-row">
                    <span className="calc-label">Eligible Days</span>
                    <span className="calc-value" id="calcEligibleDays">{calculation.eligibleDays || 0}</span>
                  </div>
                  <div className="calc-row">
                    <span className="calc-label">Total Hours Worked</span>
                    <span className="calc-value" id="calcHoursWorked">{calculation.totalHoursWorked ?? calculation.hoursWorked ?? 0}</span>
                  </div>
                  <div className="calc-row">
                    <span className="calc-label">Completed Tasks</span>
                    <span className="calc-value">{completedTaskCount}</span>
                  </div>
                  <div className="calc-row">
                    <span className="calc-label">Completed-task estimate (90%)</span>
                    <span className="calc-value">
                      {Number(calculation.estimatedTaskHours ?? calculation.attendanceDetails?.estimatedTaskHours ?? 0).toFixed(2)} hours · ₹{Number(calculation.taskHoursAmount ?? calculation.attendanceDetails?.taskHoursAmount ?? 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="calc-row">
                    <span className="calc-label">Other approved hours (10%)</span>
                    <span className="calc-value">
                      {Number(calculation.otherHoursWorked ?? calculation.attendanceDetails?.otherHoursWorked ?? 0).toFixed(2)} hours · ₹{Number(calculation.otherHoursAmount ?? calculation.attendanceDetails?.otherHoursAmount ?? 0).toFixed(2)}
                    </span>
                  </div>
                  {(calculation.tipsAmount || 0) > 0 && (
                    <div className="calc-row">
                      <span className="calc-label">Completed Task Reward</span>
                      <span className="calc-value">₹{Number(calculation.tipsAmount).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="calc-row highlight">
                    <span className="calc-label">Calculated Amount</span>
                    <span className="calc-value" id="calcAmount">₹{calculation.amount || 0}</span>
                  </div>
                </div>
                {!completedTaskCount && (
                  <p className="payment-period-note">
                    No completed unpaid tasks were found for this worker, so no payment can be created.
                  </p>
                )}

                {(calculation.tips?.length || 0) > 0 && (
                  <div className="attendance-details" style={{ marginTop: '12px' }}>
                    <h4 style={{ margin: '0 0 8px' }}>Completed task rewards</h4>
                    {calculation.tips.map((tip) => (
                      <div key={tip.id} style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '8px 0',
                        borderBottom: '1px solid #e5e7eb'
                      }}>
                        <span>{tip.title}</span>
                        <strong>₹{Number(tip.amount).toFixed(2)}</strong>
                      </div>
                    ))}
                  </div>
                )}

                <button className="toggle-attendance-btn" onClick={toggleAttendanceDetails}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  {showAttendance ? 'Hide Attendance Details' : 'View Attendance Details'}
                </button>

                {showAttendance && (
                  <div className="attendance-details" id="attendanceDetails">
                    {attendanceRecords.length > 0 ? (
                      <div id="attendanceRecordsList">
                        {attendanceRecords.map((record, index) => (
                          <div key={index} className="attendance-record" style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            padding: '8px 0',
                            borderBottom: '1px solid #e5e7eb'
                          }}>
                            <span>{new Date(record.date).toLocaleDateString()}</span>
                            <span>
                              {record.status === 'present' ? '✓ Present' : record.status === 'absent' ? '✗ Absent' : record.status === 'half-day' ? '½ Half Day' : record.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={{ color: '#64748B', textAlign: 'center', padding: '16px' }}>No attendance records found</p>
                    )}
                  </div>
                )}

                <div className="action-buttons">
                  <button className="action-btn secondary-btn" onClick={() => dispatch(workerManagementUiActions.selectPaymentWorker(null))}>Cancel</button>
                  <button
                    className="action-btn primary-btn"
                    id="createPaymentBtn"
                    onClick={handleSubmitPayment}
                    disabled={
                      isCalculating ||
                      !completedTaskCount
                    }
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    Create Payment Record
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="section pending-payments-section" id="paymentHistorySection">
        <div className="section-header">
          <h2 className="section-title">Payment History</h2>
        </div>
        <div className="payments-list" id="paymentHistoryList">
          {paidPayments.length === 0 ? (
            <div className="empty-state">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              <p>No completed payments yet</p>
            </div>
          ) : [...paidPayments].sort((a, b) => new Date(b.paymentDate || b.createdAt) - new Date(a.paymentDate || a.createdAt)).map((payment) => {
            const worker = workers.find((item) => Number(item.id) === Number(payment.workerId));
            return (
              <article className="worker-payment-history-item" key={payment.id}>
                <div><strong>{worker?.name || payment.workerName || `Worker #${payment.workerId}`}</strong><span>Payment #{payment.id}</span></div>
                <div><strong>₹{Number(payment.actualAmount ?? payment.calculatedAmount ?? 0).toLocaleString('en-IN')}</strong><span>{payment.eligibleDays || 0} days · {payment.totalHoursWorked || 0} hours</span></div>
                <div><strong>{payment.paymentMethod || 'Paid'}</strong><span>{payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString() : 'Date unavailable'}</span></div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
