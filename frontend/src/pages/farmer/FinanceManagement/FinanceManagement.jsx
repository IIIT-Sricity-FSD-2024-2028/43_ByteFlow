import React, { useState, useEffect, useMemo } from 'react';
import api from '../../../services/apiClient';
import { downloadFinanceExport } from '../../../services/endpoints';
import { monthRange, saveBlob } from '../../../utils/download';
import { historyMonthLimits } from '../../../utils/dateLimits';
import './FinanceManagement.css';

const expenseMeta = {
  seeds: { label: 'Seeds & Plants', icon: '🌱', color: '#266210' },
  fertilizer: { label: 'Fertilizer & Nutrition', icon: '🧪', color: '#CC3636' },
  labour: { label: 'Labor & Wages', icon: '👷', color: '#CC3636' },
  equipment: { label: 'Equipment & Fuel', icon: '🚜', color: '#266210' },
  water: { label: 'Water & Electricity', icon: '💧', color: '#2563EB' },
  others: { label: 'Packaging & Mandi Fee', icon: '📦', color: '#6B7280' },
};

export default function FinanceManagement({ onBack, onNavigate }) {
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [activeTab, setActiveTab] = useState('transactions');
  const [filterType, setFilterType] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');

  async function handleExport(format) {
    try {
      setExporting(format);
      const { fromDate, toDate } = monthRange(filterMonth);
      const blob = await downloadFinanceExport(format, { fromDate, toDate });
      saveBlob(blob, `ByteFlow-finance-${filterMonth || 'all'}.${format}`);
    } catch (exportError) {
      window.showToast?.(exportError?.message || 'Export failed', 'error');
    } finally {
      setExporting('');
    }
  }

  useEffect(() => {
    const fetchFinance = async () => {
      setLoading(true);
      try {
        const [sumData, txData] = await Promise.all([
          api.getFinanceSummary(),
          api.getFinancialTransactions(),
        ]);
        setSummary(sumData);
        setTransactions(txData || []);
      } catch (err) {
        console.error('Failed to load finance data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchFinance();
  }, []);

  const totalIncome = summary?.revenue || 0;
  const expenseCategories = summary?.expenses || {};
  const directExpenses = Object.values(expenseCategories).reduce((a, b) => a + b, 0);
  const workerPaid = summary?.workerPayments?.totalPaid || 0;
  const supervisorPaid = summary?.supervisorPayments?.totalPaid || 0;
  const totalExpenses = directExpenses + workerPaid + supervisorPaid;
  const netProfit = totalIncome - totalExpenses;

  const filteredTransactions = useMemo(() => {
    let list = [...transactions];
    if (filterType) {
      list = list.filter((t) => (t.category || '').toLowerCase() === filterType.toLowerCase());
    }
    if (filterMonth) {
      list = list.filter((t) => (t.date || '').startsWith(filterMonth));
    }
    return list;
  }, [transactions, filterType, filterMonth]);

  const maxChartVal = Math.max(totalIncome, totalExpenses, 1);
  const incomeBarHeight = Math.round((totalIncome / maxChartVal) * 200);
  const expenseBarHeight = Math.round((totalExpenses / maxChartVal) * 200);

  return (
    <div className="farmer-finance-page">
      <div className="container">
        {/* Header */}
        <div className="header">
          <button
            className="back-btn"
            onClick={() => (onBack ? onBack() : onNavigate ? onNavigate('dashboard') : window.history.back())}
            title="Back to Dashboard"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="header-content">
            <h1>Financial Management</h1>
            <p className="subtitle">Track your farm's income, expenses, and worker payouts</p>
          </div>
          <div className="header-actions">
            <button
              type="button"
              data-testid="finance-export-csv"
              disabled={exporting === 'csv'}
              onClick={() => handleExport('csv')}
            >
              {exporting === 'csv' ? 'Exporting…' : 'Export CSV'}
            </button>
            <button
              type="button"
              data-testid="finance-export-pdf"
              disabled={exporting === 'pdf'}
              onClick={() => handleExport('pdf')}
            >
              {exporting === 'pdf' ? 'Exporting…' : 'Export PDF'}
            </button>
            <button onClick={() => alert('Worker wage disbursement flow initiated.')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              Pay Workers
            </button>
          </div>
        </div>

        {/* Top Summary Cards */}
        <div className="cards">
          <div className="card expenses">
            <div className="card-label">Total Expenses</div>
            <div className="amount">₹{totalExpenses.toLocaleString()}</div>
          </div>
          <div className="card income">
            <div className="card-label">Total Revenue</div>
            <div className="amount">₹{totalIncome.toLocaleString()}</div>
          </div>
          <div className="card profit">
            <div className="card-label">Net Profit / Cashflow</div>
            <div className="amount">₹{netProfit.toLocaleString()}</div>
          </div>
        </div>

        {/* Payment Breakdown Cards */}
        <div className="payment-breakdown">
          <div className="payment-card">
            <div className="payment-card-header">
              <div className="payment-card-icon worker">👷</div>
              <div>
                <div className="payment-card-title">Worker Payments</div>
                <div className="payment-card-subtitle">Daily wages & piece-rate payments</div>
              </div>
            </div>
            <div className="payment-stat">
              <span className="payment-stat-label">Total Disbursed</span>
              <span className="payment-stat-value highlight">₹{workerPaid.toLocaleString()}</span>
            </div>
            <div className="payment-stat">
              <span className="payment-stat-label">This Month</span>
              <span className="payment-stat-value">₹{(summary?.workerPayments?.thisMonthPaid || 0).toLocaleString()}</span>
            </div>
            <div className="payment-stat">
              <span className="payment-stat-label">Pending Settlements</span>
              <span className="payment-stat-value">{summary?.workerPayments?.pendingCount || 0}</span>
            </div>
          </div>

          <div className="payment-card">
            <div className="payment-card-header">
              <div className="payment-card-icon supervisor">👨‍🔬</div>
              <div>
                <div className="payment-card-title">Supervisor Advisory Plan</div>
                <div className="payment-card-subtitle">Verified expert subscription retainer</div>
              </div>
            </div>
            <div className="payment-stat">
              <span className="payment-stat-label">Total Retainer Paid</span>
              <span className="payment-stat-value highlight">₹{supervisorPaid.toLocaleString()}</span>
            </div>
            <div className="payment-stat">
              <span className="payment-stat-label">Current Month</span>
              <span className="payment-stat-value">₹{(summary?.supervisorPayments?.thisMonthPaid || 0).toLocaleString()}</span>
            </div>
            <div className="payment-stat">
              <span className="payment-stat-label">Plan Status</span>
              <span className="payment-stat-value" style={{ color: '#059669' }}>Active / Verified</span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="tabs">
          <button
            className={`tab ${activeTab === 'transactions' ? 'active' : ''}`}
            onClick={() => setActiveTab('transactions')}
          >
            Transactions
          </button>
          <button
            className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            Income vs Expenses
          </button>
          <button
            className={`tab ${activeTab === 'expenses' ? 'active' : ''}`}
            onClick={() => setActiveTab('expenses')}
          >
            Expense Categories
          </button>
        </div>

        {/* Tab 1: Transactions */}
        {activeTab === 'transactions' && (
          <div className="transaction-section">
            <div className="filter-bar">
              <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                <option value="">All Categories</option>
                <option value="worker">Worker Payments</option>
                <option value="supervisor">Supervisor Advisory</option>
                <option value="expense">Material Expenses</option>
                <option value="income">Crop Sales / Inflow</option>
              </select>
              <input
                type="month"
                {...historyMonthLimits()}
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
              />
            </div>

            {filteredTransactions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px', color: '#6B7280' }}>
                No transactions found.
              </div>
            ) : (
              <div className="transaction-list">
                {filteredTransactions.map((tx) => (
                  <div key={tx.id} className="transaction-item">
                    <span className="transaction-date">{tx.date}</span>
                    <div className="transaction-info">
                      <div className="transaction-type">{tx.type}</div>
                      <div className="transaction-recipient">{tx.recipient}</div>
                    </div>
                    <div className="transaction-amount">₹{tx.amount.toLocaleString()}</div>
                    <span className={`transaction-status ${tx.status}`}>
                      {tx.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Overview Visual Chart */}
        {activeTab === 'overview' && (
          <div className="chart-section">
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>
              Income vs Expenses Comparison
            </h2>
            <div className="chart-visual">
              <div className="chart-bar-group">
                <div
                  className="chart-bar-fill income"
                  style={{ height: `${incomeBarHeight}px` }}
                />
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#266210' }}>
                  Revenue: ₹{totalIncome.toLocaleString()}
                </span>
              </div>

              <div className="chart-bar-group">
                <div
                  className="chart-bar-fill expense"
                  style={{ height: `${expenseBarHeight}px` }}
                />
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#CC3636' }}>
                  Expenses: ₹{totalExpenses.toLocaleString()}
                </span>
              </div>
            </div>
            <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '14px', color: '#4B5563' }}>
              Net Farm Surplus: <strong>₹{netProfit.toLocaleString()}</strong>
            </div>
          </div>
        )}

        {/* Tab 3: Expenses Breakdown */}
        {activeTab === 'expenses' && (
          <div className="expense-section">
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '4px' }}>
              Input Cost Distribution
            </h2>
            <p className="expense-total">
              Direct Crop Inputs: ₹{directExpenses.toLocaleString()}
            </p>

            <div className="bar-container">
              {Object.entries(expenseCategories).map(([key, val]) => {
                const pct = directExpenses > 0 ? (val / directExpenses) * 100 : 0;
                const meta = expenseMeta[key] || { color: '#888' };
                return (
                  <div
                    key={key}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: meta.color,
                      height: '100%',
                    }}
                    title={`${key}: ₹${val.toLocaleString()} (${pct.toFixed(1)}%)`}
                  />
                );
              })}
            </div>

            <div className="expense-list">
              {Object.entries(expenseCategories).map(([key, val]) => {
                const meta = expenseMeta[key] || { label: key, icon: '📦' };
                return (
                  <div key={key} className="expense-item">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '18px' }}>{meta.icon}</span>
                      <span style={{ fontSize: '14px', fontWeight: 500 }}>{meta.label}</span>
                    </div>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#111827' }}>
                      ₹{val.toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
