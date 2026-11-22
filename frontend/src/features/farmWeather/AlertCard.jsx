import { LEVELS, RISK_LABEL, formatArea, formatDateTime } from './constants';
import styles from './FarmWeather.module.css';

/** The supervisor's latest warning that covers this hazard at this level or above. */
function findWarning(warnings, hazard) {
  return warnings.find(
    (warning) =>
      warning.hazardType === hazard.type &&
      LEVELS.indexOf(warning.severity) <= LEVELS.indexOf(hazard.level),
  );
}

export default function AlertCard({ farm, hazard, onNotify, onOpen }) {
  const { farmer, crops, warnings } = farm;
  const warning = findWarning(warnings, hazard);

  return (
    <li className={`${styles.farm} ${styles[hazard.level]}`} data-level={hazard.level}>
      <div className={styles.grow}>
        <span className={`${styles.badge} ${styles[hazard.level]}`}>{RISK_LABEL[hazard.level]}</span>
        <strong>{hazard.title}</strong>
        <span>{hazard.description}</span>
        <span>
          <b>{farmer.name}</b>
          {' · '}
          {[farmer.address?.villageTown, farmer.address?.district, farmer.address?.state].filter(Boolean).join(', ')}
          {farmer.phone && <>{' · '}<a href={`tel:${farmer.phone}`}>{farmer.phone}</a></>}
        </span>
        <span className={styles.muted}>
          {formatArea(farmer.farmArea, farmer.farmAreaUnit)}
          {' · Crops: '}{crops.join(', ') || 'none recorded'}
        </span>
        <span className={styles.muted}>
          {hazard.source}
          {hazard.validUntil && ` · until ${formatDateTime(hazard.validUntil)}`}
        </span>
        <strong className={warning ? styles.informed : styles.notInformed}>
          {!warning && 'Farmer not notified'}
          {warning && !warning.acknowledgedAt && `Sent to farmer ${formatDateTime(warning.createdAt)}, not seen yet`}
          {warning?.acknowledgedAt && `Farmer saw it ${formatDateTime(warning.acknowledgedAt)}`}
        </strong>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={() => onOpen(farmer.id)}>View farm</button>
        <button type="button" className={warning ? styles.secondary : styles.danger} onClick={() => onNotify({ farmer, hazard })}>
          {warning ? 'Notify again' : 'Notify farmer'}
        </button>
      </div>
    </li>
  );
}
