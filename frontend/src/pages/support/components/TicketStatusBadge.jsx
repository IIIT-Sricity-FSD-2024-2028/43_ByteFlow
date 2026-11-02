import { STATUS_META, humanize } from './formatters';
import styles from './TicketStatusBadge.module.css';

/**
 * TicketStatusBadge
 * Props:
 *  - status: OPEN | IN_PROGRESS | WAITING_FOR_CUSTOMER | RESOLVED | CLOSED
 *  - labels: optional map to override copy per status (e.g. customer wording)
 *  - size: 'sm' | 'md'
 *  - className
 *
 * Colour is never the only signal: the visible label always names the state.
 */
export default function TicketStatusBadge({ status, labels, size = 'md', className = '' }) {
  const key = String(status || '').toUpperCase();
  const meta = STATUS_META[key] || { label: humanize(key) || 'Unknown', tone: 'neutral' };
  const label = labels?.[key] || meta.label;
  const toneClass = {
    info: 'badge-info',
    warning: 'badge-warning',
    success: 'badge-success',
    neutral: 'badge-neutral',
  }[meta.tone] || 'badge-neutral';
  const statusClass = styles[key.toLowerCase()] || '';

  return (
    <span
      className={`badge ${toneClass} ${styles.badge} ${size === 'sm' ? styles.sm : ''} ${statusClass} ${className}`}
      data-status={key}
      title={label}
    >
      <span className={styles.label}>{label}</span>
    </span>
  );
}
