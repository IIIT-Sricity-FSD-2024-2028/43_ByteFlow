import { useState, useEffect, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import BackButton from '../../components/BackButton/BackButton';
import useSocketEvent from '../../hooks/useSocketEvent';
import { buildFarmWarnings } from './warningData';
import {
  issuesSlice,
  resourcesSlice,
  warningsPageSlice,
} from '../../features/farmerDashboard/farmerDashboardSlices';
import {
  deleteWeatherWarningFromState,
  selectFarmWeather,
  updateWeatherWarning,
} from '../../features/farmWeather/weatherSlice';
import './WarningsAlerts.css';
import { goTo } from '../../services/navigation';

// Warnings are derived from live issues/resources (warningData.js), so the form
// offers category-appropriate actions instead of a hard-coded per-warning list.
const DEFAULT_ACTIONS = {
  'Resource Management': [
    'Restocked the item',
    'Ordered a replacement',
    'Moved stock from another store',
    'Raised a procurement request',
  ],
  default: [
    'Inspected the affected area',
    'Applied a fix on site',
    'Scheduled a follow-up visit',
    'Reported to the supervisor',
  ],
};

export default function WarningsTakeAction({ onNavigate, warningId }) {
  const dispatch = useDispatch();
  const issuesState = useSelector((state) => state.farmerIssues);
  const resourcesState = useSelector((state) => state.farmerResources);
  const { localForecast } = useSelector(selectFarmWeather);
  const weatherWarnings = localForecast?.warnings || [];
  const warnings = useMemo(
    () => [...buildFarmWarnings({ issues: issuesState.items, resources: resourcesState.items }), ...weatherWarnings],
    [issuesState.items, resourcesState.items, weatherWarnings],
  );
  const loading = issuesState.status === 'loading' || resourcesState.status === 'loading';
  const loadError = issuesState.error || resourcesState.error;
  const [selectedActions, setSelectedActions] = useState([]);
  const [status, setStatus] = useState('in-progress');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState('');
  const [errors, setErrors] = useState({});
  const [showSuccess, setShowSuccess] = useState(false);
  const [submitError, setSubmitError] = useState('');
  // A resolved issue drops out of the warning list; keep showing it here after
  // "Completed" so the farmer sees the result instead of "Warning not found".
  const [resolvedWarning, setResolvedWarning] = useState(null);
  const saving = issuesState.mutationStatus === 'saving';

  const loadWarnings = useCallback(() => {
    dispatch(issuesSlice.fetchItems());
    dispatch(resourcesSlice.fetchItems());
  }, [dispatch]);
  useEffect(() => {
    if (issuesState.status === 'idle' || resourcesState.status === 'idle') loadWarnings();
  }, [issuesState.status, loadWarnings, resourcesState.status]);
  useSocketEvent(['issues:change', 'resources:change'], loadWarnings);

  const liveWarning = useMemo(
    () => warnings.find((item) => String(item.id) === String(warningId)) || null,
    [warnings, warningId],
  );
  const warningData = liveWarning || (resolvedWarning && String(resolvedWarning.id) === String(warningId) ? resolvedWarning : null);
  const isResolved = !liveWarning && Boolean(warningData);

  const actionOptions = useMemo(() => {
    if (warningData?.actions?.length) return warningData.actions;
    return DEFAULT_ACTIONS[warningData?.category] || DEFAULT_ACTIONS.default;
  }, [warningData]);

  const priorityMap = {
    high: { text: 'HIGH PRIORITY', class: 'high' },
    medium: { text: 'MEDIUM PRIORITY', class: 'medium' },
    low: { text: 'LOW PRIORITY', class: 'low' },
  };

  // Reset the form only when the warning being acted on changes. Refreshing the
  // list after a save must not wipe the success banner.
  useEffect(() => {
    if (warningData) {
      setSelectedActions([]);
      setStatus('in-progress');
      setNotes('');
      setPriority('');
      setErrors({});
      setShowSuccess(false);
      setSubmitError('');
      setResolvedWarning(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warningId]);

  const handleActionChange = (action) => {
    setSelectedActions((prev) => {
      if (prev.includes(action)) {
        return prev.filter((a) => a !== action);
      }
      return [...prev, action];
    });
    setErrors((prev) => ({ ...prev, actions: false }));
  };

  const handleStatusChange = (value) => {
    setStatus(value);
  };

  const handleNotesChange = (e) => {
    setNotes(e.target.value);
    if (e.target.value.length >= 10) {
      setErrors((prev) => ({ ...prev, notes: false }));
    }
  };

  const handlePriorityChange = (e) => {
    setPriority(e.target.value);
    setErrors((prev) => ({ ...prev, priority: false }));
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

  const handleSubmit = async () => {
    if (!validateForm() || !warningData) {
      return;
    }

    const actionSummary = [selectedActions.join(', '), notes].filter(Boolean).join('. ');
    setSubmitError('');
    try {
      if (warningData.source === 'weather') {
        if (warningData.sourceId) {
          await dispatch(updateWeatherWarning(warningData.sourceId)).unwrap();
        }
        dispatch(deleteWeatherWarningFromState(warningData.id));
        dispatch(warningsPageSlice.toggleCompletedWarning(warningData.id));
        setResolvedWarning(warningData);
      } else if (warningData.source === 'issue') {
        const nextStatus = status === 'completed' ? 'resolved' : 'in-progress';
        // The issue API stores priority as "Low" / "Medium" / "High".
        const issuePriority = priority ? priority.charAt(0).toUpperCase() + priority.slice(1) : undefined;
        if (nextStatus === 'resolved') setResolvedWarning(warningData);
        await dispatch(issuesSlice.updateItem({
          id: warningData.sourceId,
          changes: { status: nextStatus, priority: issuePriority, resolutionNotes: actionSummary || undefined },
        })).unwrap();
        if (nextStatus !== 'resolved') setTimeout(() => setShowSuccess(false), 3000);
      } else {
        dispatch(warningsPageSlice.toggleCompletedWarning(warningData.id));
        setTimeout(() => setShowSuccess(false), 3000);
      }
      setShowSuccess(true);
      setErrors({});
    } catch (err) {
      setResolvedWarning(null);
      setSubmitError(err?.message || (typeof err === 'string' ? err : 'Could not record this action. Please try again.'));
    }
  };

  const handleClear = () => {
    setSelectedActions([]);
    setStatus('in-progress');
    setNotes('');
    setPriority('');
    setErrors({});
    setShowSuccess(false);
    setSubmitError('');
  };

  const handleBack = () => {
    if (onNavigate) {
      onNavigate('warnings-view-details', warningData?.id);
    } else {
      goTo(`/farmer/warnings/view-details/${warningData?.id}`);
    }
  };

  const handleBackToList = () => {
    if (onNavigate) {
      onNavigate('warnings-alerts');
    } else {
      goTo('/farmer/warnings');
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
          <p style={{ color: '#6B7280' }}>
            {loading ? 'Loading warning…' : 'Warning not found'}
          </p>
          {!loading && (
            <button className="btn-back-details" onClick={handleBackToList} style={{ marginTop: '16px' }}>
              Back to Alerts
            </button>
          )}
          {!loading && loadError && <p className="field-error show">{loadError}</p>}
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

        {isResolved ? (
          <div className="success-message show" role="status">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p>Action recorded and the issue is marked resolved. The worker who reported it can see the update.</p>
          </div>
        ) : (
        <div className="action-form">
          <div className={`form-section ${errors.actions ? 'has-error' : ''}`}>
            <h3>Select Actions Taken <span className="required">*</span></h3>
            <div className="checkbox-group">
              {actionOptions.map((action, index) => (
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
        )}

        <div className="action-buttons">
          {isResolved ? (
            <button type="button" className="btn-submit" onClick={handleBackToList}>
              Back to Alerts
            </button>
          ) : (
            <>
              <button type="button" className="btn-submit" onClick={handleSubmit} disabled={saving}>
                {saving ? 'Saving…' : 'Submit Action'}
              </button>
              <button type="button" className="btn-clear" onClick={handleClear} disabled={saving}>
                Clear
              </button>
              <button type="button" className="btn-back-details" onClick={handleBack}>
                View Details
              </button>
            </>
          )}
        </div>

        {submitError && <div className="field-error show">{submitError}</div>}

        <div className={`success-message ${showSuccess && !isResolved ? 'show' : ''}`} role="status">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p>Action recorded successfully!</p>
        </div>
      </div>
    </div>
  );
}
