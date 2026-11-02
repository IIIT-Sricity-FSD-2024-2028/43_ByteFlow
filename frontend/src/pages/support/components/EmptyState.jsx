import { Link } from 'react-router-dom';
import styles from './EmptyState.module.css';

/**
 * EmptyState — shared "nothing here yet" block for every support screen.
 * Props:
 *  - title: short headline (required)
 *  - description: supporting sentence
 *  - actionLabel + (onAction | actionHref): primary action; renders a <button>
 *    when onAction is supplied, a router <Link> when actionHref is supplied
 *  - secondaryLabel + secondaryHref: optional secondary link
 *  - icon: optional ReactNode rendered above the title
 *  - tone: 'neutral' | 'error' (error tints the icon with the danger token)
 */
export default function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  secondaryLabel,
  secondaryHref,
  icon,
  tone = 'neutral',
  className = '',
}) {
  return (
    <div className={`${styles.wrap} ${tone === 'error' ? styles.error : ''} ${className}`} role="status">
      <div className={styles.icon} aria-hidden="true">
        {icon || (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M4 6.5h16v11H4z" strokeLinejoin="round" />
            <path d="M4 8l8 5 8-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      <h3 className={styles.title}>{title}</h3>
      {description ? <p className={styles.description}>{description}</p> : null}
      {actionLabel && (onAction || actionHref) ? (
        <div className={styles.actions}>
          {onAction ? (
            <button type="button" className="btn-primary btn-small" onClick={onAction}>
              {actionLabel}
            </button>
          ) : (
            <Link className="btn-primary btn-small" to={actionHref}>
              {actionLabel}
            </Link>
          )}
          {secondaryLabel && secondaryHref ? (
            <Link className="btn-secondary btn-small" to={secondaryHref}>
              {secondaryLabel}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
