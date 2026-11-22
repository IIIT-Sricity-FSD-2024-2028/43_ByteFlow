import { useState } from 'react';
import { acknowledgeWeatherWarning, getMyWeatherWarnings } from './api';
import { RISK_LABEL, formatDateTime } from './constants';
import useLiveData from './useLiveData';
import styles from './FarmWeather.module.css';

const REFRESH_MS = 60_000;

/** Farmer side: warnings from the supervisor, shown even before payment. */
export default function FarmerWarningBanner() {
  const { data, error, reload } = useLiveData(getMyWeatherWarnings, REFRESH_MS);
  const [ackError, setAckError] = useState('');

  async function acknowledge(id) {
    setAckError('');
    try {
      await acknowledgeWeatherWarning(id);
      await reload();
    } catch (err) {
      setAckError(err?.message || 'Could not confirm. Try again.');
    }
  }

  if (error && !data) {
    return <p className={styles.notice} role="status">Weather warnings could not be loaded. Retrying shortly.</p>;
  }
  if (!data?.length) return null;

  return (
    <div className={styles.banners} aria-live="assertive">
      {data.map((warning) => (
        <article
          key={warning.id}
          className={`${styles.farm} ${styles[warning.severity]}`}
          role={warning.acknowledgedAt ? undefined : 'alert'}
        >
          <div className={styles.grow}>
            <span className={`${styles.badge} ${styles[warning.severity]}`}>{RISK_LABEL[warning.severity]}</span>
            <strong>⚠ {warning.title}</strong>
            <p className={styles.message}>{warning.message}</p>
            <span className={styles.muted}>
              From {warning.supervisorName} · until {formatDateTime(warning.validUntil)}
            </span>
          </div>
          {warning.acknowledgedAt ? (
            <span className={styles.muted}>✓ You confirmed this</span>
          ) : (
            <button type="button" className={styles.danger} onClick={() => acknowledge(warning.id)}>I have seen this</button>
          )}
        </article>
      ))}
      {ackError && <p className={styles.error} role="alert">{ackError}</p>}
    </div>
  );
}
