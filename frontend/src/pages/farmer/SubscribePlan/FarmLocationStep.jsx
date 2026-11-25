/**
 * Farm location, asked when the farmer requests a supervisor (not at sign-up).
 * The supervisor uses it for weather warnings and visits, and the land area
 * sets the plan price, so plans are shown only after it is saved.
 */
import { useEffect, useState } from 'react';
import * as api from '../../../services/endpoints';
import FarmGpsButton from '../../../features/farmWeather/FarmGpsButton';
import { AREA_UNITS, INDIAN_STATES } from '../../../features/farmWeather/constants';
import { confirmFarmLocation, getFarmLocation } from '../../../features/farmLocation/api';
import { getSession, patchSessionUser } from '../../../services/storage';
import styles from './SubscribePlan.module.css';

const EMPTY = { villageTown: '', district: '', state: '', pinCode: '', farmArea: '', farmAreaUnit: 'Acres' };

function fromProfile(fp) {
  const loc = fp?.location || {};
  return {
    villageTown: loc.villageTown || '',
    district: loc.district || '',
    state: loc.state || '',
    pinCode: loc.pinCode || '',
    farmArea: fp?.farmArea !== undefined && fp?.farmArea !== null ? String(fp.farmArea) : '',
    farmAreaUnit: fp?.farmAreaUnit || 'Acres',
  };
}

function problems(form, coordinates) {
  const errors = [];
  const hasPoint =
    coordinates &&
    Number.isFinite(Number(coordinates.latitude)) &&
    Number.isFinite(Number(coordinates.longitude)) &&
    coordinates.latitude !== '' &&
    coordinates.longitude !== '';
  if (!hasPoint) {
    errors.push('Set your farm position — use your current location or enter the coordinates.');
  }
  if (!form.villageTown.trim()) errors.push('Village / town is required.');
  if (!form.district.trim()) errors.push('District is required.');
  if (!form.state) errors.push('Please select your state.');
  if (!/^[1-9][0-9]{5}$/.test(form.pinCode.trim())) errors.push('PIN code must be 6 digits.');
  if (!(Number(form.farmArea) >= 0.01 && Number(form.farmArea) <= 100000)) errors.push('Enter a valid land area.');
  return errors;
}

