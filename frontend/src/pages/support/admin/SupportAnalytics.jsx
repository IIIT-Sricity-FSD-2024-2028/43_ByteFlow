import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import useSupportQuery from '../components/useSupportQuery';
import SupportMetrics from '../components/SupportMetrics';
import EmptyState from '../components/EmptyState';
import { PRIORITY_META, STATUS_META, formatDateTime, normalizeList } from '../components/formatters';
import AdminTabs from './AdminTabs';
import AdminBanner from './AdminBanner';
import { reportLimits } from '../../../utils/dateLimits';
import { daysAgoInput, endOfDayIso, formatMinutes, formatNumber, percent, startOfDayIso, toDateInput } from './adminHelpers';
import styles from './adminSupport.module.css';

const RANGE_PRESETS = [
  { key: '7', label: 'Last 7 days', days: 7 },
  { key: '30', label: 'Last 30 days', days: 30 },
  { key: '90', label: 'Last 90 days', days: 90 },
];

const STATUS_ORDER = Object.keys(STATUS_META);
const PRIORITY_ORDER = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];

/**
 * SupportAnalytics — GET /admin/support/analytics?from&to and
 * GET /admin/support/feedback.
 *
 * The analytics endpoint returns in-range aggregates only (no per-day time
 * series), so this page renders distribution bars and says so instead of
 * inventing a trend line. Every number below is a server value.
 */
