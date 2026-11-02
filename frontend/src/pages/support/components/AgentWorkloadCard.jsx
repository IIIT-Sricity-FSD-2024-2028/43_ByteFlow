import styles from './AgentWorkloadCard.module.css';

/**
 * AgentWorkloadCard — one support agent's live workload (admin/agent surfaces).
 *
 * Props:
 *  - agent: { id, name, email, jobTitle, status, active, openTickets,
 *    inProgressTickets, resolvedTickets, avgFirstResponseMinutes }
 *    Snake_case and `counts.*` variants are also accepted.
 *  - actions: ReactNode rendered in the footer (Assign, Edit, Deactivate…).
 *    Cards without actions are read-only summaries.
 *  - highlight: adds a primary border (e.g. the signed-in agent)
 */
export default function AgentWorkloadCard({ agent, actions, highlight = false }) {
  if (!agent) return null;

  const name = agent.name || agent.fullName || agent.user?.name || `Agent #${agent.id}`;
  const email = agent.email || agent.user?.email || '';
  const jobTitle = agent.jobTitle || agent.job_title || '';
  const active = agent.active ?? (agent.status ? String(agent.status).toLowerCase() === 'active' : true);
  const open = number(agent.openTickets ?? agent.open_tickets ?? agent.open ?? agent.counts?.open);
  const inProgress = number(
    agent.inProgressTickets ?? agent.in_progress_tickets ?? agent.inProgress ?? agent.counts?.inProgress,
  );
  const resolved = number(agent.resolvedTickets ?? agent.resolved_tickets ?? agent.resolved ?? agent.counts?.resolved);
  const avgMinutes = number(
    agent.avgFirstResponseMinutes ?? agent.avg_first_response_minutes ?? agent.avgResponseMinutes,
  );
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <article className={`${styles.card} ${highlight ? styles.highlight : ''}`}>
      <header className={styles.header}>
        <span className={styles.avatar} aria-hidden="true">
          {initials || 'A'}
        </span>
        <div className={styles.identity}>
          <h3 className={styles.name}>{name}</h3>
          {email ? <span className={styles.email}>{email}</span> : null}
          {jobTitle ? <span className={styles.jobTitle}>{jobTitle}</span> : null}
        </div>
        <span className={`${styles.status} ${active ? styles.active : styles.inactive}`}>
          {active ? 'Active' : 'Inactive'}
        </span>
      </header>

      <dl className={styles.metrics}>
        <div className={styles.metric}>
          <dt>Open</dt>
          <dd>{open}</dd>
        </div>
        <div className={styles.metric}>
          <dt>In progress</dt>
          <dd>{inProgress}</dd>
        </div>
        <div className={styles.metric}>
          <dt>Resolved</dt>
          <dd>{resolved}</dd>
        </div>
        <div className={styles.metric}>
          <dt>Avg first reply</dt>
          <dd>{Number.isFinite(avgMinutes) ? `${avgMinutes}m` : '—'}</dd>
        </div>
      </dl>

      {actions ? <footer className={styles.actions}>{actions}</footer> : null}
    </article>
  );
}

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
