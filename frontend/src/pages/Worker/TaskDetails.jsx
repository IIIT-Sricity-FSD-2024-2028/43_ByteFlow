import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import SubmitForReviewModal from '../../features/tasks/SubmitForReviewModal';
import { respondToTaskAssignment, setTaskStatus } from '../../features/tasks/api';
import { useTask } from '../../features/tasks/hooks';
import './TaskDetails.css';

export default function TaskDetails() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { task, loading, error, reload } = useTask(taskId);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [reviewOpen, setReviewOpen] = useState(false);

  async function respondToAssignment(accepted) {
    setBusy(true);
    try {
      await respondToTaskAssignment(taskId, accepted);
      showToast(accepted ? 'Task accepted' : 'Task declined');
      if (accepted) {
        await reload();
      } else {
        navigate('/worker/dashboard');
      }
    } catch (err) {
      showToast(err?.message || 'Could not respond to this assignment', 'error');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    setProgress(Number(task?.progress) || 0);
  }, [task?.progress]);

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

  function reportIssue() {
    const params = new URLSearchParams({
      taskId: String(task.id),
      taskTitle: task.title || task.taskName || '',
      location: task.location || task.field || '',
    });
    navigate(`/worker/issues/new?${params.toString()}`);
  }

  async function handleSubmitted() {
    setReviewOpen(false);
    showToast('Inspection requested — your farmer will check the work');
    await reload();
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

          {task.blockingIssue && (
            <div className="task-hold-panel" role="status">
              <strong>This task is on hold.</strong>{' '}
              {task.blockingIssue.status === 'resolved'
                ? `Your farmer resolved the issue “${task.blockingIssue.title}”. Check it and confirm the fix to continue.`
                : `You reported “${task.blockingIssue.title}”. You can continue after your farmer resolves it and you confirm the fix.`}
              <div>
                <button type="button" className="btn-primary btn-small" onClick={() => navigate('/worker/issues')}>
                  {task.blockingIssue.status === 'resolved' ? 'Confirm the fix in My Issues' : 'View in My Issues'}
                </button>
              </div>
            </div>
          )}

          {task.status === 'in-progress' && (
            <div className="section-block">
              <h3>Progress</h3>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                aria-label="Task progress"
              />
              <p className="progress-text">{progress}% complete</p>
            </div>
          )}
          {task.status !== 'in-progress' && task.progress > 0 && (
            <p className="progress-text">Progress: {task.progress}%</p>
          )}

          <div className="form-actions">
            {task.acceptanceStatus === 'awaiting' && (
              <>
                <p className="muted" style={{ flexBasis: '100%' }}>
                  Please accept or decline within 10 minutes. Response deadline: {new Date(task.acceptanceDeadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
                </p>
                <button type="button" className="btn-primary" onClick={() => respondToAssignment(true)} disabled={busy}>
                  Accept task
                </button>
                <button type="button" className="btn-secondary" onClick={() => respondToAssignment(false)} disabled={busy}>
                  Decline
                </button>
              </>
            )}
            {task.acceptanceStatus === 'accepted' && task.status === 'pending' && (
              <p className="muted" style={{ flexBasis: '100%' }}>
                You accepted this task. Start it when you are ready.
              </p>
            )}
            {task.acceptanceStatus === 'expired' && <p className="error-banner">This assignment expired. Your farmer may assign it to another worker.</p>}
            {task.status === 'pending' && (
              <button type="button" className="btn-primary" onClick={() => update('in-progress')} disabled={busy || task.acceptanceStatus === 'awaiting' || Boolean(task.blockingIssue)}>
                Start Task
              </button>
            )}
            {task.status === 'in-progress' && (
              <>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => update('in-progress', { progress })}
                  disabled={busy || Boolean(task.blockingIssue)}
                >
                  Save progress
                </button>
                <button type="button" className="btn-primary" onClick={() => setReviewOpen(true)} disabled={busy || Boolean(task.blockingIssue)}>
                  Mark as done
                </button>
              </>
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
            {task.status !== 'cancelled' && !task.blockingIssue && (
              <button type="button" className="btn-secondary" onClick={reportIssue}>
                Report an issue
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={() => navigate('/worker/issues')}>
              My Issues
            </button>
          </div>
        </div>
      )}

      <SubmitForReviewModal
        task={reviewOpen ? task : null}
        onClose={() => setReviewOpen(false)}
        onSubmitted={handleSubmitted}
      />
    </div>
  );
}
