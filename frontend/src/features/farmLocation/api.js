/**
 * Farm location + nearby supervisor client.
 *
 * The saved farm location is the single source of truth: this module reads it
 * back from the server after every save, and never computes a nearby list from
 * coordinates held only in browser state.
 */
import { request } from '../../services/apiClient';

export const NEARBY_RADIUS_KM = 15;

/** The persisted farm location, or null when the farmer has not confirmed one. */
export const getFarmLocation = () => request('/farm-weather/farm-location');

/** Persist and confirm the farm location. Coordinates are validated server-side. */
export const confirmFarmLocation = (payload) =>
  request('/farm-weather/farm-location', { method: 'PUT', body: payload });

/** Supervisors within 15 km of the SAVED farm location, nearest first. */
export const getNearbySupervisors = (params = {}) => {
  const search = new URLSearchParams();
  if (params.radiusKm) search.set('radiusKm', String(params.radiusKm));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.offset) search.set('offset', String(params.offset));
  const qs = search.toString();
  return request(`/supervisions/nearby${qs ? `?${qs}` : ''}`);
};

/** Server-side re-check that one supervisor is still within the radius. */
export const checkSupervisorEligible = (supervisorId) =>
  request(`/supervisions/nearby/${supervisorId}/eligible`);

/**
 * Browser geolocation with every failure mode surfaced as a distinct code.
 * Mirrors the existing attendance helper but keeps the timeout configurable.
 */
export function getCurrentPositionSafe({ timeoutMs = 15000 } = {}) {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({ error: 'unsupported' });
  }
  // Geolocation is blocked outside a secure context; say so explicitly rather
  // than letting the browser fail with a generic permission error.
  if (
    typeof window !== 'undefined' &&
    window.isSecureContext === false &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname)
  ) {
    return Promise.resolve({ error: 'insecure_context' });
  }

  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ error: 'timeout' });
    }, timeoutMs);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const { latitude, longitude, accuracy } = position.coords;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
          resolve({ error: 'unavailable' });
          return;
        }
        resolve({
          location: {
            latitude,
            longitude,
            accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : undefined,
          },
        });
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const code = error?.code;
        resolve({
          error:
            code === 1
              ? 'permission_denied'
              : code === 3
                ? 'timeout'
                : 'unavailable',
        });
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}

export const GEOLOCATION_MESSAGES = {
  permission_denied:
    'Location permission denied. Allow location access, or enter your farm address manually below.',
  unavailable:
    'Unable to determine your current location. Try again, or enter the address manually.',
  timeout: 'The location request timed out. Please retry.',
  unsupported:
    'This browser does not support location access. Enter your farm address manually.',
  insecure_context:
    'Location access requires HTTPS or localhost. Enter your farm address manually.',
};

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
];
