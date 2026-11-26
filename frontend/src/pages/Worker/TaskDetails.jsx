import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import BackButton from '../../components/BackButton/BackButton';
import { useToast } from '../../components/feedback/ToastProvider';
import { useAuth } from '../../features/auth/useAuth';
import { tasksSlice } from '../../features/farmerDashboard/farmerDashboardSlices';
import SubmitForReviewModal from '../../features/tasks/SubmitForReviewModal';
import { useTask } from '../../features/tasks/hooks';
import './TaskDetails.css';

function getTaskStartLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location access is unavailable in this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
      }),
      (error) => {
        const message = error.code === 1
          ? 'Location permission was denied. Allow location access in your browser to start this task.'
          : error.code === 3
            ? 'Could not get your location in time. Please try starting the task again.'
            : 'Your location is unavailable. Check your device location settings and try again.';
        reject(new Error(message));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

function progressStatusText(progress, status) {
  if (status === 'completed') return 'Task completed';
  if (status === 'unfinished') return 'Unfinished — deadline passed';
  if (status === 'pending-review') return 'Submitted for farmer inspection';
  if (progress >= 100) return 'Work finished — ready to submit for inspection';
  if (progress >= 75) return 'Almost complete';
  if (progress >= 25) return 'Work in progress';
  if (progress > 0) return 'Just started';
  return status === 'in-progress' ? 'Started — progress not updated yet' : 'Not started';
}

export default function TaskDetails() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { task, loading, error, reload } = useTask(taskId, user?.id);
  const { mutationStatus, mutationError } = useSelector((state) => state.tasks);
  const [locating, setLocating] = useState(false);
  const busy = mutationStatus === 'saving' || locating;
  const [progress, setProgress] = useState(0);
  const [reviewOpen, setReviewOpen] = useState(false);

  async function respondToAssignment(accepted) {
    try {
      await dispatch(tasksSlice.respondToWorkerAssignment({ taskId, accepted })).unwrap();
      await reload();
      showToast(accepted ? 'Task accepted' : 'Task declined');
      if (!accepted) navigate('/worker/dashboard');
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Could not respond to this assignment', 'error');
    }
  }

  useEffect(() => {
    setProgress(Number(task?.progress) || 0);
  }, [task?.progress]);

  async function update(status, extra = {}) {
    try {
      // Status transitions must go through PATCH /tasks/:id/status — PUT
      // /tasks/:id is Farmer/Supervisor/Admin-only and returns 403 for
      // workers (E2E audit: "Start Task" never persisted for the worker).
      await dispatch(tasksSlice.setWorkerTaskStatus({
        taskId,
        status,
        progress: extra.progress,
        startLocation: extra.startLocation,
      })).unwrap();
      await reload();
      showToast('Task updated');
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Could not update the task', 'error');
    }
  }

  async function startTask() {
    setLocating(true);
    try {
      const startLocation = await getTaskStartLocation();
      await dispatch(tasksSlice.setWorkerTaskStatus({
        taskId,
        status: 'in-progress',
        startLocation,
      })).unwrap();
      await reload();
      showToast('Task started. Start time and location were recorded.');
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Could not start the task', 'error');
    } finally {
      setLocating(false);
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

      {(error || mutationError) && <div className="error-banner">{error || mutationError}</div>}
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
                {task.status === 'pending-review'
                  ? 'Awaiting inspection'
                  : task.status === 'unfinished'
                    ? 'Unfinished'
                    : String(task.status || 'pending').replace(/-/g, ' ')}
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
                    {task.blockingIssue.status === 'resolved' ? 'Confirm the fix' : 'View issue'}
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
              <p className="progress-text">
                {progress}% complete · {progressStatusText(progress, task.status)}
              </p>
              {(progress < 100 || Number(task.progress) < 100) && (
                <p className="muted">
                  Save progress at 100% before marking the task done. Tasks not submitted by the deadline become unfinished.
                </p>
              )}
            </div>
          )}
          {task.status !== 'in-progress' && (task.progress > 0 || task.status === 'unfinished') && (
            <p className="progress-text">
              Progress: {task.progress}% · {progressStatusText(task.progress, task.status)}
            </p>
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
            {task.status === 'pending' && (
              <p className="muted" style={{ flexBasis: '100%' }}>
                Starting the task records your location and start time for your farmer.
              </p>
            )}
            {task.acceptanceStatus === 'expired' && <p className="error-banner">This assignment expired. Your farmer may assign it to another worker.</p>}
            {task.status === 'pending' && (
              <button type="button" className="btn-primary" onClick={startTask} disabled={busy || task.acceptanceStatus === 'awaiting' || Boolean(task.blockingIssue)}>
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
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setReviewOpen(true)}
                  disabled={busy || Boolean(task.blockingIssue) || progress < 100 || Number(task.progress) < 100}
                >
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
