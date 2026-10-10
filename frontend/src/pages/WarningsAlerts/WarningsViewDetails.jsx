import { useState, useEffect, useMemo } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import './WarningsAlerts.css';

const FALLBACK_WARNINGS = [
  {
    id: 1,
    title: 'Heavy Rain Expected',
    desc: 'Expected rainfall: 45mm on 15 Oct',
    priority: 'high',
    category: 'Weather Alert',
    source: 'weather',
    status: 'active',
    location: 'Field A, Block 1',
    createdAt: '2024-10-10T08:30:00Z',
    updatedAt: '2024-10-10T08:30:00Z',
    history: [
      { action: 'Weather warning generated', user: 'System', date: '2024-10-10T08:30:00Z' },
    ],
  },
  {
    id: 2,
    title: 'Strong Winds Expected',
    desc: 'Wind speeds up to 65 km/h on 16 Oct',
    priority: 'high',
    category: 'Weather Alert',
    source: 'weather',
    status: 'active',
    location: 'Field A, Block 1',
    createdAt: '2024-10-10T08:30:00Z',
    updatedAt: '2024-10-10T08:30:00Z',
    history: [
      { action: 'Weather warning generated', user: 'System', date: '2024-10-10T08:30:00Z' },
    ],
  },
  {
    id: 3,
    title: 'Urea Stock Low',
    desc: 'Only 2 bags left (threshold: 5)',
    priority: 'medium',
    category: 'Resource Management',
    source: 'module',
    status: 'active',
    location: 'Storage Shed 1',
    createdAt: '2024-10-09T14:20:00Z',
    updatedAt: '2024-10-10T09:15:00Z',
    history: [
      { action: 'Low stock detected', user: 'System', date: '2024-10-09T14:20:00Z' },
      { action: 'Threshold updated', user: 'Farmer', date: '2024-10-10T09:15:00Z' },
    ],
  },
  {
    id: 4,
    title: 'Wheat Harvest Due Soon',
    desc: 'Harvest in 3 days (2024-10-18)',
    priority: 'medium',
    category: 'Crop Timeline',
    source: 'module',
    status: 'active',
    location: 'Field B',
    createdAt: '2024-10-08T10:00:00Z',
    updatedAt: '2024-10-10T08:00:00Z',
    history: [
      { action: 'Harvest date approaching', user: 'System', date: '2024-10-08T10:00:00Z' },
    ],
  },
  {
    id: 5,
    title: 'Task Due Soon: Irrigation',
    desc: 'Due in 2 days (2024-10-17)',
    priority: 'medium',
    category: 'Worker Management',
    source: 'module',
    status: 'active',
    location: 'Field C',
    createdAt: '2024-10-10T07:00:00Z',
    updatedAt: '2024-10-10T07:00:00Z',
    history: [
      { action: 'Task created', user: 'Farmer', date: '2024-10-10T07:00:00Z' },
    ],
  },
  {
    id: 6,
    title: 'DAP Fertilizer Out of Stock',
    desc: 'Quantity: 0 kg',
    priority: 'high',
    category: 'Resource Management',
    source: 'module',
    status: 'active',
    location: 'Storage Shed 2',
    createdAt: '2024-10-09T16:45:00Z',
    updatedAt: '2024-10-10T10:30:00Z',
    history: [
      { action: 'Stock depleted', user: 'System', date: '2024-10-09T16:45:00Z' },
      { action: 'Reorder requested', user: 'Farmer', date: '2024-10-10T10:30:00Z' },
    ],
  },
  {
    id: 7,
    title: 'Worker Attendance Pending',
    desc: '3 worker(s) with pending check-in/check-out today',
    priority: 'medium',
    category: 'Attendance',
    source: 'module',
    status: 'active',
    location: 'Main Farm',
    createdAt: '2024-10-10T09:00:00Z',
    updatedAt: '2024-10-10T09:00:00Z',
    history: [
      { action: 'Attendance check triggered', user: 'System', date: '2024-10-10T09:00:00Z' },
    ],
  },
  {
    id: 8,
    title: 'Leave Requests Awaiting Approval',
    desc: '2 leave request(s) pending',
    priority: 'low',
    category: 'Leave Management',
    source: 'module',
    status: 'active',
    location: 'Farm Office',
    createdAt: '2024-10-10T11:00:00Z',
    updatedAt: '2024-10-10T11:00:00Z',
    history: [
      { action: 'Leave requests submitted', user: 'Workers', date: '2024-10-10T11:00:00Z' },
    ],
  },
  {
    id: 9,
    title: 'Pending Inspection Requests',
    desc: '1 inspection request(s) awaiting response',
    priority: 'medium',
    category: 'Inspections',
    source: 'module',
    status: 'active',
    location: 'Field D',
    createdAt: '2024-10-09T13:20:00Z',
    updatedAt: '2024-10-10T10:00:00Z',
    history: [
      { action: 'Inspection requested', user: 'Farmer', date: '2024-10-09T13:20:00Z' },
      { action: 'Supervisor notified', user: 'System', date: '2024-10-10T10:00:00Z' },
    ],
  },
];

