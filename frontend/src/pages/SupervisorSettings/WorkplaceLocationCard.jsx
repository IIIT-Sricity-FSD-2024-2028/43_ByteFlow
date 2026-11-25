/**
 * WorkplaceLocationCard — the supervisor's workplace / service location.
 *
 * The point is what farmer discovery measures from. Saving a workplace does not
 * by itself make a supervisor discoverable: farmers only see approved, verified
 * supervisors, and the card says so.
 *
 * The capture/confirm form is shared with the verification page so both paths
 * validate, label (GPS vs manual) and persist the same shape.
 */
import { useEffect, useState } from 'react';
import { getWorkplace, saveWorkplace } from '../../features/supervisorLocation/api';
import WorkplaceLocationForm from '../../features/supervisorLocation/WorkplaceLocationForm';
import styles from './WorkplaceLocationCard.module.css';

export default function WorkplaceLocationCard() {
  const [saved, setSaved] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getWorkplace()
      .then((data) => {
        if (cancelled) return;
        setSaved(data);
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

  const hasSavedPoint = Boolean(saved?.locationComplete);
  const radiusKm = saved?.maxRadiusKm ?? 15;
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
        This is where you actually work as a supervisor — your office, farm clinic
        or service centre. Farmers within <strong>{radiusKm} km</strong> of this
        point can find you once your verification is approved. It is not
        necessarily where your device is right now, and farmers never see your
        live position or exact coordinates.
      </p>

      {hasSavedPoint ? (
        <div className={styles.savedBox}>
          <div>
            <span className={styles.savedLabel}>Saved workplace</span>
            <strong className={styles.savedValue}>{formattedSaved}</strong>
            <span className={styles.savedCoords}>
              {Number(saved.latitude).toFixed(5)}, {Number(saved.longitude).toFixed(5)}
              {saved.source ? ` · ${saved.source}` : ''}
              {saved.accuracyM !== null && saved.accuracyM !== undefined
                ? ` · ±${Math.round(saved.accuracyM)} m`
                : ''}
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
                Saved, but not visible to farmers until your supervisor verification
                is approved.
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className={styles.empty} role="status">
          No workplace saved yet. Until you save one, no farmer can find you in the{' '}
          {radiusKm} km search.
        </p>
      )}

      <WorkplaceLocationForm
        initial={saved}
        onSave={saveWorkplace}
        onSaved={setSaved}
        saveLabel={
          hasSavedPoint ? 'Update workplace location' : 'Save workplace location'
        }
        accent="#15803d"
        idPrefix="workplace"
        intro="Use My Location, click the map, or enter the coordinates. Nothing is saved until you confirm the point and the address."
      />
    </div>
  );
}
