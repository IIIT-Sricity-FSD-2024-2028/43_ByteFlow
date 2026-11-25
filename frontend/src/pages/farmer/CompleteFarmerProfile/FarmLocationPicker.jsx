/**
 * FarmLocationPicker — "Use my current location" + manual fallback.
 *
 * Replaces the old FarmGpsButton path, which wrote coordinates to the weather
 * table only. Here the chosen point is shown, can be corrected, and must be
 * explicitly confirmed before the parent saves it.
 *
 * The coordinates represent the FARM, not the device: the copy says so, because
 * a farmer often registers from somewhere else.
 */
import { useState } from 'react';
import {
  GEOLOCATION_MESSAGES,
  getCurrentPositionSafe,
} from '../../../features/farmLocation/api';
import styles from './FarmLocationPicker.module.css';

export default function FarmLocationPicker({ value, onChange, disabled }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [accuracy, setAccuracy] = useState(null);
  const [source, setSource] = useState(value?.source || null);

  async function useCurrentLocation() {
    if (busy) return; // a second tap must not queue another request
    setBusy(true);
    setError('');
    const result = await getCurrentPositionSafe();
    setBusy(false);

    if (result.location) {
      const { latitude, longitude, accuracy: accuracyM } = result.location;
      setAccuracy(accuracyM ?? null);
      setSource('GPS');
      onChange({
        latitude: Number(latitude.toFixed(7)),
        longitude: Number(longitude.toFixed(7)),
        source: 'GPS',
      });
      return;
    }
    setError(GEOLOCATION_MESSAGES[result.error] || GEOLOCATION_MESSAGES.unavailable);
  }

  function updateCoordinate(field, raw) {
    const parsed = raw === '' ? '' : Number(raw);
    setSource('MANUAL');
    onChange({
      latitude: field === 'latitude' ? parsed : value?.latitude ?? '',
      longitude: field === 'longitude' ? parsed : value?.longitude ?? '',
      source: 'MANUAL',
    });
  }

  function clearPoint() {
    setAccuracy(null);
    setError('');
    setSource(null);
    onChange(null);
  }

  const hasPoint =
    value &&
    Number.isFinite(Number(value.latitude)) &&
    Number.isFinite(Number(value.longitude)) &&
    value.latitude !== '' &&
    value.longitude !== '';

  return (
    <div className={styles.wrap}>
      <div className={styles.headerRow}>
        <div>
          <h4 className={styles.title}>Farm position</h4>
          <p className={styles.subtitle}>
            This must be the position of your <strong>farm</strong>, not wherever you
            happen to be registering from. Nearby supervisors are matched to it.
          </p>
        </div>
        {hasPoint ? (
          <span className={styles.confirmed}>
            {source === 'GPS' ? '📡 GPS' : source === 'MAP' ? '🗺️ Map' : '✏️ Manual'}
          </span>
        ) : null}
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primaryBtn}
          onClick={useCurrentLocation}
          disabled={disabled || busy}
        >
          {busy ? (
            <>
              <span className={styles.spinner} aria-hidden="true" />
              Finding your location…
            </>
          ) : (
            <>📍 Use my current location</>
          )}
        </button>
        {hasPoint ? (
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={clearPoint}
            disabled={disabled}
          >
            Clear
          </button>
        ) : null}
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {hasPoint ? (
        <div className={styles.pointBox}>
          <div className={styles.pointRow}>
            <span className={styles.pointLabel}>Selected farm position</span>
            <strong className={styles.pointValue}>
              {Number(value.latitude).toFixed(5)}, {Number(value.longitude).toFixed(5)}
            </strong>
          </div>
          {accuracy ? (
            <p className={styles.accuracy}>Accuracy ±{accuracy} m from the device</p>
          ) : null}
          <p className={styles.pointHint}>
            Not your farm? Correct it with the coordinates below, or move the values
            until the point is on your farm.
          </p>
        </div>
      ) : (
        <p className={styles.empty}>
          No position selected yet. Use your current location, or enter the farm
          coordinates manually.
        </p>
      )}

      <details className={styles.manual} open={!hasPoint}>
        <summary>Enter coordinates manually</summary>
        <div className={styles.manualGrid}>
          <label className={styles.field}>
            <span>Latitude</span>
            <input
              type="number"
              step="0.0000001"
              min="-90"
              max="90"
              placeholder="e.g. 15.8281"
              value={value?.latitude ?? ''}
              disabled={disabled}
              onChange={(event) => updateCoordinate('latitude', event.target.value)}
            />
          </label>
          <label className={styles.field}>
            <span>Longitude</span>
            <input
              type="number"
              step="0.0000001"
              min="-180"
              max="180"
              placeholder="e.g. 78.0373"
              value={value?.longitude ?? ''}
              disabled={disabled}
              onChange={(event) => updateCoordinate('longitude', event.target.value)}
            />
          </label>
        </div>
        <p className={styles.hint}>
          Coordinates are validated on the server. A confirmed position is required
          before nearby supervisors can be shown.
        </p>
      </details>
    </div>
  );
}
