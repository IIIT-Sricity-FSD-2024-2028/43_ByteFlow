import EmptyState from './EmptyState';
import styles from './SupportMetrics.module.css';

/**
 * SupportMetrics — responsive grid of headline numbers (customer summary, agent
 * dashboard, admin analytics all reuse it).
 *
 * Props:
 *  - items: [{ key, label, value, sub, hint, tone }] where tone is
 *    'default' | 'primary' | 'warning' | 'danger' | 'success'
 *  - loading: renders skeleton tiles
 *  - error: string; when present an inline banner with Retry renders instead
 *  - onRetry: retry handler for the error banner
 *  - emptyMessage: shown when items is empty and not loading
 */
export default function SupportMetrics({ items = [], loading = false, error = '', onRetry, emptyMessage = 'No metrics yet.' }) {
  if (error) {
    return (
      <div className="error-banner" role="alert">
        <div className={styles.errorRow}>
          <span>{error}</span>
          {onRetry ? (
            <button type="button" className="btn-secondary btn-small" onClick={onRetry}>
              Retry
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={styles.grid} aria-busy="true" aria-live="polite">
        <span className={styles.srOnly}>Loading metrics…</span>
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className={styles.skeleton} />
        ))}
      </div>
    );
  }

  if (!items.length) {
    return <EmptyState title="Nothing to measure yet" description={emptyMessage} />;
  }

  return (
    <div className={styles.grid}>
      {items.map((item) => (
        <div key={item.key || item.label} className={`${styles.card} ${styles[item.tone] || ''}`}>
          <span className={styles.label}>{item.label}</span>
          <span className={styles.value}>{item.value ?? 0}</span>
          {item.sub ? <span className={styles.sub}>{item.sub}</span> : null}
          {item.hint ? <span className={styles.hint}>{item.hint}</span> : null}
        </div>
      ))}
    </div>
  );
}
