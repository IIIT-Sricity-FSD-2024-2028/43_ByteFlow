/**
 * ReportNewIssueWorker — React port of frontend_V0/worker-dashboard/report-issue/.
 * Validated multi-field issue report with live char counter, submit via
 * createIssue API, socket notification, and toast feedback.
 */
import { useState } from 'react';
import { createIssue } from '../../services/endpoints';
import { emit, ensureSocketConnected } from '../../services/socket';
import { showToast } from '../../components/feedback/Toast';
import './ReportNewIssueWorker.css';

const MIN_DESCRIPTION_LENGTH = 20;
const MAX_DESCRIPTION_LENGTH = 500;

// The API enum is capitalized (Low/Medium/High); the select uses lowercase
// values for display. Without this mapping every submit failed validation
// with "priority must be one of the following values: Low, Medium, High".
const PRIORITY_API_VALUES = { low: 'Low', medium: 'Medium', high: 'High' };

export default function ReportNewIssueWorker({ onNavigate }) {
  const [type, setType] = useState('');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const goBack = () => onNavigate && onNavigate('dashboard');

  const clearError = (field) =>
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const validation = {};
    if (!type) validation.type = true;
    if (!title.trim()) validation.title = true;
    if (!location.trim()) validation.location = true;
    if (!priority) validation.priority = true;
    if (description.trim().length < MIN_DESCRIPTION_LENGTH) validation.description = true;

    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    const workerId = parseInt(localStorage.getItem('userId'), 10);
    // Only DTO fields — the API rejects unknown properties (whitelist), and the
    // reporter is derived server-side from the x-user-id header.
    const issueData = {
      title: title.trim(),
      description: description.trim(),
      category: type,
      priority: PRIORITY_API_VALUES[priority] || priority,
      location: location.trim(),
    };

    try {
      const result = await createIssue(issueData);
      console.log('Issue reported via API:', issueData);

      try {
        await ensureSocketConnected();
        emit('issues:change', {
          action: 'create',
          data: result,
          reportedBy: workerId,
        });
      } catch (socketErr) {
        console.log('Socket notification failed, farmer dashboard will sync via polling');
      }

      showToast('Issue reported successfully!', 'success');
      setTimeout(goBack, 2000);
    } catch (error) {
      const errorMsg = error?.message || 'Unknown error';
      showToast('Failed to report issue: ' + errorMsg, 'error');
      setSubmitting(false);
    }
  };

  return (
    <div className="page report-issue-worker-page">
      <div className="page-header">
        <button className="btn-back" onClick={goBack} aria-label="Go back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h1>Report Issue</h1>
      </div>

      <div className="card">
        <form className="issue-form" onSubmit={handleSubmit}>
          <div className={`form-group${errors.type ? ' has-error' : ''}`}>
            <label htmlFor="issueType">Issue Type</label>
            <select
              id="issueType"
              className="form-input"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                if (e.target.value) clearError('type');
              }}
            >
              <option value="">Select issue type</option>
              <option value="equipment">Equipment Malfunction</option>
              <option value="infrastructure">Infrastructure Damage</option>
              <option value="water">Water/Irrigation Issue</option>
              <option value="resources">Resource Shortage</option>
              <option value="crop">Crop/Disease Issue</option>
              <option value="other">Other</option>
            </select>
            <div className="field-error">Please select an issue type</div>
          </div>

          <div className={`form-group${errors.title ? ' has-error' : ''}`}>
            <label htmlFor="issueTitle">Issue Title</label>
            <input
              type="text"
              id="issueTitle"
              className="form-input"
              placeholder="Brief description of the issue"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (e.target.value.trim()) clearError('title');
              }}
            />
            <div className="field-error">Please enter a title</div>
          </div>

          <div className={`form-group${errors.location ? ' has-error' : ''}`}>
            <label htmlFor="issueLocation">Location</label>
            <input
              type="text"
              id="issueLocation"
              className="form-input"
              placeholder="Where is the issue?"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                if (e.target.value.trim()) clearError('location');
              }}
            />
            <div className="field-error">Please enter a location</div>
          </div>

          <div className={`form-group${errors.priority ? ' has-error' : ''}`}>
            <label htmlFor="issuePriority">Priority</label>
            <select
              id="issuePriority"
              className="form-input"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                if (e.target.value) clearError('priority');
              }}
            >
              <option value="">Select priority</option>
              <option value="high">High - Urgent attention needed</option>
              <option value="medium">Medium - Should be addressed soon</option>
              <option value="low">Low - Can wait</option>
            </select>
            <div className="field-error">Please select a priority</div>
          </div>

          <div className={`form-group${errors.description ? ' has-error' : ''}`}>
            <label htmlFor="issueDescription">Detailed Description</label>
            <textarea
              id="issueDescription"
              placeholder="Describe the issue in detail..."
              rows="5"
              className="form-textarea"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (e.target.value.trim().length >= MIN_DESCRIPTION_LENGTH) clearError('description');
              }}
            />
            <div className="char-counter">
              <span>{description.length}</span>/{MAX_DESCRIPTION_LENGTH}
            </div>
            <div className="field-error">Please describe the issue (min 20 characters)</div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={goBack}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" id="submitBtn" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}