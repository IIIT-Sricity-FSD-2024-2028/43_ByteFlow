import useSupervisedFarms from './useSupervisedFarms';
import styles from './FarmWeather.module.css';

/** Supervisor dashboard link to the Weather Alerts page. */
export default function WeatherAlertsButton({ onClick }) {
  const { alerts, counts } = useSupervisedFarms();
  const summary = counts.high ? `${counts.high} high` : alerts.length || '';

  return (
    <button type="button" className={`${styles.alertsButton} ${counts.high ? styles.high : ''}`} onClick={onClick}>
      ⚠ Weather Alerts
      {summary !== '' && <span className={styles.count}>{summary}</span>}
    </button>
  );
}
