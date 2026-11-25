/**
 * The complete "capture → check → confirm → save" block for a supervisor's
 * farm/service location. Shared by the verification form and the settings
 * card, so both validate and submit the same payload.
 */
import { useEffect, useRef, useState } from 'react';
import {
  INDIAN_STATES,
  emptyWorkplaceForm,
  workplaceToForm,
  workplaceToPoint,
} from './api';
import LocationPicker from './LocationPicker';
import styles from './supervisorLocation.module.css';

function signature(workplace) {
  if (!workplace) return '';
  return [
    workplace.latitude,
    workplace.longitude,
    workplace.accuracyM,
    workplace.source,
    workplace.address,
    workplace.locality,
    workplace.city,
    workplace.district,
    workplace.state,
    workplace.pinCode,
    workplace.setAt,
  ].join('|');
}

export default function WorkplaceLocationForm({
  initial,
  onSave,
  onSaved,
  disabled = false,
  saveLabel = 'Save location',
  accent = '#15803d',
  allowReverseLookup = true,
  allowGps = true,
  idPrefix = 'workplace',
  intro,
}) {
  const [point, setPoint] = useState(() => workplaceToPoint(initial));
  const [form, setForm] = useState(() =>
    initial ? workplaceToForm(initial) : emptyWorkplaceForm(),
  );
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const [message, setMessage] = useState('');
  const lastSignature = useRef(signature(initial));

  useEffect(() => {
    const next = signature(initial);
    if (next === lastSignature.current) return;
    lastSignature.current = next;
    setPoint(workplaceToPoint(initial));
    setForm(initial ? workplaceToForm(initial) : emptyWorkplaceForm());
    setConfirmed(false);
  }, [initial]);

  function setField(key) {
    return (event) =>
      setForm((prev) => ({ ...prev, [key]: event.target.value }));
  }

  function handleSuggestedAddress(address) {
    setForm((prev) => ({
      address:
        prev.address.trim() ||
        (address.displayName ? String(address.displayName).slice(0, 300) : ''),
      locality: prev.locality || address.locality || '',
      city: prev.city || address.city || '',
      district: prev.district || address.district || '',
      state:
        prev.state ||
        (address.state && INDIAN_STATES.includes(address.state)
          ? address.state
          : ''),
      pinCode:
        prev.pinCode ||
        (/^[1-9][0-9]{5}$/.test(address.pinCode || '') ? address.pinCode : ''),
    }));
    setMessage('Address suggested from the point — check it before saving.');
  }

  async function save() {
    setMessage('');
    const problems = [];
    if (!point) problems.push('Capture or select your location on the map first.');
    if (!form.address.trim()) {
      problems.push('Enter the address of your farm/service location.');
    }
    if (!form.district.trim()) problems.push('Enter the district.');
    if (!form.state) problems.push('Select the state.');
    if (!/^[1-9][0-9]{5}$/.test(form.pinCode.trim())) {
      problems.push('PIN code must be 6 digits and cannot start with 0.');
    }
    if (!confirmed) {
      problems.push('Tick the confirmation box before saving.');
    }
    setErrors(problems);
    if (problems.length) return;

    setSaving(true);
    try {
      const saved = await onSave({
        latitude: point.latitude,
        longitude: point.longitude,
        accuracyM:
          point.source === 'GPS' && point.accuracyM !== null
            ? point.accuracyM
            : undefined,
        address: form.address.trim(),
        locality: form.locality.trim() || undefined,
        city: form.city.trim() || undefined,
        district: form.district.trim(),
        state: form.state,
        pinCode: form.pinCode.trim(),
        source: point.source || 'MANUAL',
      });
      setPoint(workplaceToPoint(saved) || point);
      setForm(workplaceToForm(saved));
      lastSignature.current = signature(saved);
      setConfirmed(false);
      setMessage(
        saved?.locationComplete
          ? 'Location saved. It will be used for farmer discovery and verification.'
          : 'Location saved.',
      );
      onSaved?.(saved);
    } catch (error) {
      setErrors([error.message || 'The location could not be saved.']);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.form}>
      {intro ? <p className={styles.intro}>{intro}</p> : null}

      <fieldset className={styles.fieldset}>
        <legend>1. The exact point</legend>
        <LocationPicker
          value={point}
          onChange={setPoint}
          disabled={disabled || saving}
          onAddressSuggested={allowReverseLookup ? handleSuggestedAddress : undefined}
          idPrefix={idPrefix}
          accent={accent}
          allowGps={allowGps}
        />
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>2. The address</legend>
        <div className={styles.formGrid}>
          <label className={`${styles.field} ${styles.full}`}>
            <span>Address (building, street, landmark)</span>
            <input
              id={`${idPrefix}-address`}
              value={form.address}
              onChange={setField('address')}
              maxLength={300}
              placeholder="e.g. Plot 14, Market Road"
              disabled={disabled || saving}
            />
          </label>
          <label className={styles.field}>
            <span>Locality / village</span>
            <input
              id={`${idPrefix}-locality`}
              value={form.locality}
              onChange={setField('locality')}
              maxLength={120}
              disabled={disabled || saving}
            />
          </label>
          <label className={styles.field}>
            <span>City / town</span>
            <input
              id={`${idPrefix}-city`}
              value={form.city}
              onChange={setField('city')}
              maxLength={120}
              disabled={disabled || saving}
            />
          </label>
          <label className={styles.field}>
            <span>District</span>
            <input
              id={`${idPrefix}-district`}
              value={form.district}
              onChange={setField('district')}
              maxLength={120}
              disabled={disabled || saving}
            />
          </label>
          <label className={styles.field}>
            <span>State</span>
            <select
              id={`${idPrefix}-state`}
              value={form.state}
              onChange={setField('state')}
              disabled={disabled || saving}
            >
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
              id={`${idPrefix}-pin`}
              value={form.pinCode}
              onChange={setField('pinCode')}
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit PIN"
              disabled={disabled || saving}
            />
          </label>
        </div>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend>3. Confirm and save</legend>
        <label className={styles.confirmRow}>
          <input
            id={`${idPrefix}-confirm`}
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            disabled={disabled || saving}
          />
          I confirm this is my farm/service location, and that the coordinates
          match the address above.
        </label>

        {errors.length > 0 ? (
          <ul className={styles.errorList} role="alert">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null}
        {message ? (
          <p className={styles.notice} role="status">
            {message}
          </p>
        ) : null}

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primaryBtn}
            style={{ background: accent }}
            onClick={save}
            disabled={disabled || saving || !confirmed || !point}
          >
            {saving ? 'Saving…' : saveLabel}
          </button>
        </div>
      </fieldset>
    </div>
  );
}
