import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  farmerAttendanceLocationSlice,
  fetchFarmerAttendanceLocation,
  updateFarmerAttendanceLocation,
} from '../../features/farmerDashboard/farmerDashboardSlices';
import { getCurrentPositionSafe } from '../../utils/geolocation';
import styles from './AttendanceLocationCard.module.css';

/**
 * Lets farmers set the attendance geofence from their device's live location.
 */
export default function AttendanceLocationCard() {
  const dispatch = useDispatch();
  const locationState = useSelector((state) => state.farmerAttendanceLocation);
  const [coordinates, setCoordinates] = useState(null);
  const [validationError, setValidationError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [locationAccuracy, setLocationAccuracy] = useState(null);
  const [locationSource, setLocationSource] = useState('saved');
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [saved, setSaved] = useState('');
  const submittingRef = useRef(false);

  useEffect(() => {
    if (locationState.status === 'idle') dispatch(fetchFarmerAttendanceLocation());
  }, [dispatch, locationState.status]);

  useEffect(() => () => {
    dispatch(farmerAttendanceLocationSlice.clearMutationState());
  }, [dispatch]);

  useEffect(() => {
    const location = locationState.location?.location;
    if (location) {
      setCoordinates({
        latitude: Number(location.latitude),
        longitude: Number(location.longitude),
      });
      setLocationSource('saved');
    } else if (locationState.status === 'ready') {
      setCoordinates(null);
      setLocationSource('saved');
    }
  }, [locationState.location, locationState.status]);

  async function handleUseLiveLocation() {
    setLocationError('');
    setValidationError('');
    setSaved('');
    setDetectingLocation(true);
    try {
      const result = await getCurrentPositionSafe({ timeoutMs: 15000 });
      if (result.error) {
        const messages = {
          permission_denied: 'Location permission was denied. Allow location access in your browser and try again.',
          timeout: 'Could not get your live location in time. Move to an area with a clearer GPS signal and retry.',
          unavailable: 'Live location is unavailable on this device or browser.',
        };
        setLocationError(messages[result.error] || 'Could not get your live location.');
        return;
      }

      setCoordinates({
        latitude: result.location.latitude,
        longitude: result.location.longitude,
      });
      setLocationAccuracy(result.location.accuracy ?? null);
      setLocationSource('live');
      dispatch(farmerAttendanceLocationSlice.clearMutationState());
    } catch {
      setLocationError('Could not get your live location. Check your browser location settings and try again.');
    } finally {
      setDetectingLocation(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current || locationState.mutationStatus === 'saving') return;
    setValidationError('');
    setSaved('');
    if (!coordinates) {
      setValidationError('Use live location at your farm before saving.');
      return;
    }
    const savedRadius = Number(locationState.location?.location?.radiusMeters);
    const radius = Number.isFinite(savedRadius) && savedRadius >= 25 && savedRadius <= 5000
      ? savedRadius
      : 150;
    if (!Number.isFinite(radius) || radius < 25 || radius > 5000) {
      setValidationError('Radius must be between 25 and 5000 metres.');
      return;
    }
    submittingRef.current = true;
    try {
      await dispatch(updateFarmerAttendanceLocation({
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        radiusMeters: radius,
      })).unwrap();
      setLocationSource('saved');
      setSaved('Farm location saved for worker attendance check-ins.');
    } catch {
      setSaved('');
    } finally {
      submittingRef.current = false;
    }
  }

  const busy = locationState.mutationStatus === 'saving';
  const loading = locationState.status === 'loading' || locationState.status === 'idle';
  const configured = Boolean(locationState.location?.configured);
  const error = validationError || locationState.mutationError || locationState.error;

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <p className={styles.hint}>
        Set the farm location from your device while you are at the farm. Workers’ attendance
        check-ins will be verified against this saved location.
      </p>

      <div className={styles.status}>
        {loading
          ? 'Loading current configuration…'
          : locationSource === 'live'
            ? 'A new live location is selected but has not been saved yet.'
            : configured
              ? 'Farm location is saved and ready for attendance verification.'
              : 'Farm location has not been set yet.'}
      </div>

      {(error || locationError) && (
        <div className={styles.error} role="alert">
          {error || locationError}
        </div>
      )}
      {saved && (
        <div className={styles.success} role="status">
          {saved}
        </div>
      )}

      <div className={styles.locationPicker}>
        <div className={styles.locationDescription}>
          <strong>Farm location</strong>
          <span>
            {coordinates
              ? locationSource === 'live'
                ? 'Live location selected. Save to update your farm location.'
                : 'A saved farm location is configured.'
              : 'No farm location selected.'}
            {locationAccuracy !== null && locationSource === 'live'
              ? ` GPS accuracy: about ${locationAccuracy} metres.`
              : ''}
          </span>
        </div>
        <button
          type="button"
          className={styles.locationButton}
          onClick={handleUseLiveLocation}
          disabled={busy || detectingLocation || loading}
        >
          {detectingLocation ? 'Getting live location…' : 'Use my live location'}
        </button>
        <span className={styles.locationHint}>Stand at the farm when selecting its live location.</span>
      </div>

      <button type="submit" className="btn btn-primary" disabled={busy || detectingLocation || loading}>
        {busy ? 'Saving…' : 'Save farm location'}
      </button>
    </form>
  );
}
