import { useState, useEffect, useMemo } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import { buildFallbackWarnings } from './warningFallback';
import { useDayKey } from './warningDates';
import './WarningsAlerts.css';

export default function WarningsTakeAction({ onNavigate, warningId }) {
  const [warning, setWarning] = useState(null);
  const [selectedActions, setSelectedActions] = useState([]);
  const [status, setStatus] = useState('in-progress');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState('');
  const [errors, setErrors] = useState({});
  const [showSuccess, setShowSuccess] = useState(false);

  const dayKey = useDayKey();

  const warningData = useMemo(() => {
    const list = buildFallbackWarnings();
    return list.find(w => w.id === parseInt(warningId, 10)) || list[0];
  }, [warningId, dayKey]);

  const priorityMap = {
    high: { text: 'HIGH PRIORITY', class: 'high' },
    medium: { text: 'MEDIUM PRIORITY', class: 'medium' },
    low: { text: 'LOW PRIORITY', class: 'low' },
  };

  useEffect(() => {
    if (warningData) {
      setSelectedActions([]);
      setStatus('in-progress');
      setNotes('');
      setPriority('');
      setErrors({});
      setShowSuccess(false);
    }
  }, [warningId, warningData]);

  const handleActionChange = (action) => {
    setSelectedActions(prev => {
      if (prev.includes(action)) {
        return prev.filter(a => a !== action);
      }
      return [...prev, action];
    });
    setErrors(prev => ({ ...prev, actions: false }));
  };

  const handleStatusChange = (value) => {
    setStatus(value);
  };

  const handleNotesChange = (e) => {
    setNotes(e.target.value);
    if (e.target.value.length >= 10) {
      setErrors(prev => ({ ...prev, notes: false }));
    }
  };

  const handlePriorityChange = (e) => {
    setPriority(e.target.value);
    setErrors(prev => ({ ...prev, priority: false }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (selectedActions.length === 0) {
      newErrors.actions = true;
    }
    if (notes.length > 0 && notes.length < 10) {
      newErrors.notes = true;
    }
    if (!priority) {
      newErrors.priority = true;
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validateForm()) {
      return;
    }

    const actionData = {
      warningId: warningData.id,
      selectedActions,
      status,
      notes,
      priority,
    };

    console.log('Action submitted:', actionData);

    setShowSuccess(true);
    setErrors({});
    setTimeout(() => setShowSuccess(false), 3000);
  };

  const handleClear = () => {
    setSelectedActions([]);
    setStatus('in-progress');
    setNotes('');
    setPriority('');
    setErrors({});
    setShowSuccess(false);
  };

  const handleBack = () => {
    if (onNavigate) {
      onNavigate('warnings-view-details', warningData?.id);
    } else {
      window.location.href = `../view-details/index.html?id=${warningData?.id}`;
    }
  };

  const handleBackToList = () => {
    if (onNavigate) {
      onNavigate('warnings-alerts');
    } else {
      window.location.href = '../index.html';
    }
  };

  const charCount = notes.length;
  const charCountClass = charCount >= 450 ? 'limit' : charCount >= 350 ? 'warning' : '';

  if (!warningData) {
    return (
      <div className="warnings-page">
        <header className="action-header">
          <BackButton onClick={handleBackToList} />
          <div className="header-title-group">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
              <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <h1>Take Action</h1>
          </div>
        </header>
        <div className="action-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <p style={{ color: '#6B7280' }}>Warning not found</p>
          <button className="btn-back-details" onClick={handleBackToList} style={{ marginTop: '16px' }}>
            Back to Alerts
          </button>
        </div>
      </div>
    );
  }

  const priorityInfo = priorityMap[warningData.priority] || priorityMap.medium;

  return (
    <div className="warnings-page">
      <header className="action-header">
        <BackButton onClick={handleBack} />
        <div className="header-title-group">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h1>Take Action</h1>
        </div>
      </header>

      <div className="action-card">
        <div className="action-warning-summary">
          <div className="warning-labels">
            <span className={`priority-label ${priorityInfo.class}`}>{priorityInfo.text}</span>
            <span className="dot-sep"></span>
            <span className="category-label">{warningData.category}</span>
          </div>
          <h2 className="warning-title">{warningData.title}</h2>
        </div>

        <div className="action-form">
          <div className={`form-section ${errors.actions ? 'has-error' : ''}`}>
            <h3>Select Actions Taken <span className="required">*</span></h3>
            <div className="checkbox-group">
              {warningData.actions.map((action, index) => (
                <label key={index} className="checkbox-label">
                  <input
                    type="checkbox"
                    name="actions"
                    value={action}
                    id={`action-${index}`}
                    checked={selectedActions.includes(action)}
                    onChange={() => handleActionChange(action)}
                  />
                  <span>{action}</span>
                </label>
              ))}
            </div>
            {errors.actions && (
              <div className="field-error show">Please select at least one action</div>
            )}
          </div>

          <div className="form-section">
            <h3>Status</h3>
            <div className="radio-group">
              <label className="radio-label">
                <input
                  type="radio"
                  name="status"
                  value="in-progress"
                  checked={status === 'in-progress'}
                  onChange={() => handleStatusChange('in-progress')}
                />
                <span className="radio-custom"></span>
                <span className="radio-text">In Progress</span>
              </label>
              <label className="radio-label">
                <input
                  type="radio"
                  name="status"
                  value="completed"
                  checked={status === 'completed'}
                  onChange={() => handleStatusChange('completed')}
                />
                <span className="radio-custom"></span>
                <span className="radio-text">Completed</span>
              </label>
              <label className="radio-label">
                <input
                  type="radio"
                  name="status"
                  value="deferred"
                  checked={status === 'deferred'}
                  onChange={() => handleStatusChange('deferred')}
                />
                <span className="radio-custom"></span>
                <span className="radio-text">Deferred</span>
              </label>
            </div>
          </div>

          <div className={`form-section ${errors.notes ? 'has-error' : ''}`}>
            <h3>Additional Notes</h3>
            <textarea
              id="actionNotes"
              placeholder="Add any notes about the actions you've taken..."
              rows="4"
              maxLength={500}
              value={notes}
              onChange={handleNotesChange}
            />
            <div className={`char-counter ${charCountClass}`}>
              <span>{charCount}</span>/500
            </div>
            {errors.notes && (
              <div className="field-error show">Notes must be at least 10 characters if provided</div>
            )}
          </div>

          <div className={`form-section ${errors.priority ? 'has-error' : ''}`}>
            <h3>Priority</h3>
            <select
              id="actionPrioritySelect"
              className="select-input"
              value={priority}
              onChange={handlePriorityChange}
            >
              <option value="">Select priority</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            {errors.priority && (
              <div className="field-error show">Please select a priority level</div>
            )}
          </div>
        </div>

        <div className="action-buttons">
          <button className="btn-submit" onClick={handleSubmit}>
            Submit Action
          </button>
          <button className="btn-clear" onClick={handleClear}>
            Clear
          </button>
          <button className="btn-back-details" onClick={handleBack}>
            View Details
          </button>
        </div>

        <div className={`success-message ${showSuccess ? 'show' : ''}`}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p>Action recorded successfully!</p>
        </div>
      </div>
    </div>
  );
}