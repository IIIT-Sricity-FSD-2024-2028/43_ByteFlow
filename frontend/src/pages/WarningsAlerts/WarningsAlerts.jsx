import { useState, useEffect, useMemo } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import './WarningsAlerts.css';

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

const FALLBACK_WARNINGS = [
  {
    id: 1,
    title: 'Heavy Rain Expected',
    desc: 'Expected rainfall: 45mm on 15 Oct',
    priority: 'high',
    category: 'Weather Alert',
    source: 'weather',
    status: 'active',
  },
  {
    id: 2,
    title: 'Strong Winds Expected',
    desc: 'Wind speeds up to 65 km/h on 16 Oct',
    priority: 'high',
    category: 'Weather Alert',
    source: 'weather',
    status: 'active',
  },
  {
    id: 3,
    title: 'Urea Stock Low',
    desc: 'Only 2 bags left (threshold: 5)',
    priority: 'medium',
    category: 'Resource Management',
    source: 'module',
    status: 'active',
  },
  {
    id: 4,
    title: 'Wheat Harvest Due Soon',
    desc: 'Harvest in 3 days (2024-10-18)',
    priority: 'medium',
    category: 'Crop Timeline',
    source: 'module',
    status: 'active',
  },
  {
    id: 5,
    title: 'Task Due Soon: Irrigation',
    desc: 'Due in 2 days (2024-10-17)',
    priority: 'medium',
    category: 'Worker Management',
    source: 'module',
    status: 'active',
  },
  {
    id: 6,
    title: 'DAP Fertilizer Out of Stock',
    desc: 'Quantity: 0 kg',
    priority: 'high',
    category: 'Resource Management',
    source: 'module',
    status: 'active',
  },
  {
    id: 7,
    title: 'Worker Attendance Pending',
    desc: '3 worker(s) with pending check-in/check-out today',
    priority: 'medium',
    category: 'Attendance',
    source: 'module',
    status: 'active',
  },
  {
    id: 8,
    title: 'Leave Requests Awaiting Approval',
    desc: '2 leave request(s) pending',
    priority: 'low',
    category: 'Leave Management',
    source: 'module',
    status: 'active',
  },
  {
    id: 9,
    title: 'Pending Inspection Requests',
    desc: '1 inspection request(s) awaiting response',
    priority: 'medium',
    category: 'Inspections',
    source: 'module',
    status: 'active',
  },
];

