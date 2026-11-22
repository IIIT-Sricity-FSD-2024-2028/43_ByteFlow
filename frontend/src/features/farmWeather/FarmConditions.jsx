import { useState } from 'react';
import WarnFarmerForm from './WarnFarmerForm';
import { RISK_LABEL, describeWeather, formatDateTime } from './constants';
import styles from './FarmWeather.module.css';

const SOURCE_LABEL = {
  forecast: 'weather forecast',
  officialAlerts: 'official IMD / NDMA alerts',
  cyclones: 'cyclone tracker',
};

const PRECISION_LABEL = {
  gps: 'exact position shared by the farmer',
  village: "farmer's village",
  district: 'district centre only, so local weather may differ',
};

/** Weather, hazards and the warning history for one supervised farm. */
export default function FarmConditions({ farmer, weather, warnings, onChanged }) {
  const [draft, setDraft] = useState(null);
  const { location, forecast, hazards, risk, sources } = weather;
  const failed = Object.keys(sources).filter((key) => !sources[key]);

  return (
    <section className={styles.panel} aria-label="Weather at this farm">
      <div className={styles.head}>
        <div>
          <h2>Weather at {farmer.name}'s farm</h2>
          {location && (
            <p>
              Location: {PRECISION_LABEL[location.precision]}{' · '}
              <a
                href={`https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=12/${location.latitude}/${location.longitude}`}
                target="_blank"
                rel="noreferrer"
              >
                View map
              </a>
            </p>
          )}
        </div>
        <span className={`${styles.badge} ${styles[risk]}`}>{RISK_LABEL[risk]}</span>
        <button type="button" className={styles.danger} onClick={() => setDraft({ openedAt: Date.now() })}>Notify farmer</button>
      </div>

      {!location && (
        <p className={styles.notice} role="status">
          This farm could not be located, so its weather is unknown. Ask the farmer to check their village,
          district and state, or to share the farm's position from their profile.
        </p>
      )}
      {location && failed.length > 0 && (
        <p className={styles.notice} role="status">
          Could not reach: {failed.map((key) => SOURCE_LABEL[key]).join(', ')}. There may be dangers not shown here.
        </p>
      )}

      {hazards.length > 0 && (
        <ul className={styles.list}>
          {hazards.map((hazard) => (
            <li key={hazard.id} className={`${styles.farm} ${styles[hazard.level]}`}>
              <div className={styles.grow}>
                <strong>{hazard.title}</strong>
                <span>{hazard.description}</span>
                <span className={styles.muted}>
                  {hazard.source}
                  {hazard.validUntil && ` · until ${formatDateTime(hazard.validUntil)}`}
                  {hazard.url?.startsWith('https://') && (
                    <>{' · '}<a href={hazard.url} target="_blank" rel="noreferrer">Source</a></>
                  )}
                </span>
              </div>
              <button type="button" className={styles.primary} onClick={() => setDraft({ ...hazard, openedAt: Date.now() })}>Notify farmer about this</button>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <WarnFarmerForm
          key={draft.openedAt}
          farmer={farmer}
          hazard={draft}
          onClose={() => setDraft(null)}
          onSent={onChanged}
        />
      )}

      {forecast && (
        <>
          <dl className={styles.metrics}>
            <div><dt>Now</dt><dd>{forecast.current.temperature}°C, {describeWeather(forecast.current.code)}</dd></div>
            <div><dt>Humidity</dt><dd>{forecast.current.humidity}%</dd></div>
            <div><dt>Rain</dt><dd>{forecast.current.rainMm} mm</dd></div>
            <div><dt>Wind (gusts)</dt><dd>{forecast.current.windKmh} ({forecast.current.windGustKmh}) km/h</dd></div>
          </dl>
          <div className={styles.days}>
            {forecast.days.map((day) => (
              <div key={day.date} className={styles.day}>
                <strong>{new Date(`${day.date}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}</strong>
                <span>{describeWeather(day.code)}</span>
                <span>{day.maxTemp ?? '--'}° / {day.minTemp ?? '--'}°</span>
                <span>Rain {day.rainMm ?? '--'} mm</span>
                <span>Gusts {day.windGustKmh ?? '--'} km/h</span>
              </div>
            ))}
          </div>
          <p className={styles.muted}>
            {forecast.stale ? 'Showing the last forecast received, at ' : 'Updated '}
            {formatDateTime(forecast.fetchedAt)} IST. Forecast by{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>.
          </p>
        </>
      )}

      {warnings.length > 0 && (
        <div>
          <h3>Warnings you sent</h3>
          <ul className={styles.history}>
            {warnings.map((warning) => (
              <li key={warning.id}>
                <span>{formatDateTime(warning.createdAt)}: {warning.title}</span>
                <strong>{warning.acknowledgedAt ? `Seen ${formatDateTime(warning.acknowledgedAt)}` : 'Not acknowledged yet'}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