export default function SupportAnalytics() {
  const [preset, setPreset] = useState('30');
  const [from, setFrom] = useState(daysAgoInput(30));
  const [to, setTo] = useState(toDateInput());
  const [applied, setApplied] = useState({ from: daysAgoInput(30), to: toDateInput() });
  const [rangeError, setRangeError] = useState('');

  const rangeKey = `${applied.from}|${applied.to}`;

  const analyticsQuery = useSupportQuery(
    () =>
      api.getSupportAdminAnalytics({
        from: startOfDayIso(applied.from),
        to: endOfDayIso(applied.to),
      }),
    [rangeKey],
  );

  const feedbackQuery = useSupportQuery(() => api.getSupportFeedback(), []);

  const data = analyticsQuery.data || {};
  const totals = data.totals || {};
  const byStatus = data.byStatus || {};
  const byPriority = data.byPriority || {};
  const byCategory = data.byCategory || {};
  const satisfaction = data.satisfaction || {};

  const feedback = feedbackQuery.data || {};
  const distribution = feedback.distribution || {};
  const recentFeedback = normalizeList(feedback.recent, ['items']).slice(0, 10);

  const created = Number(totals.created) || 0;
  const resolved = Number(totals.resolved) || 0;
  const rangeIsEmpty = !analyticsQuery.loading && created === 0;

  const firstLoad = analyticsQuery.loading && !analyticsQuery.data;
  const failed = Boolean(analyticsQuery.error) && !analyticsQuery.data;

  const metrics = [
    { key: 'created', label: 'Tickets created', value: formatNumber(created), sub: 'In the selected range' },
    { key: 'resolved', label: 'Tickets resolved', value: formatNumber(resolved), sub: 'Resolved in the range', tone: 'success' },
    {
      key: 'first',
      label: 'Avg first response',
      value: formatMinutes(totals.avgFirstResponseMinutes),
      sub: totals.avgFirstResponseMinutes == null ? 'No replies yet' : 'Created → first agent reply',
      tone: 'primary',
    },
    {
      key: 'resolution',
      label: 'Avg resolution',
      value: formatMinutes(totals.avgResolutionMinutes),
      sub: totals.avgResolutionMinutes == null ? 'Nothing resolved yet' : 'Created → resolved',
      tone: 'primary',
    },
    {
      key: 'satisfaction',
      label: 'Feedback average',
      value: feedback.average == null ? '—' : `${Number(feedback.average).toFixed(2)} / 5`,
      sub: feedback.count ? `${formatNumber(feedback.count)} ratings, all time` : 'No feedback yet',
      tone: 'warning',
    },
  ];

  const statusRows = useMemo(
    () =>
      STATUS_ORDER.map((status) => ({
        key: status,
        label: STATUS_META[status]?.label || status,
        value: Number(byStatus[status]) || 0,
        tone: status === 'RESOLVED' || status === 'CLOSED' ? 'success' : status === 'WAITING_FOR_CUSTOMER' ? 'warning' : 'info',
      })),
    [byStatus],
  );

  const priorityRows = useMemo(
    () =>
      PRIORITY_ORDER.map((priority) => ({
        key: priority,
        label: PRIORITY_META[priority]?.label || priority,
        value: Number(byPriority[priority]) || 0,
        tone: priority === 'URGENT' ? 'danger' : priority === 'HIGH' ? 'warning' : 'primary',
      })),
    [byPriority],
  );

  const categoryRows = useMemo(
    () =>
      Object.entries(byCategory)
        .map(([name, count]) => ({ key: name, label: name, value: Number(count) || 0, tone: 'primary' }))
        .sort((a, b) => b.value - a.value),
    [byCategory],
  );

  function applyPreset(presetKey) {
    const selected = RANGE_PRESETS.find((option) => option.key === presetKey);
    if (!selected) return;
    const nextFrom = daysAgoInput(selected.days);
    const nextTo = toDateInput();
    setPreset(presetKey);
    setFrom(nextFrom);
    setTo(nextTo);
    setRangeError('');
    setApplied({ from: nextFrom, to: nextTo });
  }

  function applyCustom(event) {
    event.preventDefault();
    if (!from || !to) {
      setRangeError('Choose both a start and an end date.');
      return;
    }
    if (from > to) {
      setRangeError('The start date must be on or before the end date.');
      return;
    }
    const span = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000);
    if (span > 366) {
      setRangeError('Pick a range of a year or less.');
      return;
    }
    setPreset('');
    setRangeError('');
    setApplied({ from, to });
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>Support management</span>
          <h1 className={styles.title}>Support analytics</h1>
          <p className={styles.subtitle}>
            Volume, priority and status distribution for a date range, plus the customer feedback aggregate. Figures come
            from <code>GET /admin/support/analytics</code> and <code>GET /admin/support/feedback</code>.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={() => {
              analyticsQuery.reload();
              feedbackQuery.reload();
            }}
            disabled={analyticsQuery.loading}
          >
            Refresh
          </button>
        </div>
      </header>

      <AdminTabs />

      <section className={styles.card} aria-labelledby="analytics-range-title">
        <div className={styles.cardHead}>
          <h2 id="analytics-range-title" className={styles.cardTitle}>
            Reporting range
          </h2>
          <span className={styles.cardHint}>
            {data.from && data.to
              ? `Server window: ${formatDateTime(data.from)} → ${formatDateTime(data.to)}`
              : 'Loading range…'}
          </span>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.headerActions} role="group" aria-label="Preset ranges">
            {RANGE_PRESETS.map((option) => (
              <button
                key={option.key}
                type="button"
                className={`${preset === option.key ? 'btn-primary' : 'btn-secondary'} btn-small`}
                aria-pressed={preset === option.key}
                onClick={() => applyPreset(option.key)}
              >
                {option.label}
              </button>
            ))}
          </div>

          <form className={styles.toolbar} onSubmit={applyCustom}>
            <div className={styles.toolbarField}>
              <label className={styles.label} htmlFor="analytics-from">
                From
              </label>
              <input
                id="analytics-from"
                type="date"
                className={styles.input}
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                {...reportLimits(from, to).from}
              />
            </div>
            <div className={styles.toolbarField}>
              <label className={styles.label} htmlFor="analytics-to">
                To
              </label>
              <input
                id="analytics-to"
                type="date"
                className={styles.input}
                value={to}
                onChange={(event) => setTo(event.target.value)}
                {...reportLimits(from, to).to}
              />
            </div>
            <div className={styles.toolbarField}>
              <span className={styles.label} aria-hidden="true">
                &nbsp;
              </span>
              <button type="submit" className="btn-primary btn-small">
                Apply range
              </button>
            </div>
          </form>
        </div>

        {rangeError ? (
          <p className={styles.fieldError} role="alert">
            {rangeError}
          </p>
        ) : null}
      </section>

      {analyticsQuery.error ? (
        <AdminBanner
          tone={analyticsQuery.data ? 'warning' : 'error'}
          title={analyticsQuery.data ? 'Range reload failed — showing the previous range.' : 'Analytics could not be loaded.'}
          actions={
            <button type="button" className="btn-secondary btn-small" onClick={() => analyticsQuery.reload()}>
              Retry
            </button>
          }
        >
          {analyticsQuery.error}
        </AdminBanner>
      ) : null}

      {failed ? (
        <EmptyState
          tone="error"
          title="Analytics unavailable"
          description={analyticsQuery.error}
          actionLabel="Retry"
          onAction={() => analyticsQuery.reload()}
        />
      ) : (
        <>
          <SupportMetrics items={metrics} loading={firstLoad} emptyMessage="No analytics yet." />

          {rangeIsEmpty ? (
            <AdminBanner tone="info" title="No tickets were created in this range.">
              The analytics endpoint returned zero rows for {applied.from} → {applied.to}. Widen the range or pick a
              preset to see data.
            </AdminBanner>
          ) : null}

          <div className={styles.sectionGrid}>
            <section className={styles.card} aria-labelledby="analytics-status-title">
              <div className={styles.cardHead}>
                <h2 id="analytics-status-title" className={styles.cardTitle}>
                  Status distribution
                </h2>
                <span className={styles.cardHint}>{formatNumber(created)} created</span>
              </div>
              {firstLoad ? (
                <StateLine label="Loading…" />
              ) : (
                <BarList rows={statusRows} total={created} emptyMessage="No tickets in this range." />
              )}
            </section>

            <section className={styles.card} aria-labelledby="analytics-priority-title">
              <div className={styles.cardHead}>
                <h2 id="analytics-priority-title" className={styles.cardTitle}>
                  Priority distribution
                </h2>
                <span className={styles.cardHint}>{formatNumber(created)} created</span>
              </div>
              {firstLoad ? (
                <StateLine label="Loading…" />
              ) : (
                <BarList rows={priorityRows} total={created} emptyMessage="No tickets in this range." />
              )}
            </section>
          </div>

          <section className={styles.card} aria-labelledby="analytics-category-title">
            <div className={styles.cardHead}>
              <h2 id="analytics-category-title" className={styles.cardTitle}>
                Volume by category
              </h2>
              <span className={styles.cardHint}>
                {categoryRows.length} categor{categoryRows.length === 1 ? 'y' : 'ies'} used in this range
              </span>
            </div>
            {firstLoad ? (
              <StateLine label="Loading…" />
            ) : (
              <BarList rows={categoryRows} total={created} emptyMessage="No categorised tickets in this range." />
            )}
          </section>

          <p className={styles.kbdHint}>
            The analytics endpoint aggregates the whole window and returns no per-day series, so this page shows
            distributions rather than a trend line — nothing here is interpolated.
          </p>

          <section className={styles.card} aria-labelledby="analytics-feedback-title">
            <div className={styles.cardHead}>
              <h2 id="analytics-feedback-title" className={styles.cardTitle}>
                Customer feedback
              </h2>
              <span className={styles.cardHint}>
                {satisfaction.count ? `${formatNumber(satisfaction.count)} ratings in range` : 'No ratings in range'}
              </span>
            </div>

            {feedbackQuery.error ? (
              <AdminBanner
                tone="error"
                title="Feedback could not be loaded."
                actions={
                  <button type="button" className="btn-secondary btn-small" onClick={() => feedbackQuery.reload()}>
                    Retry
                  </button>
                }
              >
                {feedbackQuery.error}
              </AdminBanner>
            ) : null}

            {feedbackQuery.loading && !feedbackQuery.data ? (
              <StateLine label="Loading feedback…" />
            ) : Number(feedback.count) ? (
              <>
                <div className={styles.sectionGrid}>
                  <div className={styles.barList}>
                    <p className={styles.cardHint}>
                      Average rating <strong>{Number(feedback.average).toFixed(2)} / 5</strong> from{' '}
                      {formatNumber(feedback.count)} submitted ratings (all time).
                    </p>
                    {[5, 4, 3, 2, 1].map((rating) => {
                      const count = Number(distribution[rating] ?? distribution[String(rating)] ?? 0) || 0;
                      return (
                        <div key={rating} className={styles.barRow}>
                          <span className={styles.barLabel}>{rating} star{rating === 1 ? '' : 's'}</span>
                          <span className={styles.barTrack} role="presentation">
                            <span
                              className={`${styles.barFill} ${
                                rating >= 4 ? styles.barFillSuccess : rating === 3 ? styles.barFillWarning : styles.barFillDanger
                              }`}
                              style={{ width: `${percent(count, Number(feedback.count))}%` }}
                            />
                          </span>
                          <span className={styles.barValue}>{formatNumber(count)}</span>
                        </div>
                      );
                    })}
                  </div>

                  {recentFeedback.length ? (
                    <div className={styles.tableWrap}>
                      <table className={`${styles.table} ${styles.tableNarrow}`}>
                        <caption className={styles.srOnly}>Most recent feedback</caption>
                        <thead>
                          <tr>
                            <th scope="col">Rating</th>
                            <th scope="col">Ticket</th>
                            <th scope="col">Customer</th>
                            <th scope="col">Agent</th>
                            <th scope="col">When</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recentFeedback.map((entry) => (
                            <tr key={entry.id}>
                              <td>
                                <span className={`${styles.pill} ${entry.rating >= 4 ? styles.pillActive : entry.rating === 3 ? styles.pillDraft : styles.pillInactive}`}>
                                  {entry.rating} / 5
                                </span>
                              </td>
                              <td>
                                {entry.ticketId ? (
                                  <Link className={styles.refLink} to={`/admin/support/tickets?ticket=${entry.ticketId}`}>
                                    {entry.ticketNumber || `#${entry.ticketId}`}
                                  </Link>
                                ) : (
                                  entry.ticketNumber || '—'
                                )}
                              </td>
                              <td className={styles.cellMuted}>{entry.customerName || '—'}</td>
                              <td className={styles.cellMuted}>{entry.agentName || 'Unassigned'}</td>
                              <td className={styles.cellMuted}>{formatDateTime(entry.createdAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>

                {recentFeedback.some((entry) => entry.feedback) ? (
                  <ul className={styles.barList}>
                    {recentFeedback
                      .filter((entry) => entry.feedback)
                      .slice(0, 3)
                      .map((entry) => (
                        <li key={`comment-${entry.id}`} className={styles.cardHint}>
                          <strong>{entry.rating}/5</strong> — “{entry.feedback}”{' '}
                          <span className={styles.cellMuted}>({entry.customerName || 'Customer'})</span>
                        </li>
                      ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <EmptyState
                title="No feedback yet"
                description="Customers can rate a ticket once it has been resolved. Ratings will appear here."
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}

function BarList({ rows, total, emptyMessage }) {
  const sum = rows.reduce((acc, row) => acc + row.value, 0);
  if (!sum) return <p className={styles.cardHint}>{emptyMessage}</p>;
  const denominator = Number(total) > 0 ? Number(total) : sum;
  return (
    <ul className={styles.barList}>
      {rows.map((row) => {
        const share = percent(row.value, denominator);
        return (
          <li key={row.key} className={styles.barRow}>
            <span className={styles.barLabel} title={row.label}>
              {row.label}
            </span>
            <span className={styles.barTrack} role="presentation">
              <span
                className={`${styles.barFill} ${styles[`barFill${capitalise(row.tone)}`] || ''}`}
                style={{ width: share > 0 ? `${Math.max(share, 1.5)}%` : 0 }}
              />
            </span>
            <span className={styles.barValue}>
              {formatNumber(row.value)}
              <span className={styles.srOnly}> ({share}%)</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function StateLine({ label }) {
  return (
    <div className={styles.state} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      {label}
    </div>
  );
}

function capitalise(value) {
  const text = String(value || '');
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}
