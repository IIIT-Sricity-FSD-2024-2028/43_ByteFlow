import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import { saveTask, setTaskStatus } from '../../features/tasks/api';
import { useTask } from '../../features/tasks/hooks';
import SubmitForReviewModal from '../../features/tasks/SubmitForReviewModal';

export default function TaskDetails() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { task, loading, error, reload } = useTask(taskId);
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const currentProgress = progress ?? task?.progress ?? (task?.status === 'completed' ? 100 : 0);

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

  async function saveProgress() {
    setBusy(true);
    try {
      await setTaskStatus(taskId, task?.status || 'in-progress', Number(currentProgress));
      await reload();
      showToast('Progress saved');
    } catch (err) {
      showToast(err?.message || 'Could not save progress', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitted() {
    setReviewOpen(false);
    showToast('Submitted — waiting for your farmer to review it');
    await reload();
  }

  // Locked while the farmer reviews it, and once it's done.
  const editable = task?.status !== 'completed' && task?.status !== 'pending-review';
  const report = task?.completionReport;

  return (
    <div className="page page-narrow">
      <div className="page-header">
        <BackButton onClick={() => navigate(-1)} />
        <h1>Task details</h1>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {loading && <div className="loading-state">Loading task…</div>}

      {task && (
        <div className="card">
          <div className="task-header">
            <h2>{task.title || task.taskName}</h2>
            <div className="badges">
              <span className={`priority-badge ${(task.priority || 'medium').toLowerCase()}`}>{task.priority || 'medium'}</span>
              <span className="badge badge-neutral">{task.status === 'pending-review' ? 'waiting for review' : task.status}</span>
            </div>
          </div>

          <p className="muted">
            {task.description || task.detailedDescription || task.shortDesc || 'No description provided.'}
          </p>

          <div className="info-grid" style={{ marginTop: 20 }}>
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

          <div className="section-block">
            <h3>Progress</h3>
            <div className="progress-bar-container">
              <div className="progress-bar" style={{ width: `${currentProgress}%` }} />
            </div>
            <p className="progress-text">{currentProgress}% complete</p>
            {editable && (
              <div className="progress-slider">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={currentProgress}
                  onChange={(event) => setProgress(Number(event.target.value))}
                />
                <span className="progress-value">{currentProgress}%</span>
                <button type="button" className="btn-secondary btn-small" onClick={saveProgress} disabled={busy}>
                  Save
                </button>
              </div>
            )}
          </div>

          {report && (
            <div className="section-block">
              <h3>Completion report</h3>
              {report.note && <p className="muted">“{report.note}”</p>}
              {report.photoUrl && (
                <a href={report.photoUrl} target="_blank" rel="noreferrer">
                  <img src={report.photoUrl} alt="Submitted work" style={{ maxWidth: '100%', maxHeight: 240, borderRadius: 8, marginTop: 8 }} />
                </a>
              )}
              {task.status === 'pending-review' && <p className="muted">Waiting for your farmer to review it.</p>}
              {report.decision === 'approved' && <p className="muted">Approved by your farmer.</p>}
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
            {editable && (
              <button type="button" className="btn-primary" onClick={() => setReviewOpen(true)} disabled={busy}>
                Submit for Review
              </button>
            )}
            {task.status === 'pending-review' && (
              <button type="button" className="btn-secondary" disabled>
                Waiting for review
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

      <SubmitForReviewModal
        task={reviewOpen ? task : null}
        onClose={() => setReviewOpen(false)}
        onSubmitted={handleSubmitted}
      />
    </div>
  );
}
