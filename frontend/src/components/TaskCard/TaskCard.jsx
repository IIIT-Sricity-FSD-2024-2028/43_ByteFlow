import './TaskCard.css';

function calculateTimeRemaining(deadline) {
  if (!deadline) return null;
  const diff = new Date(deadline) - new Date();
  if (diff < 0) return 'Overdue';
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  if (days > 0) return `${days}d ${remainingHours}h remaining`;
  if (hours > 0) return `${hours}h remaining`;
  return 'Due soon';
}

export default function TaskCard({ task, onStartTask, onMarkComplete, onViewDetails }) {
  const priority = task.priority || 'medium';

  return (
    <div className={`task-card ${task.status === 'completed' ? 'completed' : ''}`}>
      <div className="task-card-top">
        <div className="task-info">
          <div className="task-title-row">
            <h3>{task.title || task.taskName}</h3>
            {task.status === 'pending-review' && <span className="review-badge">Waiting for farmer inspection</span>}
            {task.status === 'completed' && task.completionReport?.decision === 'approved' && (
              <span className="review-badge approved">Approved</span>
            )}
          </div>
          {task.status === 'in-progress' && task.completionReport?.decision === 'sent-back' && (
            <p className="review-sent-back">
              <strong>Sent back by farmer:</strong> {task.completionReport.reviewReason}
            </p>
          )}
          <p className="task-desc">
            {task.description || task.detailedDescription || task.shortDesc || 'No description available.'}
          </p>
        </div>
        <div className="task-meta">
          {task.deadlineTime && (
            <div className="meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
              </svg>
              <span>Deadline: {task.deadlineTime}</span>
            </div>
          )}
          {task.deadline && (
            <div className="meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
              </svg>
              <span>{calculateTimeRemaining(task.deadline)}</span>
            </div>
          )}
          {task.location && (
            <div className="meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
              </svg>
              <span>{task.location}</span>
            </div>
          )}
        </div>
      </div>
      <div className="task-card-bottom">
        <div className="equipment-chips">
          {task.equipment?.length > 0
            ? task.equipment.map((eq, i) => <span key={i} className="chip">{eq}</span>)
            : <span className="chip">Manual</span>
          }
        </div>
        <div className="task-actions">
          {task.status === 'pending' && (
            <button className="btn-action btn-start-task" onClick={() => onStartTask?.(task.id)}>
              Start Task
            </button>
          )}
          {task.status === 'in-progress' && (
            <button className="btn-action btn-update-progress" onClick={() => onViewDetails?.(task.id)}>
              Update Progress
            </button>
          )}
          {task.status !== 'completed' && task.status !== 'pending-review' && (
            <button className="btn-action btn-mark-complete" onClick={() => onMarkComplete?.(task.id)}>
              Request Inspection
            </button>
          )}
          <button className="btn-action btn-view-details" onClick={() => onViewDetails?.(task.id)}>
            View Details
          </button>
        </div>
      </div>
    </div>
  );
}
