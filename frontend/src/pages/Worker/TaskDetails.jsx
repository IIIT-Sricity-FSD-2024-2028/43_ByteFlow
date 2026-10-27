import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import { setTaskStatus } from '../../features/tasks/api';
import { useTask } from '../../features/tasks/hooks';
import './TaskDetails.css';

export default function TaskDetails() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { task, loading, error, reload } = useTask(taskId);
  const [busy, setBusy] = useState(false);

  async function update(status, extra = {}) {
    setBusy(true);
    try {
      // Status transitions must go through PATCH /tasks/:id/status — PUT
      // /tasks/:id is Farmer/Supervisor/Admin-only and returns 403 for
      // workers (E2E audit: "Start Task" never persisted for the worker).
      await setTaskStatus(taskId, status, extra.progress);
      await reload();
      showToast('Task updated');
    } catch (err) {
      showToast(err?.message || 'Could not update the task', 'error');
    } finally {
      setBusy(false);
    }
  }

  const report = task?.completionReport;
  return (
    <div className="page page-narrow worker-task-details">
      <div className="page-header">
        <BackButton onClick={() => navigate(-1)} />
        <h1>Task details</h1>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {loading && <div className="loading-state">Loading task…</div>}

      {task && (
        <div className="task-details-card">
          <div className="task-header">
            <h2>{task.title || task.taskName}</h2>
            <div className="badges">
              <span className={`priority-badge ${String(task.priority || 'medium').toLowerCase()}`}>
                {String(task.priority || 'medium').toUpperCase()} PRIORITY
              </span>
              <span className="task-status-pill">
                {task.status === 'pending-review' ? 'Awaiting inspection' : String(task.status || 'pending').replace(/-/g, ' ')}
              </span>
            </div>
          </div>

          {(task.description || task.shortDesc || task.desc) && (
            <section className="task-description-block">
              <h3>Task description</h3>
              <p>{task.description || task.shortDesc || task.desc}</p>
            </section>
          )}
          {(task.detailedDescription || task.instructions) && (
            <section className="task-instructions-block">
              <h3>Detailed instructions</h3>
              <p>{task.detailedDescription || task.instructions}</p>
            </section>
          )}

          <div className="info-grid task-detail-grid">
            {task.fieldSize && (
              <div className="info-item">
                <span className="info-label">Field size</span>
                <span className="info-value">{task.fieldSize}</span>
              </div>
            )}
            <div className="info-item">
              <span className="info-label">Location</span>
              <span className="info-value">{task.location || task.field || '—'}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Deadline</span>
              <span className="info-value">{task.deadline || task.dueDate || '—'}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Time</span>
              <span className="info-value">{task.deadlineTime || '—'}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Duration</span>
              <span className="info-value">{task.duration || '—'}</span>
            </div>
          </div>

          <div className="section-block">
            <h3>Equipment</h3>
            <div className="equipment-chips">
              {Array.isArray(task.equipment) && task.equipment.length > 0 ? (
                task.equipment.map((item) => (
                  <span key={item} className="chip">
                    {item}
                  </span>
                ))
              ) : (
                <span className="chip">Manual</span>
              )}
            </div>
          </div>

          {report && (
            <div className="section-block">
              <h3>Inspection</h3>
              {report.note && <p className="muted">Your note: “{report.note}”</p>}
              {task.status === 'pending-review' && <p className="muted">Waiting for your farmer to inspect the work.</p>}
              {report.decision === 'approved' && (
                <p className="muted">
                  Inspected and approved by your farmer{report.reviewReason ? `: “${report.reviewReason}”` : '.'}
                </p>
              )}
              {report.decision === 'sent-back' && task.status !== 'pending-review' && (
                <div className="error-banner">Sent back by your farmer: {report.reviewReason}</div>
              )}
            </div>
          )}

          <div className="form-actions">
            {task.status === 'pending' && (
              <button type="button" className="btn-primary" onClick={() => update('in-progress')} disabled={busy}>
                Start Task
              </button>
            )}
            {task.status === 'pending-review' && (
              <button type="button" className="btn-secondary" disabled>
                Awaiting inspection
              </button>
            )}
            {task.status === 'completed' && (
              <button type="button" className="btn-secondary" disabled>
                Completed
              </button>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
