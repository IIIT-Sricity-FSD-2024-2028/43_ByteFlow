import { useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import { useAuth } from '../../features/auth/useAuth';
import { useMyWorkerPayments } from '../../features/payments/hooks';
import useSocketEvent from '../../hooks/useSocketEvent';
import { workerPaymentsRepository, workerWagesRepository } from '../../features/farmerWorkers/repositories';

function amountOf(record) {
  return Number(
    record?.actualAmount ?? record?.calculatedAmount ?? record?.netAmount ?? record?.amount ?? record?.totalAmount ?? record?.netWage ?? record?.netPay ?? 0,
  );
}

export default function Wages() {
  const { user } = useAuth();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { payments, loading: paymentsLoading, error: paymentsError, reload: reloadPayments } = useMyWorkerPayments();
  const { items: wages, status: wagesStatus, error: wagesError } = useSelector((state) => state.workerWages);
  const { downloadError, downloadingId } = useSelector((state) => state.farmerWorkerPayments);
  const reloadWages = useCallback(
    () => (user?.id ? dispatch(workerWagesRepository.readAll(user.id)) : null),
    [dispatch, user?.id],
  );

  useEffect(() => {
    if (user?.id) reloadWages();
  }, [user?.id, reloadWages]);

  useSocketEvent(['attendance:change', 'tasks:change', 'wages:change'], reloadWages);

  const entries = useMemo(() => {
    const list = [...(payments || []), ...(wages || [])];
    return list.map((entry, index) => ({
      id: entry.id ?? index,
      label: entry.periodStart && entry.periodEnd
        ? `Payment #${entry.id ?? index + 1}`
        : entry.month ? `${entry.month} ${entry.year ?? ''}` : entry.periodLabel || `Payment #${entry.id ?? index + 1}`,
      amount: amountOf(entry),
      status: entry.status || entry.paymentStatus || 'pending',
      createdAt: entry.paymentDate || entry.createdAt,
      isPayment: Boolean(entry.periodStart),
      hours: entry.totalHoursWorked ?? entry.hoursWorked ?? null,
      completedTasks: entry.attendanceDetails?.completedTaskCount
        ?? entry.completedTaskCount
        ?? entry.attendanceDetails?.tips?.length
        ?? 0,
      taskRewards: entry.attendanceDetails?.tipsAmount ?? entry.tipsAmount ?? 0,
      raw: entry,
    })).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }, [payments, wages]);

  useEffect(() => {
    const timer = setInterval(() => {
      reloadPayments();
      reloadWages();
    }, 15000);
    return () => {
      clearInterval(timer);
    };
  }, [reloadPayments, reloadWages]);

  const totals = useMemo(() => {
    const paid = entries.filter((entry) => ['paid', 'confirmed', 'completed'].includes(String(entry.status).toLowerCase()));
    const pending = entries.filter((entry) => !['paid', 'confirmed', 'completed'].includes(String(entry.status).toLowerCase()));
    return {
      earned: paid.reduce((sum, entry) => sum + entry.amount, 0),
      pending: pending.reduce((sum, entry) => sum + entry.amount, 0),
      count: entries.length,
    };
  }, [entries]);

  const loading = paymentsLoading || wagesStatus === 'loading';
  const error = paymentsError || wagesError || downloadError;

  async function handleDownloadSlip(entry) {
    try {
      await dispatch(workerPaymentsRepository.downloadSlip(entry.raw.id)).unwrap();
    } catch (downloadError) {
      showToast(typeof downloadError === 'string'
        ? downloadError
        : downloadError?.message || 'Could not download the wage slip', 'error');
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <BackButton onClick={() => navigate('/worker/dashboard')} />
        <h1>My Wages</h1>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="card">
        <div className="stats-section">
          <div className="stat-card">
            <div className="stat-icon stat-icon-green">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="1" x2="12" y2="23" />
                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
            </div>
            <div className="stat-content">
              <span className="stat-value">₹{totals.earned.toLocaleString('en-IN')}</span>
              <span className="stat-label">Paid to date</span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon stat-icon-orange">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div className="stat-content">
              <span className="stat-value">₹{totals.pending.toLocaleString('en-IN')}</span>
              <span className="stat-label">Pending</span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon stat-icon-blue">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
            <div className="stat-content">
              <span className="stat-value">{totals.count}</span>
              <span className="stat-label">Records</span>
            </div>
          </div>
        </div>

        <div className="card-block">
          <div className="section-header">
            <h2>Payment history</h2>
          </div>

          {loading && <div className="loading-state">Loading wages…</div>}
          {!loading && entries.length === 0 && (
            <div className="empty-state">
              No wage records yet. Payments appear here once your farmer records them.
            </div>
          )}

          {!loading && entries.length > 0 && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Payment</th>
                    <th>Hours</th>
                    <th>Completed Tasks</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Recorded</th>
                    <th>Slip</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={`${entry.id}-${entry.label}`}>
                      <td>{entry.label}</td>
                      <td>{entry.hours == null ? '—' : entry.hours}</td>
                      <td>
                        {entry.completedTasks || '—'}
                        {Number(entry.taskRewards) > 0 ? ` · ₹${Number(entry.taskRewards).toLocaleString('en-IN')} rewards` : ''}
                      </td>
                      <td>₹{entry.amount.toLocaleString('en-IN')}</td>
                      <td>
                        <span
                          className={`badge ${
                            ['paid', 'confirmed', 'completed'].includes(String(entry.status).toLowerCase())
                              ? 'badge-success'
                              : 'badge-warning'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </td>
                      <td>{entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : '—'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn-secondary btn-small"
                          data-testid="wage-slip-download"
                          disabled={!entry.isPayment || downloadingId === entry.id}
                          title={entry.isPayment ? 'Download wage slip (PDF)' : 'Slip available for recorded worker payments only'}
                          onClick={() => handleDownloadSlip(entry)}
                        >
                          {downloadingId === entry.id ? 'Preparing…' : 'Download PDF'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
