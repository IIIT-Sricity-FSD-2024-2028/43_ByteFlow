import { Link } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import { useAuth } from '../../../features/auth/useAuth';
import useSupportQuery from '../components/useSupportQuery';
import SupportMetrics from '../components/SupportMetrics';
import AgentWorkloadCard from '../components/AgentWorkloadCard';
import TicketList from '../components/TicketList';
import TicketPriorityBadge from '../components/TicketPriorityBadge';
import TicketStatusBadge from '../components/TicketStatusBadge';
import EmptyState from '../components/EmptyState';
import {
  PRIORITY_META,
  STATUS_META,
  formatDateTime,
  normalizeList,
  ticketAgentName,
  ticketCategoryName,
  ticketCustomerName,
  ticketReference,
} from '../components/formatters';
import AdminTabs from './AdminTabs';
import AdminBanner from './AdminBanner';
import { agentIsActive, agentWorkload, formatMinutes, formatNumber, percent, sortAgents } from './adminHelpers';
import styles from './adminSupport.module.css';

const STATUS_ORDER = Object.keys(STATUS_META);
const PRIORITY_ORDER = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];
const WORKLOAD_PREVIEW = 4;

/** Recent tickets: a trimmed column set so the dates stop wrapping on desktop. */
const RECENT_COLUMNS = [
  {
    key: 'reference',
    header: 'Reference',
    render: (ticket, context) => (
      <Link className={styles.refLink} to={context.hrefFor(ticket)}>
        {ticketReference(ticket)}
      </Link>
    ),
  },
  {
    key: 'customer',
    header: 'Customer',
    hideOn: 'md',
    render: (ticket) => <span className={styles.cellMuted}>{ticketCustomerName(ticket) || '—'}</span>,
  },
  {
    key: 'subject',
    header: 'Subject',
    render: (ticket, context) => (
      <div className={styles.cellStack}>
        {context.renderLink(ticket, styles.subjectLink)}
        <span className={styles.cellMuted}>{ticketCategoryName(ticket) || 'Uncategorised'}</span>
      </div>
    ),
  },
  {
    key: 'priority',
    header: 'Priority',
    render: (ticket) => <TicketPriorityBadge priority={ticket.priority} size="sm" />,
  },
  {
    key: 'status',
    header: 'Status',
    render: (ticket) => <TicketStatusBadge status={ticket.status} size="sm" />,
  },
  {
    key: 'agent',
    header: 'Agent',
    hideOn: 'sm',
    render: (ticket) =>
      ticketAgentName(ticket) ? (
        <span className={styles.cellStrong}>{ticketAgentName(ticket)}</span>
      ) : (
        <span className={`${styles.pill} ${styles.pillDraft}`}>Unassigned</span>
      ),
  },
  {
    key: 'updated',
    header: 'Updated',
    hideOn: 'md',
    render: (ticket) => <span className={styles.slaCell}>{formatDateTime(ticket.updatedAt)}</span>,
  },
];

/**
 * SupportDashboard — GET /admin/support/dashboard.
 *
 * Renders totals, the status/priority split, unassigned + breached counts, the
 * two SLA averages, the ten most recent tickets and every agent's workload.
 * Nothing is computed client-side except the percentage bars (count / total).
 */
