import { formatDateTime, humanize, roleLabel, toDate } from './formatters';
import styles from './TicketHistoryTimeline.module.css';

const EVENT_LABELS = {
  CREATED: 'Ticket created',
  STATUS_CHANGED: 'Status changed',
  PRIORITY_CHANGED: 'Priority changed',
  ASSIGNED: 'Assigned',
  TRANSFERRED: 'Transferred',
  MESSAGE_ADDED: 'Message added',
  NOTE_ADDED: 'Internal note added',
  ATTACHMENT_ADDED: 'Attachment added',
  RESOLVED: 'Marked resolved',
  REOPENED: 'Reopened',
  CLOSED: 'Closed',
  FEEDBACK_SUBMITTED: 'Feedback submitted',
  SLA_BREACHED: 'SLA breached',
  SLA_WARNING: 'SLA warning',
  ESCALATED: 'Escalated',
};

const TONES = {
  CREATED: 'info',
  ASSIGNED: 'info',
  TRANSFERRED: 'info',
  STATUS_CHANGED: 'info',
  PRIORITY_CHANGED: 'warning',
  SLA_WARNING: 'warning',
  SLA_BREACHED: 'danger',
  ESCALATED: 'danger',
  RESOLVED: 'success',
  CLOSED: 'success',
  REOPENED: 'warning',
};

/**
 * TicketHistoryTimeline — audit trail for a ticket.
 *
 * Props:
 *  - events: [{ id, eventType, oldValue, newValue, description, actorRole,
 *    actorName, createdAt }]
 *  - loading, emptyMessage
 *  - title: optional heading (the caller decides where the section title lives)
 */
export default function TicketHistoryTimeline({ events = [], loading = false, emptyMessage = 'No activity yet.', title }) {
  if (loading) {
    return (
      <div className={styles.loading} role="status">
        Loading activity…
      </div>
    );
  }

  const items = (Array.isArray(events) ? events : [])
    .slice()
    .sort((a, b) => (toDate(a.createdAt)?.getTime() ?? 0) - (toDate(b.createdAt)?.getTime() ?? 0));

  return (
    <section className={styles.wrap} aria-label={title || 'Ticket history'}>
      {title ? <h4 className={styles.title}>{title}</h4> : null}
      {!items.length ? (
        <p className={styles.empty}>{emptyMessage}</p>
      ) : (
        <ol className={styles.list}>
          {items.map((event, index) => {
            const key = String(event.eventType || event.type || '').toUpperCase();
            const label = EVENT_LABELS[key] || humanize(key) || 'Activity';
            const tone = TONES[key] || 'neutral';
            return (
              <li key={event.id ?? `${key}-${index}`} className={`${styles.item} ${styles[tone]}`}>
                <span className={styles.dot} aria-hidden="true" />
                <div className={styles.content}>
                  <div className={styles.line}>
                    <span className={styles.eventLabel}>{label}</span>
                    <time className={styles.time} dateTime={toDate(event.createdAt)?.toISOString()}>
                      {formatDateTime(event.createdAt)}
                    </time>
                  </div>
                  {event.description ? <p className={styles.description}>{event.description}</p> : null}
                  {event.oldValue || event.newValue ? (
                    <p className={styles.change}>
                      {event.oldValue ? <span className={styles.old}>{humanize(event.oldValue)}</span> : null}
                      {event.oldValue && event.newValue ? <span aria-hidden="true"> → </span> : null}
                      {event.newValue ? <span className={styles.new}>{humanize(event.newValue)}</span> : null}
                    </p>
                  ) : null}
                  {event.actorRole || event.actorName ? (
                    <p className={styles.actor}>
                      by {event.actorName || roleLabel(event.actorRole)}
                      {event.actorName && event.actorRole ? ` · ${roleLabel(event.actorRole)}` : ''}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
