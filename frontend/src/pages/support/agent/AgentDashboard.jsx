import { Link } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import { useAuth } from '../../../features/auth/useAuth';
import useSupportQuery from '../components/useSupportQuery';
import AgentNav from './AgentNav';
import SupportMetrics from '../components/SupportMetrics';
import AgentWorkloadCard from '../components/AgentWorkloadCard';
import TicketList from '../components/TicketList';
import TicketPriorityBadge from '../components/TicketPriorityBadge';
import TicketStatusBadge from '../components/TicketStatusBadge';
import EmptyState from '../components/EmptyState';
import {
  formatDateTime,
  ticketCustomerName,
  ticketReference,
  timeAgo,
} from '../components/formatters';
import styles from './agent.module.css';
import page from './AgentDashboard.module.css';

const TERMINAL = ['RESOLVED', 'CLOSED'];
const TONE_CLASS = {
  danger: styles.chipDanger,
  warning: styles.chipWarning,
  info: styles.chipInfo,
  success: styles.chipSuccess,
};

function minutesLabel(value) {
  const minutes = Number(value);
  if (value === null || value === undefined || !Number.isFinite(minutes)) return '—';
  if (minutes <= 0) return '<1m';
  if (minutes < 120) return `${Math.round(minutes * 10) / 10}m`;
  return `${(minutes / 60).toFixed(1)}h`;
}

