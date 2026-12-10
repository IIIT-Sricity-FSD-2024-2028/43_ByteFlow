// Whether a check-in was inside the farm's attendance circle. Never "verified" when the proof is missing.
import { haversineMeters } from '../crops/weather/geo.util';

export function verifyLocation(point: { latitude: number; longitude: number; radiusMeters: number } | null,
  location?: { latitude: number; longitude: number; accuracy?: number }, problem?: string) {
  if (problem) {
    return {
      status: problem === 'permission_denied' || problem === 'timeout' ? problem : 'location_unavailable',
      message: problem === 'permission_denied' ? 'Location permission was denied on the worker’s device.' : 'The worker’s location could not be read.',
    };
  }
  if (!point) return { status: 'not_configured', message: 'No attendance location is set for this farm, so check-ins cannot be location-verified.' };
  if (!location) return { status: 'location_unavailable', message: 'No location was captured for this check-in.' };
  const distanceMeters = Math.round(haversineMeters(point, location));
  const accuracyMeters = Math.round(location.accuracy ?? 0);
  const base = { distanceMeters, accuracyMeters };
  if (distanceMeters > point.radiusMeters) return { ...base, status: 'outside_radius', message: `${distanceMeters} m from the farm; allowed radius ${point.radiusMeters} m.` };
  if (accuracyMeters > point.radiusMeters) return { ...base, status: 'low_accuracy', message: `GPS accuracy ±${accuracyMeters} m is wider than the ${point.radiusMeters} m radius.` };
  return { ...base, status: 'verified', message: `Within the farm radius (${distanceMeters} m from the centre).` };
}