/** Calls onReady(true) once a complete location is saved, onReady(false) while it is missing or being edited. */
export default function FarmLocationStep({ onReady }) {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState('loading'); // loading | editing | saved
  const [coordinates, setCoordinates] = useState(null);
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const userId = Number(getSession().userId) || null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let profile = null;
      try {
        profile = userId ? (await api.getUser(userId))?.farmerProfile : null;
      } catch {
        profile = null;
      }
      if (cancelled) return;
      const loaded = fromProfile(profile);
      // The confirmed farm location is the authoritative record. A farmer's
      // `GET /users/:id` payload is sanitised and may not carry `farmerProfile`,
      // so deriving readiness from it alone left returning farmers stuck on
      // this step even though their location was already saved.
      let savedLocation = null;
      try {
        savedLocation = await getFarmLocation();
      } catch {
        savedLocation = null;
      }
      if (cancelled) return;

      if (savedLocation?.confirmed) {
        const confirmedForm = {
          villageTown: savedLocation.villageTown || loaded.villageTown,
          district: savedLocation.district || loaded.district,
          state: savedLocation.state || loaded.state,
          pinCode: savedLocation.pinCode || loaded.pinCode,
          farmArea: loaded.farmArea,
          farmAreaUnit: loaded.farmAreaUnit,
        };
        setForm(confirmedForm);
        setCoordinates({
          latitude: savedLocation.latitude,
          longitude: savedLocation.longitude,
          source: savedLocation.source || 'MANUAL',
        });
        setStatus('saved');
        onReady(true);
        return;
      }

      setForm(loaded);
      const complete = problems(loaded, null).length === 0;
      setStatus(complete ? 'saved' : 'editing');
      onReady(complete);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  function edit() {
    setStatus('editing');
    onReady(false);
  }

  async function save(e) {
    e.preventDefault();
    const found = problems(form, coordinates);
    setErrors(found);
    if (found.length) return;
    setSaving(true);
    try {
      await api.updateFarmerProfile(userId, {
        location: {
          villageTown: form.villageTown.trim(),
          district: form.district.trim(),
          state: form.state,
          pinCode: form.pinCode.trim(),
        },
        farmArea: Number(form.farmArea),
        farmAreaUnit: form.farmAreaUnit,
      });
      // Confirm, do not merely record: only a confirmed pair is used for the
      // 15 km supervisor search.
      await confirmFarmLocation({
        latitude: Number(coordinates.latitude),
        longitude: Number(coordinates.longitude),
        source: coordinates.source || 'MANUAL',
        villageTown: form.villageTown.trim(),
        district: form.district.trim(),
        state: form.state,
        pinCode: form.pinCode.trim(),
      });
      patchSessionUser({ farmerProfileCompleted: true });
      setStatus('saved');
      onReady(true);
    } catch (err) {
      setErrors([err.message || 'Could not save your farm location.']);
    } finally {
      setSaving(false);
    }
  }

  if (status === 'loading') return <div className={styles.stateBox}>Loading your farm location…</div>;

  if (status === 'saved') {
    return (
      <div className={styles.locationSummary}>
        <div>
          <strong>Farm location:</strong>{' '}
          {[form.villageTown, form.district, form.state].filter(Boolean).join(', ')}
          {form.pinCode ? ` – ${form.pinCode}` : ''}
          {form.farmArea ? ` · ${form.farmArea} ${form.farmAreaUnit}` : ''}
        </div>
        <button type="button" className={styles.linkBtn} onClick={edit}>
          Change
        </button>
      </div>
    );
  }

  const states = form.state && !INDIAN_STATES.includes(form.state) ? [form.state, ...INDIAN_STATES] : INDIAN_STATES;

  return (
    <form className={styles.requestBox} onSubmit={save} noValidate style={{ marginBottom: 20 }}>
      <h3>Where is your farm?</h3>
      <p className={styles.locationNote}>
        The supervisor you request sees this, with your phone number, to warn you about bad weather and plan visits. Plan prices
        depend on your land area.
      </p>
      <div className={styles.locationGrid}>
        <label className={styles.field}>
          <span>Village / Town</span>
          <input value={form.villageTown} onChange={set('villageTown')} maxLength={100} placeholder="e.g. Sricity" />
        </label>
        <label className={styles.field}>
          <span>District</span>
          <input value={form.district} onChange={set('district')} maxLength={100} placeholder="e.g. Tirupati" />
        </label>
        <label className={styles.field}>
          <span>State</span>
          <select value={form.state} onChange={set('state')}>
            <option value="">Select state</option>
            {states.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>PIN Code</span>
          <input value={form.pinCode} onChange={set('pinCode')} inputMode="numeric" maxLength={6} placeholder="6-digit PIN code" />
        </label>
        <label className={styles.field}>
          <span>Land Area</span>
          <input type="number" min="0.01" step="any" value={form.farmArea} onChange={set('farmArea')} placeholder="e.g. 5" />
        </label>
        <label className={styles.field}>
          <span>Area Unit</span>
          <select value={form.farmAreaUnit} onChange={set('farmAreaUnit')}>
            {AREA_UNITS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>
      <FarmGpsButton value={coordinates} onChange={setCoordinates} />
      {errors.length > 0 && (
        <ul className={styles.locationErrors} role="alert">
          {errors.map((msg) => (
            <li key={msg}>{msg}</li>
          ))}
        </ul>
      )}
      <button type="submit" className={styles.primaryBtn} disabled={saving} style={{ marginTop: 12 }}>
        {saving ? 'Saving…' : 'Save and see plans'}
      </button>
    </form>
  );
}
