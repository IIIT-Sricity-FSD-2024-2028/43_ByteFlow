import BackButton from '../../components/BackButton/BackButton';
import './ViewDetails.css';

export default function ViewDetails({ taskId, onBack }) {
  return (
    <div className="page">
      <div className="page-header">
        <BackButton onClick={onBack} />
        <h1>Task Details</h1>
      </div>
      <div className="card">
        <div className="task-header">
          <h2>Task #{taskId}</h2>
        </div>
        <p className="task-desc">Task details will show when connected to backend.</p>
        <div className="info-grid">
          <div className="info-item">
            <span className="info-label">Deadline</span>
            <span className="info-value">--</span>
          </div>
          <div className="info-item">
            <span className="info-label">Assigned By</span>
            <span className="info-value">--</span>
          </div>
          <div className="info-item">
            <span className="info-label">Estimated Hours</span>
            <span className="info-value">--</span>
          </div>
        </div>
        <div className="section-block">
          <h3>Equipment Required</h3>
          <div className="equipment-chips">
            <span className="chip">Manual</span>
          </div>
        </div>
        <div className="section-block">
          <h3>Progress</h3>
          <div className="progress-bar-container">
            <div className="progress-bar" style={{ width: '0%' }} />
          </div>
          <span className="progress-text">0% complete</span>
        </div>
        <div className="form-actions">
          <button className="btn-secondary" onClick={onBack}>Back to Dashboard</button>
        </div>
      </div>
    </div>
  );
}
