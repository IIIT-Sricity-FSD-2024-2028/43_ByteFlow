/**
 * WorkplaceLocationCard — the supervisor's workplace / service location.
 *
 * This is the point the 15 km farmer search measures from. It is deliberately
 * separate from the farmer's farm pin: a supervisor registers from anywhere, so
 * the UI never assumes the device's current position is the workplace, and
 * nothing is saved until the supervisor confirms the point.
 *
 * The coordinates, not the typed address, are what the backend uses. Saving a
 * workplace does not by itself make a supervisor discoverable — farmers only
 * see approved, verified supervisors (the card says so).
 */
import { useEffect, useState } from 'react';
import { request as apiRequest } from '../../services/apiClient';
import {
  GEOLOCATION_MESSAGES,
  getCurrentPositionSafe,
  INDIAN_STATES,
} from '../../features/farmLocation/api';
import styles from './WorkplaceLocationCard.module.css';

const EMPTY = {
  address: '',
  locality: '',
  city: '',
  district: '',
  state: '',
  pinCode: '',
};

function toForm(source) {
  return {
    address: source?.address || '',
    locality: source?.locality || '',
    city: source?.city || '',
    district: source?.district || '',
    state: source?.state || '',
    pinCode: source?.pinCode || '',
  };
}

export default function WorkplaceLocationCard() {
  const [saved, setSaved] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [point, setPoint] = useState(null); // { latitude, longitude, accuracy?, source }
  const [manual, setManual] = useState({ latitude: '', longitude: '' });
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    let cancelled = false;
    apiRequest('/users/me/workplace')
      .then((data) => {
        if (cancelled) return;
        setSaved(data);
        setForm(toForm(data));
        if (data?.confirmed && data.latitude !== null && data.longitude !== null) {
          setPoint({
            latitude: Number(data.latitude),
            longitude: Number(data.longitude),
            source: data.source || 'MANUAL',
          });
          setManual({ latitude: String(data.latitude), longitude: String(data.longitude) });
        }
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(error.message || 'Could not load your workplace location.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function setField(key) {
    return (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  }

  async function useCurrentLocation() {
    if (gpsBusy) return;
    setGpsBusy(true);
    setGpsError('');
    setMessage('');
    const result = await getCurrentPositionSafe();
    setGpsBusy(false);
    if (!result.location) {
      setGpsError(GEOLOCATION_MESSAGES[result.error] || GEOLOCATION_MESSAGES.unavailable);
      return;
    }
    const { latitude, longitude, accuracy } = result.location;
    setPoint({
      latitude: Number(latitude.toFixed(7)),
      longitude: Number(longitude.toFixed(7)),
      accuracy: accuracy ?? null,
      source: 'GPS',
    });
    setManual({
      latitude: String(Number(latitude.toFixed(7))),
      longitude: String(Number(longitude.toFixed(7))),
    });
    setConfirmed(false);
  }

  function applyManual() {
    setMessage('');
    const latitude = Number(manual.latitude);
    const longitude = Number(manual.longitude);
    const next = [];
    if (manual.latitude === '' || !Number.isFinite(latitude)) next.push('Enter a latitude.');
    else if (latitude < -90 || latitude > 90) next.push('Latitude must be between -90 and 90.');
    if (manual.longitude === '' || !Number.isFinite(longitude)) next.push('Enter a longitude.');
    else if (longitude < -180 || longitude > 180) next.push('Longitude must be between -180 and 180.');
    setErrors(next);
    if (next.length) return;
    setPoint({
      latitude: Number(latitude.toFixed(7)),
      longitude: Number(longitude.toFixed(7)),
      source: 'MANUAL',
    });
    setConfirmed(false);
  }

  async function save() {
    setMessage('');
    const problems = [];
    if (!point) problems.push('Capture or enter your workplace coordinates first.');
    if (!form.address.trim()) problems.push('Enter the street address of your workplace.');
    if (!form.district.trim()) problems.push('Enter the district.');
    if (!form.state) problems.push('Select the state.');
    if (!/^[1-9][0-9]{5}$/.test(form.pinCode.trim())) {
      problems.push('PIN code must be 6 digits.');
    }
    if (!confirmed) problems.push('Tick the confirmation box before saving.');
    setErrors(problems);
    if (problems.length) return;

    setSaving(true);
    try {
      await apiRequest('/users/me/workplace', {
        method: 'PUT',
        body: {
          latitude: point.latitude,
          longitude: point.longitude,
          address: form.address.trim(),
          locality: form.locality.trim() || undefined,
          city: form.city.trim() || undefined,
          district: form.district.trim(),
          state: form.state,
          pinCode: form.pinCode.trim(),
          source: point.source || 'MANUAL',
        },
      });
      // The PUT returns the user row; read back the shaped workplace view so the
      // card renders the saved summary and the discoverability notice.
      const updated = await apiRequest('/users/me/workplace');
      setSaved(updated);
      setPoint({
        latitude: Number(updated.latitude),
        longitude: Number(updated.longitude),
        source: updated.source || point.source,
      });
      setForm(toForm(updated));
      setConfirmed(false);
      setMessage('Workplace location saved. It will be used for farmer matching.');
    } catch (error) {
      setErrors([error.message || 'The workplace location could not be saved.']);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className={styles.card}>Loading your workplace location…</div>;
  }

  if (loadError) {
    return (
      <div className={styles.card}>
        <h2 className={styles.cardTitle}>Workplace Location</h2>
        <p className={styles.error} role="alert">
          {loadError}
        </p>
      </div>
    );
  }

  const hasSavedPoint = Boolean(saved?.confirmed);
  const formattedSaved = hasSavedPoint
    ? [
        saved.address,
        saved.locality,
        saved.city,
        saved.district,
        saved.state,
        saved.pinCode,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <div className={styles.card}>
      <h2 className={styles.cardTitle}>Workplace Location</h2>
      <p className={styles.intro}>
        This is where you actually work as a supervisor — your office, farm clinic or service
        centre. Farmers within <strong>15 km</strong> of this point can find you. It is not
        necessarily where your device is right now, and farmers never see your live position.
      </p>

      {hasSavedPoint ? (
        <div className={styles.savedBox}>
          <div>
            <span className={styles.savedLabel}>Saved workplace</span>
            <strong className={styles.savedValue}>{formattedSaved}</strong>
            <span className={styles.savedCoords}>
              {Number(saved.latitude).toFixed(5)}, {Number(saved.longitude).toFixed(5)}
              {saved.source ? ` · ${saved.source}` : ''}
            </span>
          </div>
          <div className={styles.savedMeta}>
            {saved.setAt ? (
              <span>Updated {new Date(saved.setAt).toLocaleString()}</span>
            ) : null}
            {saved.discoverable ? (
              <span className={styles.live}>Visible to nearby farmers</span>
            ) : (
              <span className={styles.pending}>
                Saved, but not visible to farmers until your supervisor verification is approved.
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className={styles.empty} role="status">
          No workplace saved yet. Until you save one, no farmer can find you in the 15 km search.
        </p>
      )}

      <fieldset className={styles.fieldset}>
        <legend>1. The exact point</legend>
        <div className={styles.gpsRow}>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={useCurrentLocation}
            disabled={gpsBusy || saving}
          >
            {gpsBusy ? 'Reading your location…' : 'Use my current location'}
          </button>
          <span className={styles.hint}>Stand at your workplace when you use this.</span>
        </div>
        {gpsError ? (
          <p className={styles.error} role="alert">
            {gpsError}
          </p>
        ) : null}

        <div className={styles.manualGrid}>
          <label className={styles.field}>
            <span>Latitude</span>
            <input
              id="workplace-latitude"
              type="number"
              step="0.0000001"
              min="-90"
              max="90"
              value={manual.latitude}
              onChange={(event) => setManual((prev) => ({ ...prev, latitude: event.target.value }))}
              placeholder="e.g. 13.6288"
              disabled={saving}
            />
          </label>
          <label className={styles.field}>
            <span>Longitude</span>
            <input
              id="workplace-longitude"
              type="number"
              step="0.0000001"
              min="-180"
              max="180"
              value={manual.longitude}
              onChange={(event) => setManual((prev) => ({ ...prev, longitude: event.target.value }))}
              placeholder="e.g. 79.4192"
              disabled={saving}
            />
          </label>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={applyManual}
            disabled={saving}
          >
            Use these coordinates
          </button>
        </div>

        {point ? (
          <p className={styles.point}>
            Selected point: <strong>{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</strong>
            {point.source ? ` · ${point.source}` : ''}
            {point.accuracy ? ` · ±${point.accuracy} m` : ''}
          </p>
        ) : (
          <p className={styles.muted}>No point selected yet.</p>
        )}
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>2. The address</legend>
        <div className={styles.formGrid}>
          <label className={`${styles.field} ${styles.full}`}>
            <span>Address (building, street, landmark)</span>
            <input
              id="workplace-address"
              value={form.address}
              onChange={setField('address')}
              maxLength={300}
              placeholder="e.g. Plot 14, Market Road"
              disabled={saving}
            />
          </label>
          <label className={styles.field}>
            <span>Locality / village</span>
            <input
              id="workplace-locality"
              value={form.locality}
              onChange={setField('locality')}
              maxLength={120}
              disabled={saving}
            />
          </label>
          <label className={styles.field}>
            <span>City / town</span>
            <input id="workplace-city" value={form.city} onChange={setField('city')} maxLength={120} disabled={saving} />
          </label>
          <label className={styles.field}>
            <span>District</span>
            <input
              id="workplace-district"
              value={form.district}
              onChange={setField('district')}
              maxLength={120}
              disabled={saving}
            />
          </label>
          <label className={styles.field}>
            <span>State</span>
            <select id="workplace-state" value={form.state} onChange={setField('state')} disabled={saving}>
              <option value="">Select state</option>
              {form.state && !INDIAN_STATES.includes(form.state) ? (
                <option value={form.state}>{form.state}</option>
              ) : null}
              {INDIAN_STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span>PIN code</span>
            <input
              id="workplace-pin"
              value={form.pinCode}
              onChange={setField('pinCode')}
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit PIN"
              disabled={saving}
            />
          </label>
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>3. Confirm and save</legend>
        <label className={styles.confirmRow}>
          <input
            id="workplace-confirm"
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            disabled={saving}
          />
          I confirm this is my workplace / service location, and that the coordinates match the
          address above.
        </label>

        {errors.length > 0 ? (
          <ul className={styles.errorList} role="alert">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null}

        {message ? (
          <p className={styles.success} role="status">
            {message}
          </p>
        ) : null}

        <div className={styles.actions}>
          <button
            id="workplace-save"
            type="button"
            className={styles.primaryBtn}
            onClick={save}
            disabled={saving || !confirmed || !point}
          >
            {saving ? 'Saving…' : hasSavedPoint ? 'Update workplace location' : 'Save workplace location'}
          </button>
        </div>
      </fieldset>
    </div>
  );
}
