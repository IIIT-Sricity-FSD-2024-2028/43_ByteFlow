// Building blocks shared by the farmer and supervisor crop-plan pages.
import { Link, useNavigate } from 'react-router-dom';
import { diffActivities } from './logic/diff';
import { addDays, formatDate, isIsoDate, todayIst } from './logic/sowing';
import { EVENT_LABEL, STATUS_LABEL, STATUS_TONE, VERSION_KIND, cropIcon, money } from './labels';
import './cropPlanning.css';

const GENERAL_ACTIVITY_BASIS = 'General scheduling guidance (not from a crop-specific source); your supervisor reviews it.';

export function CropWorkspaceTabs({ active }) {
  return (
    <nav className="cp-embed cp-workspace-tabs" aria-label="Crop workspace">
      <Link
        to="/farmer/crops"
        className={`cp-workspace-tab${active === 'records' ? ' is-active' : ''}`}
        aria-current={active === 'records' ? 'page' : undefined}
      >
        Crop records
      </Link>
      <Link
        to="/farmer/crop-plans"
        className={`cp-workspace-tab${active === 'plans' ? ' is-active' : ''}`}
        aria-current={active === 'plans' ? 'page' : undefined}
      >
        Crop plans
      </Link>
    </nav>
  );
}

export function PageShell({ title, subtitle, backTo, actions, icon = '🌱', children }) {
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
          <div className="cp-header-icon" aria-hidden="true">
            {icon}
          </div>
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
export function AssessmentSummary({ assessment, sowingDate }) {
  if (!assessment) return null;
  const { season, seasonVerified, sowing, rotation, soil, water, budget, crop, place } = assessment;
  return (
    <section className="cp-card cp-assessment" aria-labelledby="farm-checks-title">
      <header className="cp-assessment-header">
        <div>
          <h2 id="farm-checks-title">Farm checks</h2>
          <p className="cp-muted">Review the growing conditions and resources considered for this crop.</p>
        </div>
        <span className="cp-assessment-count">4 areas checked</span>
      </header>
      <div className="cp-assessment-grid">
        <section className="cp-assessment-item">
          <div className="cp-assessment-item-heading">
            <span className="cp-assessment-index">01</span>
            <h3>Location and season</h3>
          </div>
          <div className="cp-assessment-place">
            <svg aria-hidden="true" viewBox="0 0 20 20">
              <path d="M16 8.3c0 4.2-6 9.2-6 9.2S4 12.5 4 8.3a6 6 0 1 1 12 0Z" />
              <circle cx="10" cy="8" r="2" />
            </svg>
            <span>{[place?.district, place?.state].filter(Boolean).join(', ') || 'Location not set'}</span>
          </div>
          <div className="cp-assessment-season">
            <div>
              <span className="cp-assessment-field-label">Growing season</span>
              <strong>{season || 'Not set'}</strong>
            </div>
            {season && (
              <span className={`cp-tag ${seasonVerified ? 'cp-tone-good' : 'cp-tone-warn'}`}>
                {seasonVerified ? 'Calendar verified' : 'Needs verification'}
              </span>
            )}
          </div>
          <div className="cp-assessment-sowing-date">
            <span className="cp-assessment-field-label">Chosen sowing date</span>
            <strong>{formatDate(sowingDate)}</strong>
          </div>
          {sowing && <p className={`cp-check cp-check-${sowing.status}`}>{sowing.message}</p>}
        </section>
        <section className="cp-assessment-item">
          <div className="cp-assessment-item-heading">
            <span className="cp-assessment-index">02</span>
            <h3>Crop rotation</h3>
          </div>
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
        <section className="cp-assessment-item">
          <div className="cp-assessment-item-heading">
            <span className="cp-assessment-index">03</span>
            <h3>Soil nutrients</h3>
          </div>
          {soil?.status === 'unknown' ? (
            <p className="cp-check cp-check-unknown">Soil Nutrient Status Unknown</p>
          ) : (
            <>
              {soil?.source === 'location' ? (
                <p className="cp-muted">
                  Estimated for your farm's location <span className="cp-tag cp-tone-info">soil map</span>
                </p>
              ) : (
                <p className="cp-muted">Soil test of {formatDate(soil?.testedOn)}</p>
              )}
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
              {soil?.source === 'location' && (
                <p className="cp-small" style={{ marginTop: 6 }}>
                  Total nitrogen {soil.estimate?.totalNitrogen ?? '—'} g/kg (not rated: soil tests report available nitrogen).{' '}
                  <SourceLink source={{ title: soil.estimate?.sourceTitle, url: soil.estimate?.sourceUrl }} />
                </p>
              )}
            </>
          )}
          {assessment.nutrients && assessment.nutrients.status !== 'unknown' && (
            <p className={`cp-check cp-check-${assessment.nutrients.status === 'drain' ? 'late' : 'within'}`}>{assessment.nutrients.summary}</p>
          )}
        </section>
        <section className="cp-assessment-item">
          <div className="cp-assessment-item-heading">
            <span className="cp-assessment-index">04</span>
            <h3>Water and budget</h3>
          </div>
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
    </section>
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
export function TimelineTable({ activities = [], editable, onChange, changed = {}, progress, onProgress, completionOnly = false, cancelled = false, selectable, selected = [], onSelect }) {
  const update = (id, field, value) => onChange(activities.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
  const remove = (id) => onChange(activities.filter((a) => a.id !== id));
  const progressOf = (id) => progress?.find((p) => p.activityId === id);
  const today = todayIst();
  // The edit form keeps the tasks in one chain: a start cannot fall on or
  // before the previous end, and an end cannot fall on or after the next start.
  const boundsOf = (activity, index) => {
    const prev = activities[index - 1];
    const next = activities[index + 1];
    const previousEnd = isIsoDate(prev?.end) ? prev.end : isIsoDate(prev?.start) ? prev.start : null;
    return {
      minStart: previousEnd ? addDays(previousEnd, 1) : undefined,
      maxStart: isIsoDate(activity.end) ? activity.end : undefined,
      minEnd: isIsoDate(activity.start) ? activity.start : undefined,
      maxEnd: isIsoDate(next?.start) ? addDays(next.start, -1) : undefined,
    };
  };
  const clamp = (value, min, max) => {
    if (!value) return value;
    if (min && value < min) return min;
    if (max && value > max) return max;
    return value;
  };
  return (
    <div className={`cp-table-wrap${completionOnly ? ' cp-timeline-spaced' : ''}`}>
      <table className="cp-table">
        <thead>
          <tr>
            {selectable && <th aria-label="Select" />}
            {CELL_FIELDS.map(([, label]) => (
              <th key={label}>{label}</th>
            ))}
            {progress && <th>{completionOnly ? 'Done' : 'Actual'}</th>}
            {editable && <th aria-label="Remove" />}
          </tr>
        </thead>
        <tbody>
          {activities.map((a, index) => {
            const fields = changed[a.id] || [];
            const mark = (f) => (fields.includes(f) || fields.includes('added') ? 'cp-changed' : '');
            const p = progressOf(a.id);
            const overdue = !cancelled && progress && !p?.completedAt && a.end && a.end < today;
            const { minStart, maxStart, minEnd, maxEnd } = boundsOf(a, index);
            const tooEarly = Boolean(onProgress && !p?.completedAt && a.start && today < a.start);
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
                      {a.basis && a.basis !== GENERAL_ACTIVITY_BASIS && <div className="cp-basis">{a.basis}</div>}
                    </>
                  )}
                  {editable && (
                    <textarea rows={2} value={a.description} onChange={(e) => update(a.id, 'description', e.target.value)} aria-label="Description" />
                  )}
                </td>
                <td className={mark('start')}>
                  {editable ? (
                    <input
                      type="date"
                      value={a.start || ''}
                      min={minStart}
                      max={maxStart}
                      onChange={(e) => update(a.id, 'start', e.target.value ? clamp(e.target.value, minStart, maxStart) : null)}
                      aria-label={`Start date of ${a.title}`}
                    />
                  ) : (
                    formatDate(a.start)
                  )}
                </td>
                <td className={mark('end')}>
                  {editable ? (
                    <input
                      type="date"
                      value={a.end || ''}
                      min={minEnd}
                      max={maxEnd}
                      onChange={(e) => update(a.id, 'end', e.target.value ? clamp(e.target.value, minEnd, maxEnd) : null)}
                      aria-label={`End date of ${a.title}`}
                    />
                  ) : (
                    formatDate(a.end)
                  )}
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
                    {completionOnly ? (
                      cancelled && !p?.completedAt ? (
                        <span className="cp-muted">Cancelled</span>
                      ) : (
                        <ProgressCell activity={a} row={p} onSave={onProgress} disabled={cancelled || tooEarly || !onProgress} completionOnly />
                      )
                    ) : onProgress ? (
                      <ProgressCell activity={a} row={p} onSave={onProgress} disabled={tooEarly} />
                    ) : p?.completedAt ? (
                      `Done ${formatDate(p.actualEnd)}`
                    ) : (
                      '—'
                    )}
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

function ProgressCell({ activity, row, onSave, disabled, completionOnly }) {
  const done = Boolean(row?.completedAt);
  if (completionOnly) {
    return (
      <div className="cp-progress-cell cp-progress-checkbox-only">
        <input
          type="checkbox"
          checked={done}
          disabled={disabled}
          title={disabled ? `Available from ${formatDate(activity.start)}` : undefined}
          aria-label={`Mark ${activity.title} as completed`}
          onChange={onSave ? (e) => onSave(activity.id, { done: e.target.checked }) : undefined}
        />
      </div>
    );
  }

  const today = todayIst();
  const allotted = isIsoDate(activity.start) ? activity.start : null;
  const notYet = Boolean(allotted && today < allotted);
  const unavailable = disabled || notYet;
  return (
    <div className="cp-progress-cell">
      <label className="cp-inline" title={unavailable ? `Allotted for ${formatDate(allotted)}` : undefined}>
        <input
          type="checkbox"
          checked={done}
          disabled={unavailable}
          onChange={(e) => onSave(activity.id, { done: e.target.checked })}
        />{' '}
        Done
      </label>
      {done && row?.actualEnd && <span className="cp-small">Completed {formatDate(row.actualEnd)}</span>}
      <input
        type="date"
        defaultValue={row?.actualStart || ''}
        aria-label="Actual start"
        min={allotted || undefined}
        max={today}
        disabled={unavailable}
        onBlur={(e) => {
          const value = e.target.value || null;
          if (value && allotted && value < allotted) return;
          if (value !== (row?.actualStart || '')) onSave(activity.id, { actualStart: value });
        }}
      />
      <input
        type="number"
        min="0"
        placeholder="Actual ₹"
        defaultValue={row?.actualCost ?? ''}
        aria-label="Actual cost"
        disabled={unavailable}
        onBlur={(e) => e.target.value !== String(row?.actualCost ?? '') && onSave(activity.id, { actualCost: e.target.value === '' ? null : Number(e.target.value) })}
      />
      {notYet && <div className="cp-small">Allotted for {formatDate(allotted)}</div>}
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
export function ReasonDialog({ title, label, confirmText, onCancel, onConfirm, busy, error, children, messageValue, onMessageChange }) {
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
            <textarea
              name="message"
              rows={4}
              required
              minLength={5}
              {...(messageValue !== undefined ? { value: messageValue, onChange: onMessageChange } : {})}
            />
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

/**
 * Crop name: type to search, pick from the list. Search text and open state
 * live in the Redux ui slice like the rest of the wizard.
 */
export function CropPicker({ crops, value, onChange, query, open, index, setUi, loading }) {
  const selected = crops.find((c) => c.id === value);
  const q = query.trim().toLowerCase();
  // Names starting with the text first, then names containing it, then local names (aliases).
  const rank = (c) => {
    const name = c.name.toLowerCase();
    if (name.startsWith(q) || name.split(/[\s(]+/).some((w) => w.startsWith(q))) return 0;
    if (name.includes(q)) return 1;
    return (c.aliases || []).some((a) => a.toLowerCase().includes(q)) ? 2 : 3;
  };
  const matches = q
    ? crops
        .map((c) => [c, rank(c)])
        .filter(([, r]) => r < 3)
        .sort((x, y) => x[1] - y[1] || x[0].name.localeCompare(y[0].name))
        .map(([c]) => c)
    : crops;
  const choose = (crop) => {
    onChange(crop.id);
    setUi({ pickerOpen: false, search: '', pickerIndex: 0 });
  };
  const onKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setUi({ pickerOpen: true, pickerIndex: Math.max(0, Math.min(matches.length - 1, index + step)) });
    } else if (e.key === 'Enter' && open && matches[index]) {
      e.preventDefault();
      choose(matches[index]);
    } else if (e.key === 'Escape') {
      setUi({ pickerOpen: false, search: '' });
    }
  };
  return (
    <div className="cp-picker">
      <div className="cp-picker-input">
        <span className="cp-picker-icon" aria-hidden="true">
          {selected && !open ? cropIcon(selected.id) : '🔍'}
        </span>
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls="cp-crop-list"
          aria-autocomplete="list"
          placeholder={loading ? 'Loading crops…' : 'Search a crop, e.g. paddy, wheat, tomato'}
          value={open ? query : selected?.name || ''}
          onFocus={() => setUi({ pickerOpen: true, pickerIndex: 0 })}
          onBlur={() => setUi({ pickerOpen: false, search: '' })}
          onChange={(e) => setUi({ search: e.target.value, pickerOpen: true, pickerIndex: 0 })}
          onKeyDown={onKey}
        />
        <span className="cp-picker-caret" aria-hidden="true">
          ▾
        </span>
      </div>
      {open && (
        <ul id="cp-crop-list" className="cp-picker-list" role="listbox">
          {!matches.length && <li className="cp-picker-empty">No crop matches “{query}”.</li>}
          {matches.map((c, i) => {
            const extra = (c.aliases || []).filter((a) => !c.name.toLowerCase().includes(a.toLowerCase())).slice(0, 2);
            return (
              <li
                key={c.id}
                role="option"
                aria-selected={c.id === value}
                className={`${i === index ? 'is-active' : ''} ${c.id === value ? 'is-selected' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(c);
                }}
              >
                <span className="cp-picker-icon" aria-hidden="true">
                  {cropIcon(c.id)}
                </span>
                <span>
                  <strong>{c.name}</strong>
                  {extra.length > 0 && <span className="cp-small"> · {extra.join(', ')}</span>}
                </span>
                {c.nitrogenFixing && <span className="cp-tag cp-tone-good">legume</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Low soil + a crop that is not a legume: legumes to grow instead (same date),
 * and, if the farmer keeps this crop, legumes to grow after it.
 */
export function SoilAdvice({ assessment, onPick, cropName }) {
  const nutrients = assessment?.nutrients;
  const options = assessment?.soilAlternatives;
  if (!nutrients || nutrients.status !== 'drain' || !options) return null;
  const warning = assessment.warnings?.find((w) => w.code === 'SOIL_NUTRIENT_DRAIN');
  const next = options.next;
  return (
    <section className="cp-advice" role="region" aria-label="Soil advice">
      <div className="cp-advice-head">
        <span className="cp-advice-icon" aria-hidden="true">
          ⚠️
        </span>
        <div>
          <h3>{warning?.title || 'This crop uses up soil nutrients'}</h3>
          <p>{warning?.message}</p>
          <SourceLink source={warning?.source} />
        </div>
      </div>
      <div className="cp-advice-block">
        <h4>Grow a legume instead (same sowing date)</h4>
        {options.instead.length ? (
          <div className="cp-chips">
            {options.instead.map((c) =>
              onPick ? (
                <button key={c.id} type="button" className="cp-chip" onClick={() => onPick(c.id)}>
                  <span aria-hidden="true">{cropIcon(c.id)}</span> {c.name}
                  <span className="cp-small">{c.season}</span>
                </button>
              ) : (
                <span key={c.id} className="cp-chip">
                  <span aria-hidden="true">{cropIcon(c.id)}</span> {c.name}
                  <span className="cp-small">{c.season}</span>
                </span>
              ),
            )}
          </div>
        ) : (
          <p className="cp-muted">No legume in the crop calendar can be sown on this date.</p>
        )}
      </div>
      <div className="cp-advice-block">
        <h4>If you continue with {cropName || 'this crop'}, grow one of these next</h4>
        <p className="cp-small">
          Legumes put nitrogen back. Windows start after {next.after ? formatDate(next.after) : '—'} ({next.afterBasis}).
        </p>
        {next.crops.length ? (
          <ol className="cp-next">
            {next.crops.map((c) => (
              <li key={c.id}>
                <span aria-hidden="true">{cropIcon(c.id)}</span>
                <strong>{c.name}</strong>
                <span className="cp-muted">
                  {c.season} · sow {formatDate(c.start)} – {formatDate(c.end)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="cp-muted">No legume window opens within a year after that date.</p>
        )}
      </div>
    </section>
  );
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const pad2 = (n) => String(n).padStart(2, '0');
const monthOf = (iso) => iso.slice(0, 7);
function monthsBetween(start, end) {
  const out = [];
  let [y, m] = start.split('-').map(Number);
  const [ey, em] = end.split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${pad2(m)}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

/**
 * Sowing date calendar. Only the months of one window occurrence (the
 * upcoming one) are shown, and only days inside the window can be picked,
 * so no other year can be chosen. The shown month lives in the Redux ui slice.
 */
export function SowingCalendar({ start, end, value, onChange, month, setMonth, today }) {
  if (!start || !end) return null;
  const months = monthsBetween(start, end);
  const shown = months.includes(month) ? month : value && value >= start && value <= end ? monthOf(value) : months[0];
  const at = months.indexOf(shown);
  const [y, m] = shown.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday first
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => `${shown}-${pad2(i + 1)}`)];
  while (cells.length % 7) cells.push(null);

  return (
    <div className="cp-cal" role="group" aria-label="Choose the sowing date">
      <div className="cp-cal-head">
        <button type="button" className="cp-cal-nav" onClick={() => setMonth(months[at - 1])} disabled={at <= 0} aria-label="Previous month">
          ‹
        </button>
        <strong>
          {MONTH_NAMES[m - 1]} {y}
        </strong>
        <button
          type="button"
          className="cp-cal-nav"
          onClick={() => setMonth(months[at + 1])}
          disabled={at >= months.length - 1}
          aria-label="Next month"
        >
          ›
        </button>
      </div>
      <div className="cp-cal-grid">
        {WEEKDAYS.map((d) => (
          <span key={d} className="cp-cal-dow">
            {d}
          </span>
        ))}
        {cells.map((iso, i) =>
          iso ? (
            <button
              key={iso}
              type="button"
              className={`cp-cal-day ${iso === value ? 'is-selected' : ''} ${iso === today ? 'is-today' : ''}`}
              disabled={iso < start || iso > end}
              aria-pressed={iso === value}
              aria-label={formatDate(iso)}
              onClick={() => onChange(iso)}
            >
              {Number(iso.slice(8))}
            </button>
          ) : (
            <span key={`blank-${i}`} />
          ),
        )}
      </div>
      <div className="cp-cal-foot">
        Sowing window {formatDate(start)} – {formatDate(end)}. Other dates can't be chosen.
      </div>
    </div>
  );
}