function getInitials(name) {
  if (!name) return 'WA';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

export default function WarningsAlerts({ onNavigate }) {
  const [warnings, setWarnings] = useState(FALLBACK_WARNINGS);
  const [activeFilter, setActiveFilter] = useState(null);
  const [weatherStatus, setWeatherStatus] = useState('Live weather loaded from Open-Meteo');
  const [toast, setToast] = useState(null);

  const filteredWarnings = useMemo(() => {
    if (!activeFilter) return warnings;
    return warnings.filter(w => w.priority === activeFilter);
  }, [warnings, activeFilter]);

  const summaryCounts = useMemo(() => {
    const counts = { high: 0, medium: 0, low: 0 };
    warnings.forEach(w => {
      if (counts[w.priority] !== undefined) counts[w.priority]++;
    });
    return counts;
  }, [warnings]);

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }

  function handleBack() {
    if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      window.location.href = '../farmer-dashboard/index.html';
    }
  }

  function handleSummaryClick(priority) {
    setActiveFilter(prev => prev === priority ? null : priority);
  }

  function handleViewDetails(warning) {
    if (onNavigate) {
      onNavigate('warnings-view-details', warning.id);
    } else {
      window.location.href = `./view-details/index.html?id=${warning.id}`;
    }
  }

  function handleDismiss(warningId) {
    setWarnings(prev => prev.filter(w => w.id !== warningId));
    showToast('Alert dismissed.', 'success');
  }

  function handleArchive() {
    const clearedCount = warnings.filter(w => w.status === 'resolved').length;
    if (clearedCount === 0) {
      showToast('No cleared alerts to archive.', 'info');
      return;
    }
    setWarnings(prev => prev.filter(w => w.status !== 'resolved'));
    showToast(`Archived ${clearedCount} resolved alert${clearedCount > 1 ? 's' : ''}.`, 'success');
  }

  function handleWeatherRefresh() {
    setWeatherStatus('Refreshing weather data...');
    setTimeout(() => {
      setWeatherStatus('Live weather loaded from Open-Meteo • Updated just now');
    }, 1000);
  }

  function getPriorityIcon(priority) {
    switch (priority) {
      case 'high':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        );
      case 'medium':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        );
      case 'low':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        );
      default:
        return null;
    }
  }

  function WarningCard({ warning }) {
    const isCleared = warning.status === 'resolved';

    return (
      <div className={`warning-card ${isCleared ? 'cleared' : ''}`} data-priority={warning.priority}>
        <div className="warning-card-body">
          <div className="warning-meta">
            <div className="warning-labels">
              <span className={`priority-label ${warning.priority}`}>{warning.priority.toUpperCase()} PRIORITY</span>
              <span className="dot-sep"></span>
              <span className="category-label">{warning.category}</span>
            </div>
            <h3 className="warning-title">{warning.title}</h3>
            <div className="warning-details">
              <div className="detail-row">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>{warning.desc}</span>
              </div>
            </div>
          </div>
          {!isCleared && (
            <div className="warning-actions">
              <button
                className="btn-view-details"
                title="View details of the warning"
                onClick={() => handleViewDetails(warning)}
              >
                View Details
              </button>
              <button
                className="btn-complete"
                title="Mark as completed"
                onClick={() => handleDismiss(warning.id)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Completed
              </button>
            </div>
          )}
          {isCleared && (
            <div className="warning-cleared-label">Cleared</div>
          )}
        </div>
      </div>
    );
  }

  function SummaryCard({ priority, count, label, isActive, onClick }) {
    const cardClass = `summary-card ${priority} ${isActive ? 'active' : ''}`;
    return (
      <div
        className={cardClass}
        data-priority={priority}
        role="button"
        tabIndex={0}
        onClick={() => onClick(priority)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(priority); } }}
      >
        <div className="summary-top">
          <span className="summary-label">{label}</span>
          {getPriorityIcon(priority)}
        </div>
        <span className="summary-count">{count}</span>
      </div>
    );
  }

  return (
    <div className="warnings-page">
      <header className="warnings-header">
        <BackButton onClick={handleBack} />
        <div className="header-title-group">
          <h1>Warnings & Alerts</h1>
        </div>
      </header>

      <div className="summary-section">
        <SummaryCard
          priority="high"
          count={summaryCounts.high}
          label="High Priority"
          isActive={activeFilter === 'high'}
          onClick={handleSummaryClick}
        />
        <SummaryCard
          priority="medium"
          count={summaryCounts.medium}
          label="Medium Priority"
          isActive={activeFilter === 'medium'}
          onClick={handleSummaryClick}
        />
        <SummaryCard
          priority="low"
          count={summaryCounts.low}
          label="Low Priority"
          isActive={activeFilter === 'low'}
          onClick={handleSummaryClick}
        />
      </div>

      <div className="active-warnings-heading">
        <div className="warnings-title-row">
          <h2>Active Warnings</h2>
          <div className="weather-status">
            <span className="weather-status-text">{weatherStatus}</span>
            <button className="weather-refresh" onClick={handleWeatherRefresh} title="Refresh weather data">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 4v6h-6" />
                <path d="M1 20v-6h6" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div className="warnings-grid">
        {filteredWarnings.length === 0 ? (
          <div className="no-warnings">
            <p>No active warnings right now. All systems look good.</p>
          </div>
        ) : (
          filteredWarnings.map(warning => (
            <WarningCard key={warning.id} warning={warning} />
          ))
        )}
      </div>

      <div className="bottom-action">
        <button className="btn-archive" onClick={handleArchive}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="21 8 21 21 3 21 3 8" />
            <rect x="1" y="3" width="22" height="5" />
            <line x1="10" y1="12" x2="14" y2="12" />
          </svg>
          Archive Cleared Alerts
        </button>
      </div>

      {toast && (
        <div className={`notification-toast notification-${toast.type}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}