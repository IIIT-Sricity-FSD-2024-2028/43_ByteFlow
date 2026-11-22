/**
 * WorkerWages — React port of frontend_V0/worker-dashboard/my-wages/.
 * Loads wage records from the API, shows a summary card, filterable payment
 * history with status badges, and a payment-details modal.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getWages } from '../../services/endpoints';
import { on, registerSocket } from '../../services/socket';
import { dialog } from '../../components/feedback/Dialog';
import { showToast } from '../../components/feedback/Toast';
import './WorkerWages.css';
import { getSession } from '../../services/storage';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'paid', label: 'Paid' },
  { key: 'pending', label: 'Pending' },
];

function formatCurrency(amount) {
  return '₹' + (amount || 0).toLocaleString('en-IN');
}

function amountOf(item) {
  return Number(item.totalAmount ?? item.amount ?? 0);
}

function statusOf(item) {
  return (item.paymentStatus ?? item.status ?? 'pending').toLowerCase();
}

function getWorkerId() {
  return Number(getSession().userId);
}

export default function WorkerWages({ onNavigate }) {
  const [wages, setWages] = useState([]);
  const [filter, setFilter] = useState('all');
  const [detail, setDetail] = useState(null); // { date, days, rate, amount, status }
  const [loading, setLoading] = useState(true);

  const loadWages = useCallback(async () => {
    const workerId = getWorkerId();
    try {
      const data = workerId ? await getWages(workerId) : [];
      setWages(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to load wages:', error);
      setWages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWages();
    const offWages = on('wages:change', loadWages);
    registerSocket(getSession().role || 'Worker', getWorkerId());
    const pollId = setInterval(loadWages, 30000);
    return () => {
      offWages();
      clearInterval(pollId);
    };
  }, [loadWages]);

  const summary = useMemo(() => {
    const total = wages.reduce((sum, item) => sum + amountOf(item), 0);
    const now = new Date();
    const thisMonth = wages
      .filter((item) => {
        const date = new Date(item.createdAt || item.date);
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      })
      .reduce((sum, item) => sum + amountOf(item), 0);
    const pending = wages
      .filter((item) => statusOf(item) === 'pending')
      .reduce((sum, item) => sum + amountOf(item), 0);
    return { total, thisMonth, pending };
  }, [wages]);

  const filteredWages = useMemo(
    () => (filter === 'all' ? wages : wages.filter((item) => statusOf(item) === filter)),
    [wages, filter],
  );

  const openDetails = (item) => {
    const date = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
      : item.date || item.month || 'N/A';
    const days =
      item.daysWorked ?? item.workingDays ?? item.hoursWorked ?? 0;
    const unit = item.daysWorked !== undefined || item.workingDays !== undefined ? 'days' : 'hours';
    setDetail({
      date,
      days: `${days} ${unit}`,
      rate: item.dailyRate || 0,
      amount: amountOf(item),
      status: statusOf(item),
    });
  };

  const handleDownload = () => {
    dialog.info('Downloading wage report...', { title: 'Info' });
  };

  return (
    <div className="page worker-wages-port">
      <div className="page-header">
        <div className="header-left">
          <button className="btn-back" onClick={() => onNavigate && onNavigate('dashboard')} aria-label="Go back">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <h1>My Wages</h1>
        </div>
        <div className="header-right">
          <button className="btn-download" onClick={handleDownload}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
            </svg>
            Download Report
          </button>
        </div>
      </div>

      <div className="summary-card">
        <div className="summary-content">
          <div className="summary-item">
            <span className="summary-label">Total Earnings</span>
            <span className="summary-value">{formatCurrency(summary.total)}</span>
          </div>
          <div className="summary-divider" />
          <div className="summary-item">
            <span className="summary-label">This Month</span>
            <span className="summary-value">{formatCurrency(summary.thisMonth)}</span>
          </div>
          <div className="summary-divider" />
          <div className="summary-item">
            <span className="summary-label">Pending</span>
            <span className="summary-value pending">{formatCurrency(summary.pending)}</span>
          </div>
        </div>
      </div>

      <div className="history-section">
        <div className="section-header">
          <h2>Payment History</h2>
          <div className="filter-tabs">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                className={`filter-tab${filter === f.key ? ' active' : ''}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="wage-list">
          {loading ? (
            <div className="empty-state">
              <p>Loading payment records...</p>
            </div>
          ) : filteredWages.length === 0 ? (
            <div className="empty-state">
              <p>No payment records found</p>
            </div>
          ) : (
            filteredWages.map((item) => {
              const status = statusOf(item);
              const date = item.createdAt
                ? new Date(item.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : item.date || item.month || 'N/A';
              const days = item.daysWorked ?? item.workingDays ?? item.hoursWorked ?? 0;
              const unit = item.daysWorked !== undefined || item.workingDays !== undefined ? 'days' : 'hours';
              const rate = item.dailyRate || 0;
              return (
                <div className="wage-card" key={item.id}>
                  <div className="wage-card-top">
                    <span className="wage-date">{date}</span>
                    <span className={`status-badge ${status}`}>{status}</span>
                  </div>
                  <div className="wage-details">
                    <div className="wage-info">
                      <span className="wage-days">
                        {days} {unit}
                      </span>
                      <span className="wage-breakdown">
                        ₹{rate} × {days} {unit}
                      </span>
                    </div>
                    <div className="wage-amount">
                      <span className="amount">{formatCurrency(amountOf(item))}</span>
                    </div>
                  </div>
                  <div className="wage-action">
                    <button className="btn-view-details" onClick={() => openDetails(item)}>
                      View Details
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M5 12h14M12 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Payment Details Modal */}
      {detail && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && setDetail(null)}>
          <div className="modal">
            <div className="modal-header">
              <h3 className="modal-title">Payment Details</h3>
              <button className="modal-close" onClick={() => setDetail(null)}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-row">
                <span className="detail-label">Date</span>
                <span className="detail-value">{detail.date}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Days Worked</span>
                <span className="detail-value">{detail.days}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Daily Rate</span>
                <span className="detail-value">{formatCurrency(detail.rate)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Total Amount</span>
                <span className="detail-value amount">{formatCurrency(detail.amount)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Status</span>
                <span className="detail-value">
                  <span className={`status-badge ${detail.status}`}>
                    {detail.status.charAt(0).toUpperCase() + detail.status.slice(1)}
                  </span>
                </span>
              </div>
            </div>
            <div className="modal-footer">
              <button className="modal-btn" onClick={() => setDetail(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}