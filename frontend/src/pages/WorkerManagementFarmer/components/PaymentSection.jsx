import { useState, useEffect, useCallback } from 'react';
import { request } from '../../../services/apiClient';
import '../../../components/Modal/Modal.css';

export default function PaymentSection({
  workers,
  selectedWorker,
  onClose,
  onSelectWorker,
  onCreatePayment,
}) {
  const [workerSearch, setWorkerSearch] = useState('');
  const [paymentData, setPaymentData] = useState({ periodStart: '', periodEnd: '' });
  const [calculation, setCalculation] = useState(null);
  const [showCalculation, setShowCalculation] = useState(false);
  const [showAttendance, setShowAttendance] = useState(false);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState(null);
  const [pendingPayments, setPendingPayments] = useState([]);
  const [summary, setSummary] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [confirmForm, setConfirmForm] = useState({
    paymentMethod: 'cash',
    transactionRef: '',
    notes: '',
  });
  const [actionError, setActionError] = useState(null);

  const filteredWorkers = workers.filter(
    (w) =>
      (w.name || '').toLowerCase().includes(workerSearch.toLowerCase()) ||
      (w.phone || '').includes(workerSearch),
  );

  const today = new Date().toISOString().split('T')[0];
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split('T')[0];

  const loadPending = useCallback(async () => {
    try {
      const [pending, stats] = await Promise.all([
        request('/worker-payments/pending'),
        request('/worker-payments/summary'),
      ]);
      setPendingPayments(Array.isArray(pending) ? pending : []);
      setSummary(stats || null);
    } catch (err) {
      setActionError(err.message || 'Failed to load pending payments');
    }
  }, []);

  useEffect(() => {
    setPaymentData((prev) => ({
      periodStart: prev.periodStart || firstDayOfMonth,
      periodEnd: prev.periodEnd || today,
    }));
    loadPending();
  }, [loadPending]);

  const calculatePayment = useCallback(async () => {
    if (!selectedWorker || !paymentData.periodStart || !paymentData.periodEnd) return;
    setIsCalculating(true);
    setError(null);
    try {
      const result = await request('/worker-payments/calculate', {
        method: 'POST',
        body: {
          workerId: selectedWorker.id,
          periodStart: paymentData.periodStart,
          periodEnd: paymentData.periodEnd,
        },
      });
      setCalculation(result);
      setShowCalculation(true);
      setAttendanceRecords(result.attendanceRecords || []);
    } catch (err) {
      setError(err.message || 'Failed to calculate payment');
      setShowCalculation(false);
    } finally {
      setIsCalculating(false);
    }
  }, [selectedWorker, paymentData.periodStart, paymentData.periodEnd]);

  useEffect(() => {
    if (selectedWorker && paymentData.periodStart && paymentData.periodEnd) {
      calculatePayment();
    }
  }, [selectedWorker, paymentData.periodStart, paymentData.periodEnd, calculatePayment]);

  const handleSubmitPayment = async () => {
    if (!selectedWorker || !paymentData.periodStart || !paymentData.periodEnd) return;
    setIsCreating(true);
    setActionError(null);
    try {
      // The create DTO only accepts these fields; method/reference belong to
      // the confirmation step below.
      await onCreatePayment({
        workerId: selectedWorker.id,
        periodStart: paymentData.periodStart,
        periodEnd: paymentData.periodEnd,
      });
      setShowCalculation(false);
      setCalculation(null);
      await loadPending();
    } catch (err) {
      setActionError(err.message || 'Failed to create payment');
    } finally {
      setIsCreating(false);
    }
  };

  const handleConfirm = async () => {
    if (!confirmTarget) return;
    setActionError(null);
    try {
      await request(`/worker-payments/${confirmTarget.id}/confirm`, {
        method: 'POST',
        body: {
          paymentMethod: confirmForm.paymentMethod,
          transactionRef: confirmForm.transactionRef || undefined,
          notes: confirmForm.notes || undefined,
        },
      });
      setConfirmTarget(null);
      setConfirmForm({ paymentMethod: 'cash', transactionRef: '', notes: '' });
      await loadPending();
    } catch (err) {
      setActionError(err.message || 'Failed to confirm payment');
    }
  };

  const handleCancelPayment = async (payment) => {
    setActionError(null);
    try {
      await request(`/worker-payments/${payment.id}`, { method: 'DELETE' });
      await loadPending();
    } catch (err) {
      setActionError(err.message || 'Failed to cancel payment');
    }
  };

  const getInitials = (name) => {
    if (!name) return 'UN';
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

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
            <span className="summary-label">Pending Payments</span>
            <span className="summary-value" id="pendingCount">{pendingPayments.length}</span>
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
            <span className="summary-value" id="workersPaid">{summary?.totalWorkersPaid || 0}</span>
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
            <span className="summary-label">Total Paid</span>
            <span className="summary-value" id="totalPaid">{money(summary?.totalPaid)}</span>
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
            <span className="summary-label">This Month</span>
            <span className="summary-value" id="thisMonthPaid">{money(summary?.thisMonthPaid)}</span>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="error-message" style={{ color: '#cc3636', padding: '12px', background: '#fde3e3', borderRadius: '8px', marginBottom: '16px' }}>
          {actionError}
        </div>
      )}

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
          {filteredWorkers.map((worker) => (
            <button
              key={worker.id}
              className={`worker-selection-item ${selectedWorker?.id === worker.id ? 'selected' : ''}`}
              onClick={() => onSelectWorker(worker)}
            >
              <div className="worker-avatar-small">{getInitials(worker.name)}</div>
              <div className="worker-selection-info">
                <span className="worker-selection-name">{worker.name || 'Unknown'}</span>
                <span className="worker-selection-phone">
                  {worker.phone || 'N/A'}
                  {worker.dailyWageRate ? ` · ₹${worker.dailyWageRate}/day` : ' · ₹500/day (default)'}
                </span>
              </div>
            </button>
          ))}
          {filteredWorkers.length === 0 && <div className="no-workers">No workers found</div>}
        </div>
      </section>

      {selectedWorker && (
        <section className="section payment-section" id="paymentSection">
          <div className="section-header">
            <h2 className="section-title">Calculate Payment</h2>
            <button className="close-section-btn" onClick={onClose}>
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

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="periodStart">Period Start</label>
                <input
                  type="date"
                  id="periodStart"
                  value={paymentData.periodStart}
                  onChange={(e) => setPaymentData((prev) => ({ ...prev, periodStart: e.target.value }))}
                  max={today}
                />
              </div>
              <div className="form-group">
                <label htmlFor="periodEnd">Period End</label>
                <input
                  type="date"
                  id="periodEnd"
                  value={paymentData.periodEnd}
                  onChange={(e) => setPaymentData((prev) => ({ ...prev, periodEnd: e.target.value }))}
                  max={today}
                />
              </div>
            </div>

            {error && (
              <div className="error-message" style={{ color: '#cc3636', padding: '12px', background: '#fde3e3', borderRadius: '8px', marginBottom: '16px' }}>
                {error}
              </div>
            )}
            {isCalculating && <div className="loading" style={{ padding: '16px' }}><p>Calculating payment...</p></div>}

            {showCalculation && calculation && (
              <div className="calculation-results" id="calculationResults">
                <h3 className="calculation-title">Payment Calculation</h3>
                <div className="calculation-details">
                  <div className="calc-row">
                    <span className="calc-label">Wage Rate (per day)</span>
                    <span className="calc-value" id="calcWageRate">{money(calculation.wageRate)}</span>
                  </div>
                  <div className="calc-row">
                    <span className="calc-label">Eligible Days</span>
                    <span className="calc-value" id="calcEligibleDays">{calculation.eligibleDays || 0}</span>
                  </div>
                  <div className="calc-row">
                    <span className="calc-label">Total Hours Worked</span>
                    <span className="calc-value" id="calcHoursWorked">{calculation.totalHoursWorked || 0}</span>
                  </div>
                  <div className="calc-row highlight">
                    <span className="calc-label">Calculated Amount</span>
                    <span className="calc-value" id="calcAmount">{money(calculation.calculatedAmount)}</span>
                  </div>
                </div>

                <button className="toggle-attendance-btn" onClick={() => setShowAttendance((v) => !v)}>
                  {showAttendance ? 'Hide Attendance Details' : 'View Attendance Details'}
                </button>

                {showAttendance && (
                  <div className="attendance-details" id="attendanceDetails">
                    {attendanceRecords.length > 0 ? (
                      <div id="attendanceRecordsList">
                        {attendanceRecords.map((record, index) => (
                          <div key={index} className="attendance-record" style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #e5e7eb' }}>
                            <span>{String(record.date).slice(0, 10)}</span>
                            <span>{record.status}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={{ color: '#64748B', textAlign: 'center', padding: '16px' }}>No eligible attendance records found</p>
                    )}
                  </div>
                )}

                <div className="action-buttons">
                  <button className="action-btn secondary-btn" onClick={onClose}>Cancel</button>
                  <button
                    className="action-btn primary-btn"
                    id="createPaymentBtn"
                    onClick={handleSubmitPayment}
                    disabled={isCreating || !calculation.eligibleDays}
                    title={!calculation.eligibleDays ? 'No eligible attendance days in this period' : undefined}
                  >
                    {isCreating ? 'Creating...' : 'Create Payment Record'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="section pending-payments-section" id="pendingPaymentsSection">
        <div className="section-header">
          <h2 className="section-title">Pending Payments</h2>
          <button className="action-btn secondary-btn" onClick={loadPending}>Refresh</button>
        </div>
        <div className="payments-list" id="pendingPaymentsList">
          {pendingPayments.length === 0 ? (
            <div className="empty-state">
              <p>No pending payments</p>
            </div>
          ) : (
            pendingPayments.map((payment) => (
              <div key={payment.id} className="payment-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 12, borderBottom: '1px solid #e5e7eb' }}>
                <div>
                  <strong>
                    {workers.find((w) => w.id === payment.workerId)?.name || `Worker #${payment.workerId}`}
                  </strong>
                  <div style={{ fontSize: 13, color: '#64748B' }}>
                    {String(payment.periodStart).slice(0, 10)} → {String(payment.periodEnd).slice(0, 10)}
                    {' · '}{payment.eligibleDays} days · {money(payment.calculatedAmount)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="action-btn primary-btn"
                    data-testid={`confirm-worker-payment-${payment.id}`}
                    onClick={() => {
                      setConfirmTarget(payment);
                      setConfirmForm({ paymentMethod: 'cash', transactionRef: '', notes: '' });
                    }}
                  >
                    Confirm
                  </button>
                  <button
                    className="action-btn secondary-btn"
                    data-testid={`cancel-worker-payment-${payment.id}`}
                    onClick={() => handleCancelPayment(payment)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {confirmTarget && (
        <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="modal" style={{ background: '#fff', borderRadius: 12, padding: 20, width: 'min(420px, 92vw)' }}>
            <div className="modal-header">
              <h3>Confirm Payment</h3>
              <button className="modal-close" onClick={() => setConfirmTarget(null)}>&times;</button>
            </div>
            <div className="modal-body">
              <p style={{ marginTop: 0 }}>
                Pay {money(confirmTarget.calculatedAmount)} to worker #{confirmTarget.workerId} for{' '}
                {confirmTarget.eligibleDays} day(s)?
              </p>
              <div className="form-group">
                <label htmlFor="confirmMethod">Payment Method</label>
                <select
                  id="confirmMethod"
                  value={confirmForm.paymentMethod}
                  onChange={(e) => setConfirmForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI Transfer</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="confirmRef">Transaction Reference (Optional)</label>
                <input
                  id="confirmRef"
                  value={confirmForm.transactionRef}
                  onChange={(e) => setConfirmForm((f) => ({ ...f, transactionRef: e.target.value }))}
                  placeholder="Reference number"
                />
              </div>
              <div className="form-group">
                <label htmlFor="confirmNotes">Notes (Optional)</label>
                <textarea
                  id="confirmNotes"
                  rows={2}
                  value={confirmForm.notes}
                  onChange={(e) => setConfirmForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>
            </div>
            <div className="modal-actions">
              <button className="modal-btn modal-btn-cancel" onClick={() => setConfirmTarget(null)}>Cancel</button>
              <button className="modal-btn modal-btn-confirm" data-testid="confirm-worker-payment-submit" onClick={handleConfirm}>
                Confirm &amp; Mark Paid
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
