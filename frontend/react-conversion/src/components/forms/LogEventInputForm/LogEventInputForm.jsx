import { useState, useRef } from 'react';
import './LogEventInputForm.css';

const EVENT_TYPES = [
  { value: 'task_created', label: 'Task Created', icon: '📝', color: '#3b82f6' },
  { value: 'task_started', label: 'Task Started', icon: '▶️', color: '#f59e0b' },
  { value: 'task_completed', label: 'Task Completed', icon: '✅', color: '#16a34a' },
  { value: 'task_failed', label: 'Task Failed', icon: '❌', color: '#ef4444' },
  { value: 'attendance_checkin', label: 'Check In', icon: '⏰', color: '#2563eb' },
  { value: 'attendance_checkout', label: 'Check Out', icon: '🏁', color: '#dc2626' },
  { value: 'attendance_late', label: 'Late Arrival', icon: '⚠️', color: '#f59e0b' },
  { value: 'attendance_absent', label: 'Absent', icon: '🚫', color: '#ef4444' },
  { value: 'inventory_low', label: 'Low Inventory', icon: '📦', color: '#f59e0b' },
  { value: 'inventory_restocked', label: 'Restocked', icon: '📥', color: '#16a34a' },
  { value: 'expense_submitted', label: 'Expense Submitted', icon: '💰', color: '#3b82f6' },
  { value: 'expense_approved', label: 'Expense Approved', icon: '✅', color: '#16a34a' },
  { value: 'expense_rejected', label: 'Expense Rejected', icon: '❌', color: '#ef4444' },
  { value: 'harvest_recorded', label: 'Harvest Recorded', icon: '🚜', color: '#84cc16' },
  { value: 'inspection_done', label: 'Inspection Done', icon: '🔍', color: '#6366f1' },
  { value: 'issue_reported', label: 'Issue Reported', icon: '🚨', color: '#ef4444' },
  { value: 'material_requested', label: 'Material Requested', icon: '📋', color: '#f59e0b' },
  { value: 'custom', label: 'Custom Event', icon: '📌', color: '#64748b' },
];

const SEVERITY_LEVELS = [
  { value: 'info', label: 'Info', color: '#3b82f6' },
  { value: 'warning', label: 'Warning', color: '#f59e0b' },
  { value: 'error', label: 'Error', color: '#ef4444' },
  { value: 'critical', label: 'Critical', color: '#991b1b' },
];

