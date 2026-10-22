import { useEffect, useState } from 'react';
import { getFarmLocation, saveFarmLocation } from '../../services/endpoints';
import styles from './AttendanceLocationCard.module.css';

/**
 * Farmer settings card for the attendance geofence (Feature 6).
 * Without saved coordinates, worker check-ins are recorded as "not configured"
 * rather than pretending they were verified.
 */
export default function AttendanceLocationCard() {
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radiusMeters, setRadiusMeters] = useState('150');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await getFarmLocation();
        const payload = data?.data ?? data;
        if (!active) return;
        setConfigured(Boolean(payload?.configured));
        if (payload?.location) {
          setLatitude(String(payload.location.latitude ?? ''));
          setLongitude(String(payload.location.longitude ?? ''));
          setRadiusMeters(String(payload.location.radiusMeters ?? '150'));
        }
      } catch {
        /* leave blank for first-time setup */
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSaved('');
    const lat = Number(latitude);
    const lng = Number(longitude);
    const radius = Number(radiusMeters);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setError('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setError('Longitude must be between -180 and 180.');
      return;
    }
    if (!Number.isFinite(radius) || radius < 25 || radius > 5000) {
      setError('Radius must be between 25 and 5000 metres.');
      return;
    }
    setBusy(true);
    try {
      const data = await saveFarmLocation({ latitude: lat, longitude: lng, radiusMeters: radius });
      const payload = data?.data ?? data;
      setConfigured(Boolean(payload?.configured));
      setSaved('Attendance location saved.');
    } catch (err) {
      setError(err?.message || 'Could not save the attendance location.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <p className={styles.hint}>
        Workers' check-ins are compared with this point. If no coordinates are saved, check-ins are
        recorded as <strong>not location-verified</strong> — the app never invents a farm location.
      </p>

      <div className={styles.status}>
        {loading
          ? 'Loading current configuration…'
          : configured
            ? 'A farm attendance location is configured.'
            : 'No farm attendance location is configured yet.'}
      </div>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      {saved && (
        <div className={styles.success} role="status">
          {saved}
        </div>
      )}

      <div className={styles.grid}>
        <label className={styles.field}>
          <span>Latitude</span>
          <input
            id="farm-latitude"
            className="form-input"
            type="number"
            step="any"
            value={latitude}
            onChange={(e) => setLatitude(e.target.value)}
            placeholder="e.g. 13.6288"
            required
          />
        </label>
        <label className={styles.field}>
          <span>Longitude</span>
          <input
            id="farm-longitude"
            className="form-input"
            type="number"
            step="any"
            value={longitude}
            onChange={(e) => setLongitude(e.target.value)}
            placeholder="e.g. 79.4192"
            required
          />
        </label>
        <label className={styles.field}>
          <span>Allowed radius (metres)</span>
          <input
            id="farm-radius"
            className="form-input"
            type="number"
            min="25"
            max="5000"
            value={radiusMeters}
            onChange={(e) => setRadiusMeters(e.target.value)}
            required
          />
        </label>
      </div>

      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'Saving…' : 'Save attendance location'}
      </button>
    </form>
  );
}
