// Worker: tasks announced by their farmer appear live; the first to take one gets it.
import { useSelector } from 'react-redux';
import { claimTask, fetchWorkerBoard, selectTaskBoard } from './slices';
import { useTaskBoard } from './useTaskBoard';
import './taskBoard.css';

const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

export default function WorkerTaskBoard() {
  const dispatch = useTaskBoard((d) => d(fetchWorkerBoard()));
  const { openTasks, myClaims, ui } = useSelector(selectTaskBoard);

  return (
    <section className="tb-panel" aria-labelledby="tb-worker-title">
      <div className="tb-panel-head">
        <div>
          <h2 id="tb-worker-title">
            📣 Open tasks <span className="tb-count">{openTasks.items.length}</span>
          </h2>
          <p>New tasks from your farmer appear here as soon as they're announced. The first worker to take a task gets it.</p>
        </div>
      </div>

      {ui.notice && <div className="tb-notice">{ui.notice}</div>}
      {ui.error && (
        <div className="tb-error" role="alert">
          {ui.error}
        </div>
      )}
      {openTasks.status === 'loading' && <p className="tb-muted">Loading open tasks…</p>}
      {openTasks.status === 'error' && (
        <div className="tb-error" role="alert">
          {openTasks.error}{' '}
          <button type="button" className="tb-link" onClick={() => dispatch(fetchWorkerBoard())}>
            Retry
          </button>
        </div>
      )}
      {openTasks.status === 'ready' && ui.checkedIn === false && (
        <div className="tb-empty tb-empty-off">Check in to see and take tasks announced by your farmer.</div>
      )}
      {openTasks.status === 'ready' && ui.checkedIn !== false && !openTasks.items.length && (
        <div className="tb-empty">
          <span className="tb-pulse" aria-hidden="true" /> No open tasks right now. New ones appear here instantly.
        </div>
      )}

      <div className="tb-list" aria-live="polite">
        {openTasks.items.map((task) => {
          const busy = ui.busy === `claim:${task.id}`;
          return (
            <article key={task.id} className="tb-card tb-request">
              <div className="tb-card-main">
                <div className="tb-card-title">
                  <strong>{task.title}</strong>
                  <span className={`tb-priority tb-priority-${task.priority}`}>{task.priority}</span>
                  {task.tip?.amount > 0 && <span className="tb-pill tb-pill-good">+ ₹{Number(task.tip.amount).toLocaleString('en-IN')} tip</span>}
                </div>
                {task.description && <p className="tb-desc">{task.description}</p>}
                <div className="tb-meta">
                  {task.deadline && <span>Finish by {task.deadline}</span>}
                  {task.location && <span>{task.location}</span>}
                  <span>Announced {when(task.announcedAt)}</span>
                </div>
              </div>
              <button type="button" className="tb-btn tb-primary tb-take" disabled={Boolean(ui.busy)} onClick={() => dispatch(claimTask(task.id))}>
                {busy ? 'Taking…' : 'Take task'}
              </button>
            </article>
          );
        })}
      </div>

      {myClaims.items.length > 0 && (
        <>
          <h3 className="tb-subhead">Tasks you took</h3>
          <div className="tb-list">
            {myClaims.items.map((task) => (
              <article key={task.id} className="tb-card is-taken">
                <div className="tb-card-main">
                  <div className="tb-card-title">
                    <strong>{task.title}</strong>
                  </div>
                  <div className="tb-meta">
                    <span>Taken {when(task.claimedAt)}</span>
                    {task.deadline && <span>Finish by {task.deadline}</span>}
                  </div>
                </div>
                {task.tip?.amount > 0 && (
                  <span className="tb-pill tb-pill-good">
                    Tip ₹{Number(task.tip.amount).toLocaleString('en-IN')} · {task.tip.paid ? 'in a wage payment' : 'added to your next wage'}
                  </span>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