export default function LogEventInputForm({ 
  onLogEvent, 
  userRole,
  defaultEventType,
  defaultSeverity = 'info',
  showSeverity = true,
  showFields = true,
  disabled = false
}) {
  const [eventType, setEventType] = useState(defaultEventType || 'custom');
  const [severity, setSeverity] = useState(defaultSeverity);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [metadata, setMetadata] = useState({});
  const [attachments, setAttachments] = useState([]);
  const [showTypeSelector, setShowTypeSelector] = useState(false);
  const [showMetadata, setShowMetadata] = useState(false);
  const dropdownRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() && !description.trim()) return;
    if (disabled) return;

    onLogEvent({
      eventType,
      severity,
      title: title.trim(),
      description: description.trim(),
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
      attachments: attachments.length > 0 ? attachments : undefined,
      timestamp: new Date().toISOString(),
      userRole,
      userId: 'current-user' // Would come from auth context
    });

    // Reset form
    setTitle('');
    setDescription('');
    setMetadata({});
    setAttachments([]);
    if (!defaultEventType) setEventType('custom');
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    const newAttachments = files.map(file => ({
      id: Date.now() + Math.random(),
      name: file.name,
      type: file.type,
      size: file.size,
      url: URL.createObjectURL(file),
      file
    }));
    setAttachments(prev => [...prev, ...newAttachments].slice(0, 5));
  };

  const removeAttachment = (id) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const selectedEvent = EVENT_TYPES.find(e => e.value === eventType) || EVENT_TYPES[EVENT_TYPES.length - 1];
  const selectedSeverity = SEVERITY_LEVELS.find(s => s.value === severity) || SEVERITY_LEVELS[0];

  return (
    <form className="log-event-form" onSubmit={handleSubmit}>
      <div className="form-section">
        <label className="form-label">Event Type</label>
        <div className="dropdown-wrapper" ref={dropdownRef}>
          <button
            type="button"
            className="dropdown-trigger"
            onClick={() => setShowTypeSelector(!showTypeSelector)}
            aria-haspopup="listbox"
            aria-expanded={showTypeSelector}
            disabled={disabled}
          >
            <span className="dropdown-icon" style={{ color: selectedEvent.color }}>{selectedEvent.icon}</span>
            <span className="dropdown-label">{selectedEvent.label}</span>
            <svg className="dropdown-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {showTypeSelector && (
            <div className="dropdown-menu" role="listbox">
              {EVENT_TYPES.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  className={`dropdown-option ${eventType === type.value ? 'selected' : ''}`}
                  onClick={() => {
                    setEventType(type.value);
                    setShowTypeSelector(false);
                  }}
                  role="option"
                  aria-selected={eventType === type.value}
                  style={{ borderLeftColor: type.color }}
                >
                  <span className="option-icon">{type.icon}</span>
                  <span className="option-label">{type.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {showSeverity && (
        <div className="form-section">
          <label className="form-label">Severity</label>
          <div className="severity-selector">
            {SEVERITY_LEVELS.map((level) => (
              <button
                key={level.value}
                type="button"
                className={`severity-btn ${severity === level.value ? 'active' : ''}`}
                onClick={() => setSeverity(level.value)}
                disabled={disabled}
                style={{ borderColor: severity === level.value ? level.color : 'transparent' }}
              >
                <span className="severity-dot" style={{ background: level.color }}></span>
                <span className="severity-label">{level.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {showFields && (
        <>
          <div className="form-section">
            <label className="form-label" htmlFor="event-title">Title *</label>
            <input
              id="event-title"
              type="text"
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Brief description of what happened"
              maxLength={100}
              required
              disabled={disabled}
            />
            <span className="char-count">{title.length}/100</span>
          </div>

          <div className="form-section">
            <label className="form-label" htmlFor="event-description">Description</label>
            <textarea
              id="event-description"
              className="form-textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed description (optional)"
              maxLength={1000}
              rows={3}
              disabled={disabled}
            />
            <span className="char-count">{description.length}/1000</span>
          </div>
        </>
      )}

      <div className="form-section">
        <div className="section-header">
          <label className="form-label">Attachments</label>
          <label className="input-btn attach-btn" htmlFor="log-file-input">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.49" />
            </svg>
            <span>Add File</span>
            <input 
              id="log-file-input"
              type="file" 
              multiple 
              accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx"
              onChange={handleFileSelect}
              className="file-input"
              disabled={disabled}
            />
          </label>
        </div>

        {attachments.length > 0 && (
          <div className="attachments-list" role="list">
            {attachments.map((att) => (
              <div key={att.id} className="attachment-item" role="listitem">
                {att.type.startsWith('image/') ? (
                  <img src={att.url} alt={att.name} className="attachment-thumb" />
                ) : (
                  <span className="attachment-icon">📄</span>
                )}
                <div className="attachment-info">
                  <span className="attachment-name">{att.name}</span>
                  <span className="attachment-size">{formatFileSize(att.size)}</span>
                </div>
                <button 
                  type="button"
                  className="attachment-remove"
                  onClick={() => removeAttachment(att.id)}
                  aria-label={`Remove ${att.name}`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="form-actions">
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setShowMetadata(!showMetadata)}
          disabled={disabled}
        >
          {showMetadata ? 'Hide' : 'Show'} Metadata
        </button>
        <button
          type="submit"
          className="btn-primary"
          disabled={disabled || (!title.trim() && !description.trim())}
        >
          Log Event
        </button>
      </div>

      {showMetadata && (
        <div className="metadata-section">
          <h4>Additional Metadata (JSON)</h4>
          <textarea
            className="metadata-textarea"
            value={JSON.stringify(metadata, null, 2)}
            onChange={(e) => {
              try {
                setMetadata(JSON.parse(e.target.value));
              } catch {
                // Invalid JSON, keep previous
              }
            }}
            placeholder='{ "fieldId": "field-123", "workerId": "worker-456", "quantity": 10 }'
            rows={4}
            disabled={disabled}
          />
        </div>
      )}
    </form>
  );
}