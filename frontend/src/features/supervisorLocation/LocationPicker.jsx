/**
 * Point selection for a supervisor's service location.
 *
 * Three ways to choose the same point, all writing the same value:
 *   1. "Use My Location" (browser GPS)
 *   2. click / drag the map pin
 *   3. type latitude and longitude
 *
 * The address fields and the confirm/save step live in WorkplaceLocationForm;
 * this component only decides the coordinate pair and its provenance.
 */
import { useEffect, useState } from 'react';
import {
  GEOLOCATION_MESSAGES,
  GPS_ACCURACY_WARN_M,
  getCurrentPositionSafe,
  reverseLookup,
} from './api';
import LocationMap from './LocationMap';
import styles from './supervisorLocation.module.css';

export default function LocationPicker({
  value,
  onChange,
  disabled = false,
  onAddressSuggested,
  idPrefix = 'workplace',
  accent = '#15803d',
  allowGps = true,
}) {
  const [manual, setManual] = useState({
    latitude: value ? String(value.latitude) : '',
    longitude: value ? String(value.longitude) : '',
  });
  const [gpsBusy, setGpsBusy] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!value) return;
    setManual({
      latitude: String(value.latitude),
      longitude: String(value.longitude),
    });
  }, [value?.latitude, value?.longitude]);

  async function useMyLocation() {
    if (gpsBusy || disabled) return;
    setGpsBusy(true);
    setError('');
    setWarning('');
    setNotice('');
    const result = await getCurrentPositionSafe();
    setGpsBusy(false);
    if (!result.location) {
      setError(GEOLOCATION_MESSAGES[result.error] || GEOLOCATION_MESSAGES.unavailable);
      return;
    }
    const { latitude, longitude, accuracy } = result.location;
    const point = {
      latitude: Number(latitude.toFixed(7)),
      longitude: Number(longitude.toFixed(7)),
      accuracyM: Number.isFinite(accuracy) ? accuracy : null,
      source: 'GPS',
    };
    onChange(point);
    setNotice('Location detected successfully.');
    if (point.accuracyM !== null && point.accuracyM > GPS_ACCURACY_WARN_M) {
      setWarning(
        `GPS accuracy is ±${Math.round(point.accuracyM)} m. You can retry outdoors, or select the point on the map / enter coordinates manually.`,
      );
    }
    if (onAddressSuggested) {
      const suggestion = await reverseLookup(point.latitude, point.longitude).catch(
        () => null,
      );
      if (suggestion?.available && suggestion.address) {
        onAddressSuggested(suggestion.address);
      }
    }
  }

  function applyManual() {
    setError('');
    setWarning('');
    setNotice('');
    const latitude = Number(manual.latitude);
    const longitude = Number(manual.longitude);
    if (manual.latitude === '' || !Number.isFinite(latitude)) {
      setError('Enter a latitude.');
      return;
    }
    if (latitude < -90 || latitude > 90) {
      setError('Latitude must be between -90 and 90.');
      return;
    }
    if (manual.longitude === '' || !Number.isFinite(longitude)) {
      setError('Enter a longitude.');
      return;
    }
    if (longitude < -180 || longitude > 180) {
      setError('Longitude must be between -180 and 180.');
      return;
    }
    onChange({
      latitude: Number(latitude.toFixed(7)),
      longitude: Number(longitude.toFixed(7)),
      accuracyM: null,
      source: 'MANUAL',
    });
    setNotice('Manual point selected.');
  }

  function updateFromMap(point) {
    setError('');
    setWarning('');
    setNotice('Point selected on the map.');
    onChange(point);
  }

  async function lookupAddress() {
    if (!value || lookupBusy || !onAddressSuggested) return;
    setLookupBusy(true);
    setError('');
    const suggestion = await reverseLookup(value.latitude, value.longitude).catch(
      () => null,
    );
    setLookupBusy(false);
    if (suggestion?.available && suggestion.address) {
      onAddressSuggested(suggestion.address);
      setNotice('Address suggested from the selected point — check it before saving.');
    } else {
      setNotice('No address suggestion is available. Enter the address manually.');
    }
  }

  return (
    <div className={styles.picker}>
      <div className={styles.gpsRow}>
        {allowGps ? (
          <button
            type="button"
            className={styles.primaryBtn}
            style={{ background: accent }}
            onClick={useMyLocation}
            disabled={disabled || gpsBusy}
          >
            {gpsBusy ? 'Reading your location…' : 'Use My Location'}
          </button>
        ) : null}
        <span className={styles.hint}>
          {allowGps
            ? 'Stand at the service location when you use this.'
            : 'Choose the point on the map or enter coordinates confirmed with the supervisor. Do not use your own device location.'}
        </span>
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      <LocationMap
        latitude={value?.latitude}
        longitude={value?.longitude}
        onChange={updateFromMap}
        interactive={!disabled}
        height={240}
        ariaLabel="Select the farm or service location on the map"
      />

      <p className={styles.mapHint}>
        Click the map or drag the pin to adjust the point. Coordinates are saved
        only after you confirm them below.
      </p>

      <div className={styles.manualGrid}>
        <label className={styles.field}>
          <span>Latitude</span>
          <input
            id={`${idPrefix}-latitude`}
            type="number"
            step="0.0000001"
            min="-90"
            max="90"
            value={manual.latitude}
            onChange={(event) =>
              setManual((prev) => ({ ...prev, latitude: event.target.value }))
            }
            placeholder="e.g. 15.8281"
            disabled={disabled}
          />
        </label>
        <label className={styles.field}>
          <span>Longitude</span>
          <input
            id={`${idPrefix}-longitude`}
            type="number"
            step="0.0000001"
            min="-180"
            max="180"
            value={manual.longitude}
            onChange={(event) =>
              setManual((prev) => ({ ...prev, longitude: event.target.value }))
            }
            placeholder="e.g. 78.0373"
            disabled={disabled}
          />
        </label>
        <button
          type="button"
          className={styles.secondaryBtn}
          onClick={applyManual}
          disabled={disabled}
        >
          Use these coordinates
        </button>
      </div>

      {value ? (
        <div className={styles.pointRow}>
          <span
            className={`${styles.sourceBadge} ${
              value.source === 'GPS' ? styles.sourceGps : styles.sourceManual
            }`}
          >
            {value.source === 'GPS' ? 'GPS' : 'Manual'}
          </span>
          <span className={styles.pointText}>
            {Number(value.latitude).toFixed(5)}, {Number(value.longitude).toFixed(5)}
            {value.accuracyM !== null && value.accuracyM !== undefined
              ? ` · ±${Math.round(value.accuracyM)} m`
              : ''}
          </span>
          {onAddressSuggested ? (
            <button
              type="button"
              className={styles.linkBtn}
              onClick={lookupAddress}
              disabled={disabled || lookupBusy}
            >
              {lookupBusy ? 'Looking up…' : 'Suggest address from point'}
            </button>
          ) : null}
        </div>
      ) : (
        <p className={styles.muted}>No point selected yet.</p>
      )}

      {notice ? (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      ) : null}
      {warning ? (
        <p className={styles.warning} role="alert">
          {warning}
        </p>
      ) : null}
    </div>
  );
}
