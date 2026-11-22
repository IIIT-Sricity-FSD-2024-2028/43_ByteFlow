import { useState } from 'react';
import { getCurrentPositionSafe } from '../../utils/geolocation';
import styles from './FarmWeather.module.css';

const ERRORS = {
  permission_denied: 'Location permission was denied. Your address will be used instead.',
  timeout: 'Finding your position took too long. Try again, or your address will be used.',
  unavailable: 'Position unavailable. Your address will be used instead.',
};

/** Optional exact farm position; without it the typed address is looked up. */
export default function FarmGpsButton({ value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function capture() {
    setBusy(true);
    setError('');
    const result = await getCurrentPositionSafe();
    setBusy(false);
    if (result.location) {
      const { latitude, longitude } = result.location;
      onChange({ latitude, longitude });
    } else {
      setError(ERRORS[result.error] || ERRORS.unavailable);
    }
  }

  return (
    <div className={styles.gps}>
      {value ? (
        <p>
          ✓ Farm position added ({value.latitude.toFixed(3)}, {value.longitude.toFixed(3)}){' '}
          <button type="button" className={styles.link} onClick={() => onChange(null)}>Remove</button>
        </p>
      ) : (
        <>
          <button type="button" className={styles.secondary} onClick={capture} disabled={busy}>
            {busy ? 'Finding your position…' : 'I am at my farm: use this location'}
          </button>
          <p>Optional. Only use it while standing on your farm, for more accurate storm warnings.</p>
        </>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
}
