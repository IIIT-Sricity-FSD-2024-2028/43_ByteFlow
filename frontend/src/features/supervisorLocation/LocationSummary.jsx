/**
 * Read-only location block used in the administrator review modal and in the
 * supervisor's own read-only verification states. Shows the exact point, the
 * source/accuracy and the human-readable address.
 */
import LocationMap from './LocationMap';
import styles from './supervisorLocation.module.css';

function sourceLabel(source) {
  if (source === 'GPS') return 'GPS';
  if (source === 'MANUAL') return 'Manual';
  if (source === 'LEGACY') return 'Legacy';
  return 'Not recorded';
}

export default function LocationSummary({
  workplace,
  showMap = true,
  compact = false,
  emptyMessage = 'No confirmed farm/service location is saved.',
}) {
  const complete = Boolean(workplace?.locationComplete);
  const latitude = workplace?.latitude ?? null;
  const longitude = workplace?.longitude ?? null;

  if (!complete) {
    return (
      <div className={styles.summary}>
        <p className={styles.warningBox} role="status">
          {emptyMessage}
        </p>
        {workplace?.setAt ? (
          <p className={styles.muted}>
            Last updated {new Date(workplace.setAt).toLocaleString()}
          </p>
        ) : null}
      </div>
    );
  }

  const address = [
    workplace.address,
    workplace.locality,
    workplace.city,
    workplace.district,
    workplace.state,
    workplace.pinCode,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className={styles.summary}>
      {showMap ? (
        <LocationMap
          latitude={latitude}
          longitude={longitude}
          interactive={false}
          height={compact ? 180 : 220}
          ariaLabel="Saved farm or service location"
        />
      ) : null}

      <div className={styles.summaryGrid}>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Coordinates</span>
          <span className={styles.summaryValue}>
            {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
          </span>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Source</span>
          <span className={styles.summaryValue}>
            <span
              className={`${styles.sourceBadge} ${
                workplace.source === 'GPS' ? styles.sourceGps : styles.sourceManual
              }`}
            >
              {sourceLabel(workplace.source)}
            </span>
          </span>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>GPS accuracy</span>
          <span className={styles.summaryValue}>
            {workplace.accuracyM !== null && workplace.accuracyM !== undefined
              ? `±${Math.round(workplace.accuracyM)} m`
              : 'Not supplied'}
          </span>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Last updated</span>
          <span className={styles.summaryValue}>
            {workplace.setAt ? new Date(workplace.setAt).toLocaleString() : '—'}
          </span>
        </div>
        <div className={`${styles.summaryItem} ${styles.full}`}>
          <span className={styles.summaryLabel}>Address</span>
          <span className={styles.summaryValue}>{address || '—'}</span>
        </div>
      </div>
    </div>
  );
}
