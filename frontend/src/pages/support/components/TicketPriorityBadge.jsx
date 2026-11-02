import { PRIORITY_META, humanize } from './formatters';
import styles from './TicketPriorityBadge.module.css';

/**
 * TicketPriorityBadge
 * Props:
 *  - priority: LOW | MEDIUM | HIGH | URGENT
 *  - showLabel: when true renders "Priority: High" (default: just "High")
 *  - size: 'sm' | 'md'
 *  - className
 */
export default function TicketPriorityBadge({ priority, showLabel = false, size = 'md', className = '' }) {
  const key = String(priority || '').toUpperCase();
  const meta = PRIORITY_META[key] || { label: humanize(key) || 'Unknown', tone: 'low' };
  const label = meta.label;

  return (
    <span
      className={`${styles.badge} ${styles[meta.tone] || styles.low} ${size === 'sm' ? styles.sm : ''} ${className}`}
      data-priority={key}
      title={`Priority: ${label}`}
    >
      {showLabel ? <span className={styles.prefix}>Priority</span> : null}
      <span>{label}</span>
    </span>
  );
}
