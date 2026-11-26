import { useEffect, useState } from 'react';
import './TaskCard.css';

function calculateTimeRemaining(deadline, deadlineTime, now) {
  if (!deadline) return null;

  const deadlineText = String(deadline);
  const dateOnly = deadlineText.match(/^\d{4}-\d{2}-\d{2}$/)?.[0];
  const dueAt = dateOnly
    ? new Date(`${dateOnly}T${deadlineTime || '23:59:59'}`)
    : new Date(deadlineText);
  const diff = dueAt.getTime() - now;
  if (!Number.isFinite(diff)) return 'Deadline unavailable';
  if (diff < 0) return 'Overdue';
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  if (days > 0) return `${days}d ${remainingHours}h remaining`;
  if (hours > 0) return `${hours}h remaining`;
  const minutes = Math.max(1, Math.ceil(diff / (1000 * 60)));
  return `${minutes}m remaining`;
}

function calculateAcceptanceRemaining(deadline, now) {
  const diff = new Date(deadline).getTime() - now;
  if (!Number.isFinite(diff)) return 'Response deadline unavailable';
  const seconds = Math.max(0, Math.ceil(diff / 1000));
  const minutes = Math.floor(seconds / 60);
  return `Accept or decline within ${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function TaskCard({ task, onStartTask, onViewDetails }) {
  const priority = task.priority || 'medium';
  const [now, setNow] = useState(() => Date.now());
  const awaitingAcceptance = task.acceptanceStatus === 'awaiting' && task.acceptanceDeadline;

  useEffect(() => {
    if (!task.deadline && !awaitingAcceptance) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), awaitingAcceptance ? 1000 : 60_000);
    return () => window.clearInterval(timer);
  }, [task.deadline, awaitingAcceptance]);

  return (
    <div className={`task-card ${task.status === 'completed' ? 'completed' : ''}`}>
      <div className="task-card-top">
        <div className="task-info">
          <div className="task-title-row">
            <h3>{task.title || task.taskName}</h3>
            {task.status !== 'pending-review'
              && !(task.status === 'completed' && task.completionReport?.decision === 'approved') && (
              <span className={`task-status-badge ${String(task.status || 'pending').toLowerCase()}`}>
                {task.status === 'unfinished' ? 'Unfinished' : String(task.status || 'pending').replace(/-/g, ' ')}
              </span>
            )}
            {task.status === 'pending-review' && <span className="review-badge">Waiting for farmer inspection</span>}
            {task.status === 'completed' && task.completionReport?.decision === 'approved' && (
              <span className="review-badge approved">Approved</span>
            )}
          </div>
          {task.blockingIssue && (
            <p className="task-hold-banner" role="status">
              <strong>On hold:</strong>{' '}
              {task.blockingIssue.status === 'resolved'
                ? `your farmer resolved “${task.blockingIssue.title}”. Confirm the fix in My Issues to continue.`
                : `issue “${task.blockingIssue.title}” is open. You can continue once it is resolved and you confirm it.`}
            </p>
          )}
          {task.status === 'in-progress' && task.completionReport?.decision === 'sent-back' && (
            <p className="review-sent-back">
              <strong>Sent back by farmer:</strong> {task.completionReport.reviewReason}
            </p>
          )}
          <p className="task-desc">
            {task.description || task.shortDesc || 'No description available.'}
          </p>
          {(task.detailedDescription || task.instructions) && (
            <div className="task-instructions">
              <strong>Instructions</strong>
              <p>{task.detailedDescription || task.instructions}</p>
            </div>
          )}
        </div>
        <div className="task-meta">
          <div className={`meta-item task-priority ${String(priority).toLowerCase()}`}>
            <span className="meta-label">Priority:</span>
            <span>{String(priority).charAt(0).toUpperCase() + String(priority).slice(1)}</span>
          </div>
          {awaitingAcceptance && (
            <div className="meta-item" role="status">
              <span>{calculateAcceptanceRemaining(task.acceptanceDeadline, now)}</span>
            </div>
          )}
          {task.fieldSize && (
            <div className="meta-item">
              <span className="meta-label">Field size:</span>
              <span>{task.fieldSize}</span>
            </div>
          )}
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
              <span>{calculateTimeRemaining(task.deadline, task.deadlineTime, now)}</span>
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
            <button
              className="btn-action btn-start-task"
              onClick={() => onStartTask?.(task.id)}
              disabled={Boolean(awaitingAcceptance) || Boolean(task.blockingIssue)}
            >
              {task.blockingIssue ? 'On hold' : awaitingAcceptance ? 'Awaiting response' : 'Start Task'}
            </button>
          )}
          {task.status === 'in-progress' && (
            <button className="btn-action btn-update-progress" onClick={() => onViewDetails?.(task.id)} disabled={Boolean(task.blockingIssue)}>
              {task.blockingIssue ? 'On hold' : 'Update Progress'}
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
