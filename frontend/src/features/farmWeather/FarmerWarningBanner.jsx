import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import useSocketEvent from '../../hooks/useSocketEvent';
import { RISK_LABEL, formatDateTime } from './constants';
import {
  fetchMyWeatherWarnings,
  selectFarmWeather,
  updateWeatherWarning,
} from './weatherSlice';
import styles from './FarmWeather.module.css';

const REFRESH_MS = 60_000;

/** Farmer side: warnings from the supervisor, shown even before payment. */
export default function FarmerWarningBanner() {
  const dispatch = useDispatch();
  const { myWarnings: data, myWarningsStatus, myWarningsError, acknowledgeStatusById, acknowledgeError } =
    useSelector(selectFarmWeather);
  const reload = useCallback(() => dispatch(fetchMyWeatherWarnings()), [dispatch]);

  useEffect(() => {
    reload();
    const timer = setInterval(reload, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);
  useSocketEvent('weather-warnings:change', reload);

  if (myWarningsStatus === 'error' && !data) {
    return <p className={styles.notice} role="status">{myWarningsError || 'Weather warnings could not be loaded. Retrying shortly.'}</p>;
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
            <button
              type="button"
              className={styles.danger}
              disabled={acknowledgeStatusById[String(warning.id)] === 'saving'}
              onClick={() => dispatch(updateWeatherWarning(warning.id))}
            >
              {acknowledgeStatusById[String(warning.id)] === 'saving' ? 'Confirming…' : 'I have seen this'}
            </button>
          )}
        </article>
      ))}
      {acknowledgeError && <p className={styles.error} role="alert">{acknowledgeError}</p>}
    </div>
  );
}