function formatDate(isoStr) {
  if (!isoStr) return 'Unknown';
  try {
    return new Date(isoStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Unknown';
  }
}

function formatStatus(status) {
  if (!status) return 'Open';
  const statusMap = {
    'open': 'Open',
    'in-progress': 'In Progress',
    'resolved': 'Resolved',
    'closed': 'Closed',
    'active': 'Active',
  };
  return statusMap[status] || status.charAt(0).toUpperCase() + status.slice(1);
}

function getPriorityIcon(priority) {
  switch (priority) {
    case 'high':
      return (
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
    case 'medium':
      return (
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      );
    default:
      return (
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
  }
}

export default function WarningsViewDetails({ onNavigate, warningId }) {
  const [warning, setWarning] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const found = FALLBACK_WARNINGS.find(w => w.id === parseInt(warningId, 10));
    if (found) {
      setWarning(found);
    } else {
      setWarning(null);
    }
  }, [warningId]);

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }

  function handleBack() {
    if (onNavigate) {
      onNavigate('warnings-alerts');
    } else {
      window.location.href = '../index.html';
    }
  }

  function handleTakeAction() {
    if (onNavigate) {
      onNavigate('warnings-take-action', warning?.id);
    } else {
      window.location.href = `../take-action/index.html?id=${warning?.id}`;
    }
  }

  if (!warning) {
    return (
      <div className="warnings-page">
        <header className="warnings-header">
          <BackButton onClick={handleBack} />
          <div className="header-title-group">
            <h1>Warning Details</h1>
          </div>
        </header>
        <div className="details-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <p style={{ color: '#6B7280' }}>Warning not found</p>
          <button className="btn-back-list" onClick={handleBack} style={{ marginTop: '16px' }}>
            Back to Alerts
          </button>
        </div>
      </div>
    );
  }

  const priorityClass = warning.priority;

  return (
    <div className="warnings-page">
      <header className="warnings-header">
        <BackButton onClick={handleBack} />
        <div className="header-title-group">
          {getPriorityIcon(warning.priority)}
          <h1>Warning Details</h1>
        </div>
      </header>

      <div className="details-card" id="detailsCard">
        <div className="details-meta">
          <div className="details-labels">
            <span className={`priority-label ${priorityClass}`}>{warning.priority.toUpperCase()} PRIORITY</span>
            <span className="dot-sep"></span>
            <span className="category-label">{warning.category}</span>
          </div>
          <h2 className="details-title">{warning.title}</h2>
        </div>

        <div className="details-section">
          <h3>Description</h3>
          <p className="details-description">{warning.desc}</p>
        </div>

        <div className="details-section">
          <h3>Issue Information</h3>
          <div className="info-grid">
            <div className="info-item">
              <div className="info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <div className="info-content">
                <span className="info-label">Location</span>
                <span className="info-value">{warning.location || 'Not specified'}</span>
              </div>
            </div>
            <div className="info-item">
              <div className="info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div className="info-content">
                <span className="info-label">Status</span>
                <span className="info-value">{formatStatus(warning.status)}</span>
              </div>
            </div>
            <div className="info-item">
              <div className="info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
              <div className="info-content">
                <span className="info-label">Reported On</span>
                <span className="info-value">{formatDate(warning.createdAt)}</span>
              </div>
            </div>
            <div className="info-item">
              <div className="info-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
              </div>
              <div className="info-content">
                <span className="info-label">Last Updated</span>
                <span className="info-value">{formatDate(warning.updatedAt)}</span>
              </div>
            </div>
          </div>
        </div>

        {warning.history && warning.history.length > 0 && (
          <div className="details-section" id="historySection">
            <h3>Activity History</h3>
            <div className="history-list" id="detailHistory">
              {warning.history.map((h, index) => (
                <div key={index} className="history-entry">
                  <span className="history-action">{h.action}</span>
                  <span className="history-meta">
                    {h.user ? 'by ' + h.user : ''}
                    {h.date ? ' on ' + new Date(h.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="details-actions">
          <button className="btn-take-action" id="takeActionBtn" onClick={handleTakeAction}>
            Take Action
          </button>
          <button className="btn-back-list" id="backToListBtn" onClick={handleBack}>
            Back to Alerts
          </button>
        </div>
      </div>

      {toast && (
        <div className={`notification-toast notification-${toast.type}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}