function numberOr(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * AgentDashboard — the agent's home screen.
 *
 * GET /support/agent/dashboard  → metrics + recent + attention
 * GET /support/agent/profile    → resolved total, customer rating
 * GET /support/agent/analytics  → 30-day totals incl. average resolution time
 *
 * Every tile is computed from those responses (nothing is hardcoded) and each
 * one names the window it was measured over, because the backend exposes
 * `resolvedToday` for 24 hours but only analytics has an average resolution.
 */
export default function AgentDashboard() {
  const { user } = useAuth();
  const dashboardQuery = useSupportQuery(() => api.getAgentDashboard(), []);
  const profileQuery = useSupportQuery(() => api.getAgentProfile(), []);
  const analyticsQuery = useSupportQuery(() => api.getAgentAnalytics(), []);

  const dashboard = dashboardQuery.data || null;
  const metrics = dashboard?.metrics || null;
  const profile = profileQuery.data || null;
  const analytics = analyticsQuery.data || null;
  const recent = Array.isArray(dashboard?.recent) ? dashboard.recent : [];
  const attention = (Array.isArray(dashboard?.attention) ? dashboard.attention : []).filter(
    (ticket) => !TERMINAL.includes(String(ticket.status || '').toUpperCase()),
  );

  const activeWorkload =
    numberOr(profile?.open) + numberOr(profile?.inProgress) + numberOr(profile?.waiting);

  const primaryMetrics = [
    {
      key: 'workload',
      label: 'Active workload',
      value: activeWorkload,
      sub: 'open + in progress + waiting',
      tone: 'primary',
    },
    {
      key: 'unassigned',
      label: 'Unassigned queue',
      value: numberOr(metrics?.unassigned),
      sub: 'waiting for an agent',
      tone: numberOr(metrics?.unassigned) > 0 ? 'warning' : 'default',
    },
    { key: 'open', label: 'Open', value: numberOr(metrics?.open), sub: 'assigned to you' },
    { key: 'inProgress', label: 'In progress', value: numberOr(metrics?.inProgress) },
    { key: 'waiting', label: 'Waiting on customer', value: numberOr(metrics?.waiting) },
    {
      key: 'breached',
      label: 'Overdue (SLA)',
      value: numberOr(metrics?.breached),
      sub: 'breached and still open',
      tone: numberOr(metrics?.breached) > 0 ? 'danger' : 'default',
    },
  ];

  const secondaryMetrics = [
    {
      key: 'resolvedToday',
      label: 'Resolved · last 24h',
      value: numberOr(metrics?.resolvedToday),
      tone: 'success',
    },
    {
      key: 'avgFirstResponse',
      label: 'Avg first response',
      value: minutesLabel(metrics?.avgFirstResponseMinutes),
      sub: 'across your replied tickets',
    },
    {
      key: 'avgResolution',
      label: 'Avg resolution',
      value: minutesLabel(analytics?.totals?.avgResolutionMinutes),
      sub: 'last 30 days',
    },
  ];

  function reloadAll() {
    dashboardQuery.reload();
    profileQuery.reload();
    analyticsQuery.reload();
  }

  return (
    <div className={styles.page} data-testid="agent-dashboard">
      <div>
        <AgentNav unassignedCount={metrics?.unassigned ?? null} />
      </div>

      <header className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.eyebrow}>Customer care</p>
          <h1 className={styles.title}>
            Hello{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className={styles.subtitle}>
            Your assigned tickets, the unassigned queue and the tickets that need a first reply or a
            resolution before their SLA lapses.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={reloadAll}
            disabled={dashboardQuery.loading || profileQuery.loading}
          >
            {dashboardQuery.loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <Link className="btn-primary btn-small" to="/care/tickets/unassigned">
            Open unassigned queue
          </Link>
        </div>
      </header>

      <SupportMetrics
        items={primaryMetrics}
        loading={dashboardQuery.loading && !dashboard}
        error={dashboardQuery.error || ''}
        onRetry={() => dashboardQuery.reload()}
      />

      <div>
        <p className={page.kpiCaption}>Throughput &amp; timing</p>
        <SupportMetrics items={secondaryMetrics} loading={dashboardQuery.loading && !dashboard} />
      </div>

      <div className={page.topGrid}>
        <section className={styles.panel} aria-labelledby="agent-attention-title">
          <div className={styles.panelHead}>
            <div>
              <h2 id="agent-attention-title" className={styles.panelTitle}>
                Needs immediate attention
              </h2>
              <p className={styles.panelHint}>
                Open tickets assigned to you or unassigned that are urgent or have breached an SLA.
              </p>
            </div>
            <Link className={styles.panelLink} to="/care/tickets/unassigned">
              Unassigned queue →
            </Link>
          </div>

          {dashboardQuery.loading && !dashboard ? (
            <div className={styles.skeletonBlock} aria-hidden="true">
              <div className={styles.skeletonLine} style={{ width: '80%' }} />
              <div className={styles.skeletonLine} style={{ width: '65%' }} />
              <div className={styles.skeletonLine} style={{ width: '72%' }} />
            </div>
          ) : attention.length ? (
            <ul className={page.attentionList}>
              {attention.map((ticket) => (
                <AttentionRow key={ticket.id} ticket={ticket} />
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No urgent or SLA-breached tickets right now"
              description="Urgent tickets, breached first responses and breached resolutions in your queue surface here first."
            />
          )}
        </section>

        <div className={styles.stack}>
          <AgentWorkloadCard
            highlight
            agent={{
              name: profile?.name || user?.name || 'You',
              email: profile?.email || user?.email || '',
              jobTitle: 'Customer care agent',
              status: profile?.status || user?.status,
              openTickets: numberOr(metrics?.open),
              inProgressTickets: numberOr(metrics?.inProgress),
              resolvedTickets: numberOr(profile?.resolved),
              avgFirstResponseMinutes: metrics?.avgFirstResponseMinutes,
            }}
          />
          <p className={page.cardNote}>
            Open, in progress and first reply are live; resolved is the all-time total for your tickets.
          </p>

          <section className={styles.panel} aria-labelledby="agent-shortcuts-title">
            <h2 id="agent-shortcuts-title" className={styles.panelTitle}>
              Jump back in
            </h2>
            <ul className={page.shortcutList}>
              <ShortcutRow
                to="/care/tickets?status=OPEN"
                label="Open tickets assigned to me"
                count={numberOr(metrics?.open)}
              />
              <ShortcutRow
                to="/care/tickets?status=IN_PROGRESS"
                label="Tickets I am working on"
                count={numberOr(metrics?.inProgress)}
              />
              <ShortcutRow
                to="/care/tickets?status=WAITING_FOR_CUSTOMER"
                label="Waiting on the customer"
                count={numberOr(metrics?.waiting)}
              />
              <ShortcutRow
                to="/care/tickets/unassigned"
                label="Unassigned queue"
                count={numberOr(metrics?.unassigned)}
              />
            </ul>
          </section>

          <section className={styles.panel} aria-labelledby="agent-quality-title">
            <h2 id="agent-quality-title" className={styles.panelTitle}>
              Quality
            </h2>
            <dl className={styles.kv}>
              <div className={styles.kvRow}>
                <dt>Resolved tickets (all time)</dt>
                <dd>{numberOr(profile?.resolved)}</dd>
              </div>
              <div className={styles.kvRow}>
                <dt>Customer rating</dt>
                <dd>
                  {profile?.feedbackAverage != null
                    ? `${profile.feedbackAverage}/5 · ${numberOr(profile?.feedbackCount)} rating${
                        numberOr(profile?.feedbackCount) === 1 ? '' : 's'
                      }`
                    : 'No ratings yet'}
                </dd>
              </div>
              <div className={styles.kvRow}>
                <dt>Created / resolved · 30 days</dt>
                <dd>
                  {numberOr(analytics?.totals?.created)} / {numberOr(analytics?.totals?.resolved)}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <section className={styles.panel} aria-labelledby="agent-recent-title">
        <div className={styles.panelHead}>
          <div>
            <h2 id="agent-recent-title" className={styles.panelTitle}>
              Recent tickets
            </h2>
            <p className={styles.panelHint}>The last tickets assigned to you, ordered by activity.</p>
          </div>
          <Link className={styles.panelLink} to="/care/tickets">
            My tickets →
          </Link>
        </div>

        <TicketList
          tickets={recent}
          hrefFor={(ticket) => `/care/tickets/${ticket.id}`}
          loading={dashboardQuery.loading && !dashboard}
          error={dashboardQuery.error || ''}
          onRetry={() => dashboardQuery.reload()}
          caption="Recent tickets assigned to me"
          emptyTitle="No tickets assigned to you yet"
          emptyDescription="Claim a ticket from the unassigned queue and it will show up here."
          emptyAction="Open unassigned queue"
          emptyActionHref="/care/tickets/unassigned"
        />
      </section>
    </div>
  );
}

function ShortcutRow({ to, label, count }) {
  return (
    <li>
      <Link className={page.shortcutRow} to={to}>
        <span className={page.shortcutLabel}>{label}</span>
        <span className={page.shortcutCount}>{count}</span>
      </Link>
    </li>
  );
}

/**
 * One attention row. Reasons come straight from the ticket DTO:
 * firstResponseBreached / resolutionBreached / priority === 'URGENT' / no assignee.
 */
function AttentionRow({ ticket }) {
  const reasons = [];
  if (ticket.priority === 'URGENT') reasons.push({ key: 'urgent', label: 'Urgent', tone: 'danger' });
  if (ticket.firstResponseBreached) {
    reasons.push({ key: 'first', label: 'First response breached', tone: 'danger' });
  }
  if (ticket.resolutionBreached) {
    reasons.push({ key: 'resolution', label: 'Resolution breached', tone: 'warning' });
  }
  if (!ticket.assignedAgentId) reasons.push({ key: 'unassigned', label: 'Unassigned', tone: 'info' });
  if (!ticket.firstResponseAt && !ticket.firstResponseBreached) {
    reasons.push({ key: 'noReply', label: 'No first reply yet', tone: 'warning' });
  }

  return (
    <li className={page.attentionItem}>
      <div className={page.attentionMain}>
        <div className={page.attentionTop}>
          <Link className={page.attentionRef} to={`/care/tickets/${ticket.id}`}>
            {ticketReference(ticket)}
          </Link>
          <TicketStatusBadge status={ticket.status} size="sm" />
          <TicketPriorityBadge priority={ticket.priority} size="sm" />
        </div>
        <Link className={page.attentionSubject} to={`/care/tickets/${ticket.id}`}>
          {ticket.subject}
        </Link>
        <p className={page.attentionMeta}>
          {ticketCustomerName(ticket) || 'Customer'}
          {ticket.customerRole ? ` · ${ticket.customerRole}` : ''} · updated{' '}
          {timeAgo(ticket.lastActivityAt)}
        </p>
        {reasons.length ? (
          <ul className={page.reasonList}>
            {reasons.map((reason) => (
              <li key={reason.key} className={TONE_CLASS[reason.tone] || styles.chip}>
                {reason.label}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className={page.attentionSide}>
        <span className={page.slaLine}>First reply due</span>
        <span className={page.slaValue}>{formatDateTime(ticket.firstResponseDueAt)}</span>
        <Link className="btn-primary btn-small" to={`/care/tickets/${ticket.id}`}>
          Open
        </Link>
      </div>
    </li>
  );
}
