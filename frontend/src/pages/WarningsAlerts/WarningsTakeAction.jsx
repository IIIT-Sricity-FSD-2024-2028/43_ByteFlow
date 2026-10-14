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
    actions: [
      'Secure loose farm equipment and materials',
      'Clear drainage systems',
      'Delay fertilizer application',
      'Inspect crop covers and protective structures',
      'Move livestock to higher ground',
      'Stock emergency supplies',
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
    actions: [
      'Secure greenhouse structures',
      'Tie down loose tarps and covers',
      'Check tree branches near crops',
      'Prepare windbreaks',
      'Move lightweight equipment indoors',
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
    actions: [
      'Contact suppliers for Urea order',
      'Check alternative fertilizer availability',
      'Review application schedule',
      'Compare supplier prices',
      'Assess current crop nutrient needs',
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
    actions: [
      'Prepare harvesting equipment',
      'Arrange labor for harvest',
      'Check weather forecast',
      'Prepare storage facilities',
      'Coordinate with buyers',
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
    actions: [
      'Check irrigation system status',
      'Assign worker to irrigation duty',
      'Verify water source availability',
      'Monitor soil moisture levels',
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
    actions: [
      'Contact suppliers for DAP order',
      'Check alternative fertilizer availability',
      'Review application schedule',
      'Assess current crop nutrient needs',
      'Compare supplier prices',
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
    actions: [
      'Contact pending workers',
      'Verify attendance records',
      'Follow up with supervisors',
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
    actions: [
      'Review leave requests',
      'Check staffing requirements',
      'Approve or reject requests',
      'Notify workers of decision',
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
    actions: [
      'Contact supervisor for update',
      'Prepare field for inspection',
      'Review previous inspection notes',
    ],
  },
];

export default function WarningsTakeAction({ onNavigate, warningId }) {
  const [warning, setWarning] = useState(null);
  const [selectedActions, setSelectedActions] = useState([]);
  const [status, setStatus] = useState('in-progress');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState('');
  const [errors, setErrors] = useState({});
  const [showSuccess, setShowSuccess] = useState(false);

  const warningData = useMemo(() => {
    return FALLBACK_WARNINGS.find(w => w.id === parseInt(warningId, 10)) || FALLBACK_WARNINGS[0];
  }, [warningId]);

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