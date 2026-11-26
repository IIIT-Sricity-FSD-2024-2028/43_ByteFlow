import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { HAZARD_ADVICE, HAZARD_LABEL, LEVELS, RISK_LABEL } from './constants';
import { createWeatherWarning, selectFarmWeather } from './weatherSlice';
import styles from './FarmWeather.module.css';

function initialForm(hazard) {
  const hazardType = hazard.type || 'cyclone';
  return {
    hazardType,
    severity: LEVELS.includes(hazard.level) ? hazard.level : 'high',
    title: (hazard.title || `${HAZARD_LABEL[hazardType]} warning`).slice(0, 150),
    message: [hazard.description?.slice(0, 700), HAZARD_ADVICE[hazardType]].filter(Boolean).join('\n\n').slice(0, 1000),
    validHours: hazard.validUntil
      ? Math.min(168, Math.max(6, Math.ceil((new Date(hazard.validUntil) - Date.now()) / 3_600_000)))
      : 24,
  };
}

export default function WarnFarmerForm({ farmer, hazard, onClose, onSent }) {
  const dispatch = useDispatch();
  const { createStatus, createError } = useSelector(selectFarmWeather);
  const [form, setForm] = useState(() => initialForm(hazard));
  const [sent, setSent] = useState(false);
  const formRef = useRef(null);

  useEffect(() => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  function changeType(event) {
    const hazardType = event.target.value;
    setForm((prev) => ({
      ...prev,
      hazardType,
      // Replace the suggested wording, never what the supervisor typed.
      title: prev.title === `${HAZARD_LABEL[prev.hazardType]} warning` ? `${HAZARD_LABEL[hazardType]} warning` : prev.title,
      message: prev.message === HAZARD_ADVICE[prev.hazardType] ? HAZARD_ADVICE[hazardType] : prev.message,
    }));
  }

  async function submit(event) {
    event.preventDefault();
    const result = await dispatch(createWeatherWarning({
      farmerId: farmer.id,
      warning: { ...form, validHours: Number(form.validHours) },
    }));
    if (createWeatherWarning.fulfilled.match(result)) {
      setSent(true);
      onSent();
    }
  }

  if (sent) {
    return (
      <p className={styles.success} role="status">
        Notification sent to {farmer.name}'s FarmOps account. This is not an SMS
        {farmer.phone && <>, so if it is urgent also <a href={`tel:${farmer.phone}`}>call {farmer.phone}</a></>}.{' '}
        <button type="button" className={styles.link} onClick={onClose}>Close</button>
      </p>
    );
  }

  return (
    <form ref={formRef} className={styles.form} onSubmit={submit}>
      <h3>Notify {farmer.name}</h3>
      <p className={styles.muted}>Nothing is sent until you press Send notification.</p>
      <div className={styles.row}>
        <label>
          Danger
          <select value={form.hazardType} onChange={changeType}>
            {Object.entries(HAZARD_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          How serious
          <select value={form.severity} onChange={set('severity')}>
            {LEVELS.map((level) => <option key={level} value={level}>{RISK_LABEL[level]}</option>)}
          </select>
        </label>
        <label>
          Valid for (hours)
          <input type="number" min="1" max="168" step="1" required value={form.validHours} onChange={set('validHours')} />
        </label>
      </div>
      <label>
        Title
        <input maxLength={150} required value={form.title} onChange={set('title')} />
      </label>
      <label>
        What should the farmer do?
        <textarea rows={5} maxLength={1000} required value={form.message} onChange={set('message')} />
      </label>
      {createError && <p className={styles.error} role="alert">{createError}</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={onClose}>Cancel</button>
        <button type="submit" className={styles.danger} disabled={createStatus === 'saving'}>
          {createStatus === 'saving' ? 'Sending…' : 'Send notification'}
        </button>
      </div>
    </form>
  );
}
