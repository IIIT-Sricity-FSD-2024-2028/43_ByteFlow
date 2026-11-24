// Farmer: tasks they announced (after creating them), who took each one, and a tip for that worker.
import { useSelector } from 'react-redux';
import { MAX_TIP, fetchFarmerBoard, selectTaskBoard, setTaskTip, uiActions } from './slices';
import { useTaskBoard } from './useTaskBoard';
import './taskBoard.css';

const when = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

function tipProblem(text) {
  if (text === '' || text === undefined) return 'Enter an amount from ₹0 to ₹5,000.';
  const value = Number(text);
  if (!Number.isFinite(value)) return 'Enter a number.';
  if (value < 0) return 'The tip cannot be less than ₹0.';
  if (value > MAX_TIP) return 'The tip cannot be more than ₹5,000.';
  if (Math.round(value * 100) !== value * 100) return 'Use at most 2 decimals.';
  return null;
}

function TipBox({ task, draft, busy, onDraft, onSave }) {
  const current = task.tip?.amount ?? 0;
  if (task.tip?.paid) {
    return (
      <div className="tb-tip tb-tip-paid">
        <span>
          Tip <strong>{rupees(current)}</strong> · added to a wage payment
        </span>
      </div>
    );
  }
  const text = draft ?? (current ? String(current) : '');
  const problem = draft !== undefined ? tipProblem(draft) : null;
  const changed = draft !== undefined && Number(draft) !== current;
  return (
    <div className="tb-tip">
      <label className="tb-tip-label" htmlFor={`tip-${task.id}`}>
        Tip for this task{' '}
        <span>
          (₹0 – ₹5,000,{' '}
          {task.claimedBy ? `added to ${task.claimedByName || 'the worker'}'s wage` : 'shown to workers now, paid to whoever takes it'})
        </span>
      </label>
      <div className="tb-tip-row">
        <span className="tb-rupee">₹</span>
        <input
          id={`tip-${task.id}`}
          type="number"
          inputMode="decimal"
          min="0"
          max={MAX_TIP}
          step="1"
          placeholder="0"
          value={text}
          onChange={(e) => onDraft(e.target.value)}
          aria-invalid={Boolean(problem)}
        />
        <button type="button" className="tb-btn tb-primary" disabled={busy || !changed || Boolean(problem)} onClick={() => onSave(Number(draft))}>
          {busy ? 'Saving…' : current ? 'Update tip' : 'Add tip'}
        </button>
        {current > 0 && draft === undefined && (
          <button type="button" className="tb-btn" disabled={busy} onClick={() => onSave(0)}>
            Remove
          </button>
        )}
      </div>
      {problem && <p className="tb-field-error">{problem}</p>}
      {current > 0 && !problem && (
        <p className="tb-small">
          Current tip {rupees(current)} · {task.claimedBy ? 'paid with the next wage payment.' : 'workers see it on the task board.'}
        </p>
      )}
    </div>
  );
}

export default function FarmerTaskBoard() {
  const dispatch = useTaskBoard((d) => d(fetchFarmerBoard()));
  const { farmerTasks, ui } = useSelector(selectTaskBoard);

  return (
    <section className="tb-panel" aria-labelledby="tb-farmer-title">
      <div className="tb-panel-head">
        <div>
          <h2 id="tb-farmer-title">📣 Announced tasks</h2>
          <p>
            Create a task without choosing a worker, then press <strong>📣 Announce to workers</strong> on it. Your checked-in workers see it and
            the first to take it gets it. You can add a tip right away; it goes to whoever takes the task.
          </p>
          {ui.checkedInWorkers === null ? (
            farmerTasks.status === 'ready' && (
              <p className="tb-presence is-off">
                <span className="tb-dot" aria-hidden="true" />
                The server did not say who is checked in. It may be running an older build: restart the backend.
              </p>
            )
          ) : (
            <p className={`tb-presence ${ui.checkedInWorkers.length ? 'is-on' : 'is-off'}`}>
              <span className="tb-dot" aria-hidden="true" />
              {ui.checkedInWorkers.length
                ? `${ui.checkedInWorkers.length} of ${ui.workerCount ?? '—'} workers checked in now: ${ui.checkedInWorkers.map((w) => w.name).join(', ')}`
                : 'No worker is checked in now. You can announce a task once at least one worker checks in.'}
            </p>
          )}
        </div>
      </div>

      {ui.notice && <div className="tb-notice">{ui.notice}</div>}
      {ui.error && (
        <div className="tb-error" role="alert">
          {ui.error}
        </div>
      )}

      {farmerTasks.status === 'loading' && <p className="tb-muted">Loading the task board…</p>}
      {farmerTasks.status === 'error' && (
        <div className="tb-error" role="alert">
          {farmerTasks.error}{' '}
          <button type="button" className="tb-link" onClick={() => dispatch(fetchFarmerBoard())}>
            Retry
          </button>
        </div>
      )}
      {farmerTasks.status === 'ready' && !farmerTasks.items.length && <p className="tb-muted">No announced tasks yet.</p>}

      <div className="tb-list">
        {farmerTasks.items.map((task) => (
          <article key={task.id} className={`tb-card ${task.claimedBy ? 'is-taken' : 'is-open'}`}>
            <div className="tb-card-main">
              <div className="tb-card-title">
                <strong>{task.title}</strong>
                <span className={`tb-priority tb-priority-${task.priority}`}>{task.priority}</span>
              </div>
              <div className="tb-meta">
                {task.deadline && <span>Finish by {task.deadline}</span>}
                {task.location && <span>{task.location}</span>}
                <span>Announced {when(task.announcedAt)}</span>
              </div>
            </div>
            <div className="tb-card-status">
              {task.status === 'cancelled' ? (
                <span className="tb-pill tb-pill-muted">Cancelled</span>
              ) : task.claimedBy ? (
                <span className="tb-pill tb-pill-good">
                  Taken by {task.claimedByName || `worker #${task.claimedBy}`} · {when(task.claimedAt)}
                </span>
              ) : (
                <span className="tb-pill tb-pill-wait">
                  <span className="tb-pulse" aria-hidden="true" /> Waiting for a worker
                </span>
              )}
            </div>
            {task.status !== 'cancelled' && (
              <TipBox
                task={task}
                draft={ui.tipDrafts[task.id]}
                busy={ui.busy === `tip:${task.id}`}
                onDraft={(value) => dispatch(uiActions.setTipDraft({ id: task.id, value }))}
                onSave={(amount) => dispatch(setTaskTip({ id: task.id, amount }))}
              />
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
