import { useState, useEffect, useCallback } from 'react';
import BackButton from '../../../components/BackButton/BackButton';
import '../../../components/Modal/Modal.css';

const API_BASE = window.BYTEFLOW_API_BASE || window.__API_BASE__ || '/api';

async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('accessToken');
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-role': localStorage.getItem('userRole') || 'Farmer',
      'x-user-id': localStorage.getItem('userId') || '',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data ?? payload;
}

export default function PaymentSection({ 
  workers, 
  selectedWorker, 
  onClose, 
  onSelectWorker, 
  onCreatePayment 
}) {
  const [workerSearch, setWorkerSearch] = useState('');
  const [paymentData, setPaymentData] = useState({
    periodStart: '',
    periodEnd: '',
  });
  const [calculation, setCalculation] = useState(null);
  const [showCalculation, setShowCalculation] = useState(false);
  const [showAttendance, setShowAttendance] = useState(false);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [isCalculating, setIsCalculating] = useState(false);
  const [error, setError] = useState(null);

  const filteredWorkers = workers.filter(w => 
    (w.name || '').toLowerCase().includes(workerSearch.toLowerCase()) ||
    (w.phone || '').includes(workerSearch)
  );

  const today = new Date().toISOString().split('T')[0];
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];

  useEffect(() => {
    if (!paymentData.periodStart) {
      setPaymentData(prev => ({ ...prev, periodStart: firstDayOfMonth }));
    }
    if (!paymentData.periodEnd) {
      setPaymentData(prev => ({ ...prev, periodEnd: today }));
    }
  }, []);

  useEffect(() => {
    if (selectedWorker && paymentData.periodStart && paymentData.periodEnd) {
      calculatePayment();
    }
  }, [selectedWorker, paymentData.periodStart, paymentData.periodEnd]);

  const calculatePayment = useCallback(async () => {
    if (!selectedWorker || !paymentData.periodStart || !paymentData.periodEnd) return;
    
    setIsCalculating(true);
    setError(null);
    
    try {
      const result = await apiRequest('/worker-payments/calculate', {
        method: 'POST',
        body: JSON.stringify({
          workerId: selectedWorker.id,
          periodStart: paymentData.periodStart,
          periodEnd: paymentData.periodEnd,
        }),
      });
      
      setCalculation(result);
      setShowCalculation(true);
      
      if (result.attendanceRecords) {
        setAttendanceRecords(result.attendanceRecords);
      }
    } catch (err) {
      console.error('Failed to calculate payment:', err);
      setError('Failed to calculate payment');
      setShowCalculation(false);
    } finally {
      setIsCalculating(false);
    }
  }, [selectedWorker, paymentData.periodStart, paymentData.periodEnd]);

  const toggleAttendanceDetails = () => {
    setShowAttendance(!showAttendance);
  };

  const handleSubmitPayment = () => {
    if (!calculation || !selectedWorker) return;
    
    onCreatePayment({
      workerId: selectedWorker.id,
      workerName: selectedWorker.name,
      periodStart: paymentData.periodStart,
      periodEnd: paymentData.periodEnd,
      wageRate: calculation.wageRate,
      eligibleDays: calculation.eligibleDays,
      hoursWorked: calculation.hoursWorked,
      totalAmount: calculation.amount,
      paymentMethod: 'cash',
    });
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
            <span className="summary-label">Pending Payments</span>
            <span className="summary-value" id="pendingCount">0</span>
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
            <span className="summary-value" id="workersPaid">0</span>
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
            <span className="summary-value" id="totalPaid">₹0</span>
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
            <span className="summary-value" id="thisMonthPaid">₹0</span>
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
              onClick={() => onSelectWorker(worker)}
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
                  onChange={(e) => setPaymentData(prev => ({ ...prev, periodStart: e.target.value }))}
                  max={today}
                />
              </div>
              <div className="form-group">
                <label htmlFor="periodEnd">Period End</label>
                <input
                  type="date"
                  id="periodEnd"
                  value={paymentData.periodEnd}
                  onChange={(e) => setPaymentData(prev => ({ ...prev, periodEnd: e.target.value }))}
                  max={today}
                />
              </div>
            </div>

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
                  <div className="calc-row">
                    <span className="calc-label">Wage Rate (per day)</span>
                    <span className="calc-value" id="calcWageRate">₹{calculation.wageRate || 0}</span>
                  </div>
                  <div className="calc-row">
                    <span className="calc-label">Eligible Days</span>
                    <span className="calc-value" id="calcEligibleDays">{calculation.eligibleDays || 0}</span>
                  </div>
                  <div className="calc-row">
                    <span className="calc-label">Total Hours Worked</span>
                    <span className="calc-value" id="calcHoursWorked">{calculation.hoursWorked || 0}</span>
                  </div>
                  <div className="calc-row highlight">
                    <span className="calc-label">Calculated Amount</span>
                    <span className="calc-value" id="calcAmount">₹{calculation.amount || 0}</span>
                  </div>
                </div>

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
                  <button className="action-btn secondary-btn" onClick={onClose}>Cancel</button>
                  <button 
                    className="action-btn primary-btn" 
                    id="createPaymentBtn" 
                    onClick={handleSubmitPayment}
                    disabled={isCalculating}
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

      <section className="section pending-payments-section" id="pendingPaymentsSection">
        <div className="section-header">
          <h2 className="section-title">Pending Payments</h2>
        </div>
        <div className="payments-list" id="pendingPaymentsList">
          <div className="empty-state">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <p>No pending payments</p>
          </div>
        </div>
      </section>
    </main>
  );
}