export default function SupportDashboard() {
  const { user } = useAuth();
  const dashboard = useSupportQuery(() => api.getSupportAdminDashboard(), []);
  const data = dashboard.data || {};
  const firstLoad = dashboard.loading && !dashboard.data;
  const failed = Boolean(dashboard.error) && !dashboard.data;

  const byStatus = data.byStatus || {};
  const byPriority = data.byPriority || {};
  const total = Number(data.totals) || 0;
  const recent = normalizeList(data.recent, ['items']).slice(0, 10);
  const workload = sortAgents(normalizeList(data.workload, ['agents']));

  const metrics = [
    { key: 'total', label: 'All tickets', value: formatNumber(total), sub: 'Lifetime volume' },
    {
      key: 'unassigned',
      label: 'Unassigned',
      value: formatNumber(data.unassigned),
      sub: 'Open, no agent yet',
      tone: 'warning',
    },
    {
      key: 'breached',
      label: 'SLA breached',
      value: formatNumber(data.breached),
      sub: 'First response or resolution missed',
      tone: 'danger',
    },
    {
      key: 'firstResponse',
      label: 'Avg first response',
      value: formatMinutes(data.avgFirstResponseMinutes),
      sub: data.avgFirstResponseMinutes == null ? 'No agent replies yet' : 'Across replied tickets',
      tone: 'primary',
    },
    {
      key: 'resolution',
      label: 'Avg resolution',
      value: formatMinutes(data.avgResolutionMinutes),
      sub: data.avgResolutionMinutes == null ? 'No resolved tickets yet' : 'Created → resolved',
      tone: 'success',
    },
  ];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>Support management</span>
          <h1 className={styles.title}>Support overview</h1>
          <p className={styles.subtitle}>
            Signed in as {user?.name || 'admin'}. Live queue health, SLA performance and agent workload straight from
            the support API.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={() => dashboard.reload()}
            disabled={dashboard.loading}
          >
            {dashboard.loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <Link className="btn-primary btn-small" to="/admin/support/tickets">
            Open ticket queue
          </Link>
        </div>
      </header>

      <AdminTabs />

      {failed ? (
        <EmptyState
          tone="error"
          title="The dashboard could not be loaded"
          description={dashboard.error}
          actionLabel="Retry"
          onAction={() => dashboard.reload()}
        />
      ) : (
        <>
          {dashboard.error ? (
            <AdminBanner tone="error" title="Refresh failed — showing the last successful data.">
              {dashboard.error}
            </AdminBanner>
          ) : null}

          <SupportMetrics items={metrics} loading={firstLoad} emptyMessage="No support activity yet." />

          <div className={styles.sectionGrid}>
            <section className={styles.card} aria-labelledby="dash-status-title">
              <div className={styles.cardHead}>
                <h2 id="dash-status-title" className={styles.cardTitle}>
                  Tickets by status
                </h2>
                <span className={styles.cardHint}>{formatNumber(total)} total</span>
              </div>
              {firstLoad ? (
                <StateLine label="Loading status split…" />
              ) : (
                <BarList
                  rows={STATUS_ORDER.map((status) => ({
                    key: status,
                    label: STATUS_META[status]?.label || status,
                    value: Number(byStatus[status]) || 0,
                    tone:
                      status === 'RESOLVED' || status === 'CLOSED'
                        ? 'success'
                        : status === 'WAITING_FOR_CUSTOMER'
                          ? 'warning'
                          : 'info',
                  }))}
                  total={total}
                  emptyMessage="No tickets have been created yet."
                />
              )}
            </section>

            <section className={styles.card} aria-labelledby="dash-priority-title">
              <div className={styles.cardHead}>
                <h2 id="dash-priority-title" className={styles.cardTitle}>
                  Tickets by priority
                </h2>
                <Link className={styles.cardHint} to="/admin/support/sla">
                  SLA policies →
                </Link>
              </div>
              {firstLoad ? (
                <StateLine label="Loading priority split…" />
              ) : (
                <BarList
                  rows={PRIORITY_ORDER.map((priority) => ({
                    key: priority,
                    label: PRIORITY_META[priority]?.label || priority,
                    value: Number(byPriority[priority]) || 0,
                    tone: priority === 'URGENT' ? 'danger' : priority === 'HIGH' ? 'warning' : 'primary',
                  }))}
                  total={total}
                  emptyMessage="No tickets have been created yet."
                />
              )}
            </section>
          </div>

          <section className={styles.card} aria-labelledby="dash-recent-title">
            <div className={styles.cardHead}>
              <h2 id="dash-recent-title" className={styles.cardTitle}>
                Recent tickets
              </h2>
              <Link className={styles.cardHint} to="/admin/support/tickets">
                View the full queue →
              </Link>
            </div>
            <TicketList
              tickets={recent}
              columns={RECENT_COLUMNS}
              showCustomer
              hrefFor={(ticket) => `/admin/support/tickets?ticket=${ticket.id}`}
              loading={firstLoad}
              emptyTitle="No tickets yet"
              emptyDescription="Tickets raised by farmers, workers and supervisors will appear here."
              caption="Most recent support tickets"
            />
          </section>

          <section className={styles.card} aria-labelledby="dash-workload-title">
            <div className={styles.cardHead}>
              <h2 id="dash-workload-title" className={styles.cardTitle}>
                Agent workload
              </h2>
              <span className={styles.cardHint}>
                {workload.length
                  ? `${workload.filter(agentIsActive).length} active of ${workload.length}`
                  : 'No agents yet'}
              </span>
            </div>

            {firstLoad ? (
              <StateLine label="Loading agents…" />
            ) : workload.length ? (
              <div className={styles.workloadGrid}>
                {workload.slice(0, WORKLOAD_PREVIEW).map((agent) => (
                  <AgentWorkloadCard
                    key={agent.id}
                    agent={toCardAgent(agent)}
                    actions={
                      <Link className="btn-secondary btn-small" to={`/admin/support/tickets?assigneeId=${agent.id}`}>
                        View tickets
                      </Link>
                    }
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No support agents yet"
                description="Create a customer care agent to start assigning tickets."
                actionLabel="Manage agents"
                actionHref="/admin/support/agents"
              />
            )}

            {workload.length > WORKLOAD_PREVIEW ? (
              <p className={styles.cardHint}>
                Showing the {WORKLOAD_PREVIEW} busiest agents —{' '}
                <Link to="/admin/support/agents">see all {workload.length}</Link>.
              </p>
            ) : null}
          </section>
        </>
      )}
    </div>
  );
}

/** AgentWorkloadCard reads flat counts, the API nests them under `workload`. */
function toCardAgent(agent) {
  const counts = agentWorkload(agent);
  return {
    ...agent,
    openTickets: counts.open,
    inProgressTickets: counts.inProgress,
    resolvedTickets: counts.resolved,
    avgFirstResponseMinutes: agent.avgFirstResponseMinutes ?? null,
  };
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
