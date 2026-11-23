// Building blocks shared by the farmer and supervisor crop-plan pages.
import { useNavigate } from 'react-router-dom';
import { diffActivities } from './logic/diff';
import { formatDate } from './logic/sowing';
import { EVENT_LABEL, STATUS_LABEL, STATUS_TONE, VERSION_KIND, money } from './labels';
import './cropPlanning.css';

export function PageShell({ title, subtitle, backTo, actions, children }) {
  const navigate = useNavigate();
  return (
    <div className="cp-page">
      <div className="cp-container">
        <header className="cp-header">
          {backTo && (
            <button type="button" className="cp-back" onClick={() => navigate(backTo)} aria-label="Back">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
          )}
          <div className="cp-header-text">
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions && <div className="cp-header-actions">{actions}</div>}
        </header>
        {children}
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  return <span className={`cp-badge cp-tone-${STATUS_TONE[status] || 'muted'}`}>{STATUS_LABEL[status] || status}</span>;
}

export function Loading({ text = 'Loading…' }) {
  return <div className="cp-state">{text}</div>;
}

export function ErrorBox({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="cp-error" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="cp-link" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function SourceLink({ source }) {
  if (!source?.url) return source?.title ? <span className="cp-source">Source: {source.title}</span> : null;
  return (
    <a className="cp-source" href={source.url} target="_blank" rel="noreferrer">
      Source: {source.title}
    </a>
  );
}

/** Warnings; with `reasons` and `onReason`, the ones that need a reason get a text box. */
export function WarningList({ warnings = [], reasons, onReason, readOnlyReasons }) {
  if (!warnings.length) return <p className="cp-muted">No warnings.</p>;
  return (
    <ul className="cp-warnings">
      {warnings.map((w) => (
        <li key={w.code} className={`cp-warning cp-warning-${w.level}`}>
          <div className="cp-warning-title">
            {w.level === 'warning' ? '⚠️' : 'ℹ️'} {w.title}
          </div>
          <div>{w.message}</div>
          {w.details?.length > 0 && (
            <ul className="cp-details">
              {w.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
          <SourceLink source={w.source} />
          {w.requiresReason && onReason && (
            <label className="cp-reason">
              <span>Your reason for continuing (sent to your supervisor)</span>
              <textarea
                rows={2}
                value={reasons?.[w.code] || ''}
                onChange={(e) => onReason(w.code, e.target.value)}
                placeholder="At least 5 characters"
              />
            </label>
          )}
          {w.requiresReason && readOnlyReasons && (
            <div className="cp-reason-given">
              Farmer's reason: {readOnlyReasons[w.code] ? `“${readOnlyReasons[w.code]}”` : <em>none given</em>}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The checks behind a plan: season, sowing date, rotation, soil, water, budget. */
export function AssessmentSummary({ assessment }) {
  if (!assessment) return null;
  const { seasons, season, seasonVerified, sowing, rotation, soil, water, budget, crop, place } = assessment;
  return (
    <div className="cp-grid">
      <section className="cp-card">
        <h3>Region and season</h3>
        <p>
          {place?.district ? `${place.district}, ` : ''}
          {place?.state || 'Location not set'}
        </p>
        <p>
          Season: <strong>{season || 'not chosen'}</strong>{' '}
          {season && (seasonVerified ? <span className="cp-tag cp-tone-good">regional calendar</span> : <span className="cp-tag cp-tone-warn">needs verification</span>)}
        </p>
        {seasons?.options?.map((o) =>
          o.season === season
            ? o.windows.map((w) => (
                <p key={`${w.start}-${w.end}`} className="cp-muted">
                  Sowing window {w.label}
                  {w.durationText ? ` · ${w.durationText}` : ''}
                  {w.waterRegime ? ` · ${w.waterRegime}` : ''} <SourceLink source={w.source} />
                </p>
              ))
            : null,
        )}
        {sowing && <p className={`cp-check cp-check-${sowing.status}`}>{sowing.message}</p>}
      </section>
      <section className="cp-card">
        <h3>Crop rotation</h3>
        <p>
          Previous crop: <strong>{rotation?.previous ? `${rotation.previous.cropName}${rotation.previous.family ? ` (${rotation.previous.family})` : ''}` : 'none recorded'}</strong>
        </p>
        <p>
          {crop?.name}: {crop?.family || 'family unknown'}
        </p>
        <p className={`cp-check cp-check-${rotation?.status}`}>
          {rotation?.status === 'caution' ? 'Same family grown recently' : rotation?.status === 'ok' ? 'Compatible rotation' : 'Cannot be checked'}
        </p>
        {rotation?.notes?.map((n) => (
          <p key={n} className="cp-muted">
            {n}
          </p>
        ))}
      </section>
      <section className="cp-card">
        <h3>Soil nutrients</h3>
        {soil?.status === 'unknown' ? (
          <p className="cp-check cp-check-unknown">Soil Nutrient Status Unknown</p>
        ) : (
          <>
            <p className="cp-muted">Soil test of {formatDate(soil?.testedOn)}</p>
            <table className="cp-mini">
              <tbody>
                {soil?.ratings?.map((r) => (
                  <tr key={r.parameter}>
                    <td>{r.label}</td>
                    <td>
                      {r.value} {r.unit}
                    </td>
                    <td>{r.rating || <span className="cp-muted">{r.note}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>
      <section className="cp-card">
        <h3>Water and budget</h3>
        <p>{water?.summary}</p>
        {budget ? (
          <>
            <p>
              Budget {money(budget.budget)} · Estimate {budget.estimate === null ? 'unavailable' : `about ${money(budget.estimate)}`}
            </p>
            {budget.difference !== null && (
              <p className={`cp-check cp-check-${budget.status === 'ok' ? 'within' : 'late'}`}>
                {budget.difference >= 0 ? `Surplus about ${money(budget.difference)}` : `Shortfall about ${money(-budget.difference)}`}
              </p>
            )}
            {budget.breakdown?.length > 0 && (
              <table className="cp-mini">
                <tbody>
                  {budget.breakdown.map((b) => (
                    <tr key={b.component}>
                      <td>{b.component}</td>
                      <td>{money(b.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="cp-muted">{budget.basis}</p>
          </>
        ) : (
          <p className="cp-muted">Enter area and budget to check costs.</p>
        )}
      </section>
    </div>
  );
}

const CELL_FIELDS = [
  ['title', 'Activity'],
  ['start', 'Start'],
  ['end', 'End'],
  ['resources', 'Resources'],
  ['estimatedCost', 'Est. cost'],
];

/**
 * The timeline. `editable` turns cells into inputs (supervisor "Edit and send").
 * `changed` = { activityId: [fields] } highlights what differs from the previous version.
 * `progress` + `onProgress` add the farmer's actual dates and costs.
 */
export function TimelineTable({ activities = [], editable, onChange, changed = {}, progress, onProgress, selectable, selected = [], onSelect }) {
  const update = (id, field, value) => onChange(activities.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
  const remove = (id) => onChange(activities.filter((a) => a.id !== id));
  const progressOf = (id) => progress?.find((p) => p.activityId === id);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="cp-table-wrap">
      <table className="cp-table">
        <thead>
          <tr>
            {selectable && <th aria-label="Select" />}
            {CELL_FIELDS.map(([, label]) => (
              <th key={label}>{label}</th>
            ))}
            {progress && <th>Actual</th>}
            {editable && <th aria-label="Remove" />}
          </tr>
        </thead>
        <tbody>
          {activities.map((a) => {
            const fields = changed[a.id] || [];
            const mark = (f) => (fields.includes(f) || fields.includes('added') ? 'cp-changed' : '');
            const p = progressOf(a.id);
            const overdue = progress && !p?.completedAt && a.end && a.end < today;
            return (
              <tr key={a.id} className={`${fields.includes('added') ? 'cp-row-added' : ''} ${p?.completedAt ? 'cp-row-done' : ''} ${overdue ? 'cp-row-overdue' : ''}`}>
                {selectable && (
                  <td>
                    <input type="checkbox" checked={selected.includes(a.id)} onChange={() => onSelect(a.id)} aria-label={`Select ${a.title}`} />
                  </td>
                )}
                <td className={mark('title')}>
                  {editable ? (
                    <input value={a.title} onChange={(e) => update(a.id, 'title', e.target.value)} aria-label="Activity title" />
                  ) : (
                    <>
                      <strong>{a.title}</strong>
                      <div className="cp-muted">{a.description}</div>
                      {a.actions?.length > 0 && <div className="cp-small">→ {a.actions.join(' · ')}</div>}
                      <div className="cp-basis">{a.basis}</div>
                    </>
                  )}
                  {editable && (
                    <textarea rows={2} value={a.description} onChange={(e) => update(a.id, 'description', e.target.value)} aria-label="Description" />
                  )}
                </td>
                <td className={mark('start')}>
                  {editable ? <input type="date" value={a.start || ''} onChange={(e) => update(a.id, 'start', e.target.value || null)} /> : formatDate(a.start)}
                </td>
                <td className={mark('end')}>
                  {editable ? <input type="date" value={a.end || ''} onChange={(e) => update(a.id, 'end', e.target.value || null)} /> : formatDate(a.end)}
                </td>
                <td className={mark('resources')}>
                  {editable ? (
                    <input
                      value={(a.resources || []).join(', ')}
                      onChange={(e) => update(a.id, 'resources', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
                      aria-label="Resources"
                    />
                  ) : (
                    (a.resources || []).join(', ') || '—'
                  )}
                </td>
                <td className={mark('estimatedCost')}>
                  {editable ? (
                    <input
                      type="number"
                      min="0"
                      value={a.estimatedCost ?? ''}
                      onChange={(e) => update(a.id, 'estimatedCost', e.target.value === '' ? null : Number(e.target.value))}
                      aria-label="Estimated cost"
                    />
                  ) : (
                    money(a.estimatedCost)
                  )}
                </td>
                {progress && (
                  <td>
                    {onProgress ? <ProgressCell activity={a} row={p} onSave={onProgress} /> : p?.completedAt ? `Done ${formatDate(p.actualEnd)}` : '—'}
                    {overdue && <div className="cp-overdue">Overdue</div>}
                  </td>
                )}
                {editable && (
                  <td>
                    <button type="button" className="cp-link cp-danger" onClick={() => remove(a.id)}>
                      Remove
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ProgressCell({ activity, row, onSave }) {
  const done = Boolean(row?.completedAt);
  return (
    <div className="cp-progress-cell">
      <label className="cp-inline">
        <input type="checkbox" checked={done} onChange={(e) => onSave(activity.id, { done: e.target.checked })} /> Done
      </label>
      <input
        type="date"
        defaultValue={row?.actualStart || ''}
        aria-label="Actual start"
        onBlur={(e) => e.target.value !== (row?.actualStart || '') && onSave(activity.id, { actualStart: e.target.value || null })}
      />
      <input
        type="number"
        min="0"
        placeholder="Actual ₹"
        defaultValue={row?.actualCost ?? ''}
        aria-label="Actual cost"
        onBlur={(e) => e.target.value !== String(row?.actualCost ?? '') && onSave(activity.id, { actualCost: e.target.value === '' ? null : Number(e.target.value) })}
      />
    </div>
  );
}

/** What changed between two versions, in words. */
export function VersionDiff({ before, after }) {
  if (!before || !after) return null;
  const diff = diffActivities(before.activities, after.activities);
  const show = (v) => (Array.isArray(v) ? v.join(', ') : v === null || v === undefined || v === '' ? '—' : String(v));
  return (
    <div className="cp-diff">
      <h4>
        Changes from v{before.versionNo} to v{after.versionNo}
      </h4>
      {!diff.length && <p className="cp-muted">No changes.</p>}
      <ul>
        {diff.map((d) => (
          <li key={d.id} className={`cp-diff-${d.change}`}>
            <strong>{d.title}</strong> — {d.change}
            {d.fields.map((f) => (
              <div key={f.field} className="cp-small">
                {f.label}: <del>{show(f.before)}</del> → <ins>{show(f.after)}</ins>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function VersionHistory({ versions = [], selectedId, onSelect }) {
  return (
    <ol className="cp-versions">
      {versions.map((v) => (
        <li key={v.id}>
          <button type="button" className={`cp-version ${v.id === selectedId ? 'is-selected' : ''}`} onClick={() => onSelect(v.id)}>
            v{v.versionNo} · {VERSION_KIND[v.kind] || v.kind} · {new Date(v.createdAt).toLocaleString('en-IN')}
          </button>
          {v.comment && <div className="cp-small">“{v.comment}”</div>}
        </li>
      ))}
    </ol>
  );
}

export function EventList({ events = [] }) {
  return (
    <ol className="cp-events">
      {events.map((e) => (
        <li key={e.id}>
          <span className="cp-muted">{new Date(e.createdAt).toLocaleString('en-IN')}</span> — {EVENT_LABEL[e.action] || e.action}
          {e.actorRole ? ` (${e.actorRole})` : ''}
          {e.message && <div className="cp-quote">“{e.message}”</div>}
          {e.activityIds?.length > 0 && <div className="cp-small">Activities: {e.activityIds.join(', ')}</div>}
        </li>
      ))}
    </ol>
  );
}

/** A short form in a modal: one text box and a confirm button. */
export function ReasonDialog({ title, label, confirmText, onCancel, onConfirm, busy, error, children }) {
  return (
    <div className="cp-modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <form
        className="cp-modal"
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(new FormData(e.currentTarget));
        }}
      >
        <h3>{title}</h3>
        {label && (
          <label className="cp-field">
            <span>{label}</span>
            <textarea name="message" rows={4} required minLength={5} />
          </label>
        )}
        {children}
        <ErrorBox message={error} />
        <div className="cp-actions">
          <button type="button" className="cp-btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="cp-btn cp-primary" disabled={busy}>
            {busy ? 'Saving…' : confirmText}
          </button>
        </div>
      </form>
    </div>
  );
}
