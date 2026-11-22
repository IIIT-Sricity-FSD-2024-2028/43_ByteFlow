import { RISK_LABEL, describeWeather, formatArea } from './constants';
import styles from './FarmWeather.module.css';

/** Weather Alerts page: the weather at every supervised farm, most dangerous first. */
export default function SupervisedFarmsPanel({ farms, onOpen }) {
  return (
    <section className={styles.panel} aria-label="Weather at supervised farms">
      <div className={styles.head}>
        <div>
          <h2>Weather at your farmers' farms</h2>
          <p>Based on each farm's location, not yours.</p>
        </div>
      </div>

      {farms.length === 0 && <p className={styles.muted}>Farmers appear here once you accept their request.</p>}

      {farms.length > 0 && (
        <ul className={styles.list}>
          {farms.map(({ farmer, crops, current, risk }) => (
            <li key={farmer.id} className={`${styles.farm} ${styles[risk]}`}>
              <div className={styles.grow}>
                <strong>{farmer.name}</strong>
                <span className={styles.muted}>
                  {[farmer.address?.villageTown, farmer.address?.district, farmer.address?.state].filter(Boolean).join(', ') || 'Location not provided'}
                  {' · '}{formatArea(farmer.farmArea, farmer.farmAreaUnit)}
                  {farmer.phone && <>{' · '}<a href={`tel:${farmer.phone}`}>{farmer.phone}</a></>}
                </span>
                <span className={styles.muted}>Crops: {crops.join(', ') || 'none recorded'}</span>
              </div>
              <div className={styles.now}>
                <strong>{current ? `${Math.round(current.temperature)}°C` : '--'}</strong>
                <span className={styles.muted}>{current ? describeWeather(current.code) : 'No weather data'}</span>
              </div>
              <span className={`${styles.badge} ${styles[risk]}`}>{RISK_LABEL[risk]}</span>
              <button type="button" className={styles.primary} onClick={() => onOpen(farmer.id)}>
                View farm
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
