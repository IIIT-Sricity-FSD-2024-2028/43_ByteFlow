import { Link } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import { useAuth } from '../../../features/auth/useAuth';
import useSupportQuery from '../components/useSupportQuery';
import AgentNav from './AgentNav';
import SupportMetrics from '../components/SupportMetrics';
import AgentWorkloadCard from '../components/AgentWorkloadCard';
import { formatDateTime } from '../components/formatters';
import styles from './agent.module.css';
import page from './AgentProfile.module.css';

function numberOr(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function minutesLabel(value) {
  const minutes = Number(value);
  if (value === null || value === undefined || !Number.isFinite(minutes)) return '—';
  if (minutes <= 0) return '<1m';
  if (minutes < 120) return `${Math.round(minutes * 10) / 10}m`;
  return `${(minutes / 60).toFixed(1)}h`;
}

/**
 * AgentProfile — the signed-in agent's own numbers.
 *
 * GET /support/agent/profile    live counts (open, in progress, waiting, resolved)
 *                               plus the customer rating on that agent's tickets
 * GET /support/agent/analytics  last-30-days totals incl. avg first response and
 *                               avg resolution (the profile endpoint has neither)
 */
export default function AgentProfile() {
  const { user } = useAuth();
  const profileQuery = useSupportQuery(() => api.getAgentProfile(), []);
  const analyticsQuery = useSupportQuery(() => api.getAgentAnalytics(), []);

  const profile = profileQuery.data || null;
  const analytics = analyticsQuery.data || null;
  const totals = analytics?.totals || null;

  const items = [
    {
      key: 'open',
      label: 'Open',
      value: numberOr(profile?.open),
      sub: 'assigned to me, not started',
      tone: 'primary',
    },
    { key: 'inProgress', label: 'In progress', value: numberOr(profile?.inProgress) },
    {
      key: 'waiting',
      label: 'Waiting on customer',
      value: numberOr(profile?.waiting),
      tone: numberOr(profile?.waiting) > 0 ? 'warning' : 'default',
    },
    { key: 'resolved', label: 'Resolved (all time)', value: numberOr(profile?.resolved), tone: 'success' },
    {
      key: 'rating',
      label: 'Customer rating',
      value: profile?.feedbackAverage != null ? `${profile.feedbackAverage}/5` : '—',
      sub: `${numberOr(profile?.feedbackCount)} rating${numberOr(profile?.feedbackCount) === 1 ? '' : 's'}`,
    },
    {
      key: 'avgFirst',
      label: 'Avg first response',
      value: minutesLabel(totals?.avgFirstResponseMinutes),
      sub: 'last 30 days',
    },
    {
      key: 'avgResolution',
      label: 'Avg resolution',
      value: minutesLabel(totals?.avgResolutionMinutes),
      sub: 'last 30 days',
    },
    {
      key: 'created',
      label: 'Tickets handled · 30 days',
      value: numberOr(totals?.created),
      sub: `${numberOr(totals?.resolved)} resolved`,
    },
  ];

  const ratingCount = numberOr(profile?.feedbackCount);
  const ratingAverage = profile?.feedbackAverage;

  return (
    <div className={styles.page} data-testid="agent-profile">
      <div>
        <AgentNav />
      </div>

      <header className={styles.header}>
        <div className={styles.headerText}>
          <p className={styles.eyebrow}>My performance</p>
          <h1 className={styles.title}>Your support stats</h1>
          <p className={styles.subtitle}>
            Live counts from your assigned tickets, plus the last 30 days of throughput and response times.
            Only tickets assigned to you are counted.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={() => {
              profileQuery.reload();
              analyticsQuery.reload();
            }}
            disabled={profileQuery.loading || analyticsQuery.loading}
          >
            {profileQuery.loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <Link className="btn-primary btn-small" to="/care/tickets">
            My tickets
          </Link>
        </div>
      </header>

      <SupportMetrics
        items={items}
        loading={profileQuery.loading && !profile}
        error={profileQuery.error || ''}
        onRetry={() => profileQuery.reload()}
      />

      <div className={page.profileGrid}>
        <section className={styles.panel} aria-labelledby="agent-identity-title">
          <h2 id="agent-identity-title" className={styles.panelTitle}>
            Account
          </h2>
          <div className={page.identity}>
            <span className={page.avatarLg} aria-hidden="true">
              {(profile?.name || user?.name || 'A')
                .split(/\s+/)
                .map((part) => part[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <div className={page.identityText}>
              <span className={page.identityName}>{profile?.name || user?.name || 'Agent'}</span>
              <span className={page.identityRole}>{profile?.role || user?.role || 'CustomerCareAgent'}</span>
            </div>
            <span
              className={`${styles.chip} ${
                String(profile?.status || user?.status || 'active') === 'active'
                  ? styles.chipSuccess
                  : styles.chipWarning
              }`}
            >
              {String(profile?.status || user?.status || 'active')}
            </span>
          </div>
          <dl className={styles.kv}>
            <div className={styles.kvRow}>
              <dt>Email</dt>
              <dd>{profile?.email || user?.email || '—'}</dd>
            </div>
            <div className={styles.kvRow}>
              <dt>Agent ID</dt>
              <dd>#{profile?.id ?? user?.id ?? '—'}</dd>
            </div>
            <div className={styles.kvRow}>
              <dt>Rating</dt>
              <dd>
                {ratingAverage != null
                  ? `${ratingAverage}/5 from ${ratingCount} customer${ratingCount === 1 ? '' : 's'}`
                  : 'No customer feedback yet'}
              </dd>
            </div>
          </dl>
        </section>

        <AgentWorkloadCard
          highlight
          agent={{
            name: profile?.name || user?.name || 'You',
            email: profile?.email || user?.email || '',
            jobTitle: 'Customer care agent',
            status: profile?.status || user?.status,
            openTickets: numberOr(profile?.open),
            inProgressTickets: numberOr(profile?.inProgress),
            resolvedTickets: numberOr(profile?.resolved),
            avgFirstResponseMinutes: totals?.avgFirstResponseMinutes,
          }}
        />
      </div>

      <section className={styles.panel} aria-labelledby="agent-measured-title">
        <h2 id="agent-measured-title" className={styles.panelTitle}>
          How these numbers are measured
        </h2>
        <dl className={styles.kv}>
          <div className={styles.kvRow}>
            <dt>Open / in progress / waiting / resolved</dt>
            <dd>GET /support/agent/profile (live)</dd>
          </div>
          <div className={styles.kvRow}>
            <dt>Customer rating</dt>
            <dd>Feedback submitted on tickets assigned to you</dd>
          </div>
          <div className={styles.kvRow}>
            <dt>Response and resolution averages</dt>
            <dd>
              GET /support/agent/analytics ·{' '}
              {analytics?.from ? formatDateTime(analytics.from) : 'last 30 days'} →{' '}
              {analytics?.to ? formatDateTime(analytics.to) : 'now'}
            </dd>
          </div>
        </dl>
        <p className={page.footnote}>
          The profile payload does not include resolution timing, so this page reads the analytics endpoint
          for those two tiles. Averages read “—” until at least one ticket has been replied to or resolved in
          the window.
        </p>
      </section>
    </div>
  );
}
