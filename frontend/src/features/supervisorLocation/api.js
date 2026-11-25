/**
 * Supervisor service location client.
 *
 * The persisted workplace on the server is the single source of truth. The
 * browser holds a point only while the supervisor is editing it; nothing is
 * saved until the explicit confirm action.
 */
import { request } from '../../services/apiClient';

export {
  GEOLOCATION_MESSAGES,
  INDIAN_STATES,
  getCurrentPositionSafe,
} from '../farmLocation/api';

/** Above this accuracy (metres) the UI warns and suggests retrying/manual. */
export const GPS_ACCURACY_WARN_M = 1000;

export const getWorkplace = () => request('/users/me/workplace');

export const saveWorkplace = (payload) =>
  request('/users/me/workplace', { method: 'PUT', body: payload });

/** Authorised verification-admin backfill for an existing supervisor. */
export const saveWorkplaceForSupervisor = (supervisorId, payload) =>
  request(`/users/${supervisorId}/workplace`, { method: 'PUT', body: payload });

/** Optional address suggestion; a failed lookup returns { available: false }. */
export function reverseLookup(latitude, longitude) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
  });
  return request(`/users/me/workplace/reverse-geocode?${params.toString()}`);
}

export function emptyWorkplaceForm() {
  return {
    address: '',
    locality: '',
    city: '',
    district: '',
    state: '',
    pinCode: '',
  };
}

export function workplaceToForm(workplace) {
  return {
    address: workplace?.address || '',
    locality: workplace?.locality || '',
    city: workplace?.city || '',
    district: workplace?.district || '',
    state: workplace?.state || '',
    pinCode: workplace?.pinCode || '',
  };
}

export function workplaceToPoint(workplace) {
  if (
    !workplace?.confirmed ||
    workplace.latitude === null ||
    workplace.latitude === undefined ||
    workplace.longitude === null ||
    workplace.longitude === undefined
  ) {
    return null;
  }
  return {
    latitude: Number(workplace.latitude),
    longitude: Number(workplace.longitude),
    accuracyM:
      workplace.accuracyM === null || workplace.accuracyM === undefined
        ? null
        : Number(workplace.accuracyM),
    source: workplace.source || 'MANUAL',
  };
}
