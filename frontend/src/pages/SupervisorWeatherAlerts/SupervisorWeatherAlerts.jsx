/**
 * Supervisor Weather Alerts: alerts for every supervised farm in low / medium /
 * high. Nothing here reaches a farmer until the supervisor presses Send.
 */
import { useState } from 'react';
import AlertCard from '../../features/farmWeather/AlertCard';
import AlertRulesTable from '../../features/farmWeather/AlertRulesTable';
import SupervisedFarmsPanel from '../../features/farmWeather/SupervisedFarmsPanel';
import WarnFarmerForm from '../../features/farmWeather/WarnFarmerForm';
import { LEVELS, RISK_LABEL } from '../../features/farmWeather/constants';
import useSupervisedFarms from '../../features/farmWeather/useSupervisedFarms';
import styles from './SupervisorWeatherAlerts.module.css';

const FILTERS = ['all', ...LEVELS];

export default function SupervisorWeatherAlerts({ onBack, onNavigate, params }) {
  const { farms, alerts, counts, error, reload } = useSupervisedFarms();
  const [draft, setDraft] = useState(null);

  // Kept in the URL so a notification can open the right category.
  const filter = LEVELS.includes(params?.level) ? params.level : 'all';
  const shown = filter === 'all' ? alerts : alerts.filter(({ hazard }) => hazard.level === filter);
  const unchecked = (farms || []).filter((farm) => Object.values(farm.sources).includes(false));
  const openFarm = (id) => onNavigate('farmer-details', { id });

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.button} onClick={onBack} aria-label="Back to dashboard">←</button>
        <div className={styles.title}>
          <h1>Weather Alerts</h1>
          <p>Only you see these alerts. A farmer is told only when you send a notification.</p>
        </div>
        <button type="button" className={styles.button} onClick={reload}>Refresh</button>
      </header>

      <div className={styles.filters}>
        {FILTERS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            className={`${styles.filter} ${styles[key]}`}
            onClick={() => onNavigate('weather-alerts', key === 'all' ? undefined : { level: key })}
          >
            <strong>{farms ? (key === 'all' ? alerts.length : counts[key]) : '-'}</strong>
            <span>{key === 'all' ? 'All alerts' : RISK_LABEL[key]}</span>
          </button>
        ))}
      </div>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {unchecked.length > 0 && (
        <p className={styles.notice} role="status">
          Could not fully check the weather for {unchecked.map((farm) => farm.farmer.name).join(', ')}.
          No alert for these farms does not mean they are safe.
        </p>
      )}

      {draft && (
        <WarnFarmerForm
          key={draft.openedAt}
          farmer={draft.farmer}
          hazard={draft.hazard}
          onClose={() => setDraft(null)}
          onSent={reload}
        />
      )}

      {!farms && !error && <p className={styles.empty}>Checking the weather at each farm…</p>}
      {farms && shown.length === 0 && (
        <p className={styles.empty}>
          No {filter === 'all' ? '' : `${filter} `}alerts at your farmers' farms right now.
        </p>
      )}
      {shown.length > 0 && (
        <ul className={styles.alerts}>
          {shown.map(({ farm, hazard }) => (
            <AlertCard
              key={`${farm.farmer.id}:${hazard.id}`}
              farm={farm}
              hazard={hazard}
              onNotify={(next) => setDraft({ ...next, openedAt: Date.now() })}
              onOpen={openFarm}
            />
          ))}
        </ul>
      )}

      <AlertRulesTable />
      {farms && <SupervisedFarmsPanel farms={farms} onOpen={openFarm} />}
    </div>
  );
}
