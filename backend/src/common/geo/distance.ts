/**
 * Geographic helpers for the 15 km supervisor search.
 *
 * PostGIS is not installed in this deployment (checked: no postgis extension in
 * the byteflow database), so the search uses an indexed bounding-box prefilter
 * in SQL followed by an exact Haversine calculation. The pure functions here
 * are shared by the API, the selection re-check and the tests, so the distance
 * the farmer sees is computed by exactly the same code that decides
 * eligibility.
 */

export const EARTH_RADIUS_KM = 6371.0088;

/** Product default for farmer discovery, used when no env override exists. */
export const DEFAULT_NEARBY_RADIUS_KM = 15;

/**
 * Hard server-side ceiling. Discovery is clamped to the centrally configured
 * radius; a client can never request a wider search than the product allows.
 *
 * @deprecated read the live value with `configuredRadiusKm()`.
 */
export const MAX_NEARBY_RADIUS_KM = DEFAULT_NEARBY_RADIUS_KM;

/**
 * The centrally configured discovery radius.
 *
 * `SUPERVISOR_DISCOVERY_RADIUS_KM` lets operations change 15 km to 10 km (or
 * another approved value) without touching discovery logic or the frontend.
 * Values above 100 km are treated as 100 km so a typo cannot turn the search
 * into a nationwide dump.
 */
export function configuredRadiusKm(): number {
  const requested = Number(process.env.SUPERVISOR_DISCOVERY_RADIUS_KM);
  if (!Number.isFinite(requested) || requested <= 0) {
    return DEFAULT_NEARBY_RADIUS_KM;
  }
  return Math.min(requested, 100);
}


/** Kilometres per degree of latitude at the equator (reference only). */
const KM_PER_DEGREE_LAT = 111.32;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** Kilometres per degree of latitude at the equator (reference only). */
const KM_PER_DEGREE_LAT_UNUSED = 111.32;

export function isValidLatitude(value: unknown): boolean {
  // Reject empty-ish values first: Number(null) === 0 and Number("") === 0,
  // which would otherwise pass as a perfectly valid latitude of zero.
  if (value === null || value === undefined || value === "") return false;
  const latitude = Number(value);
  return Number.isFinite(latitude) && latitude >= -90 && latitude <= 90;
}

export function isValidLongitude(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  const longitude = Number(value);
  return Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}

export function isValidCoordinates(latitude: unknown, longitude: unknown): boolean {
  return isValidLatitude(latitude) && isValidLongitude(longitude);
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Great-circle distance in kilometres.
 *
 * Uses the Haversine form (numerically stable for the small distances this
 * feature deals with, unlike the spherical law of cosines). Antimeridian
 * crossing is handled because sin²(Δλ/2) wraps naturally.
 */
export function haversineKm(a: Coordinates, b: Coordinates): number {
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const deltaLat = toRadians(b.latitude - a.latitude);
  const deltaLon = toRadians(b.longitude - a.longitude);

  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  const c = 2 * Math.asin(Math.min(1, Math.sqrt(h)));
  return EARTH_RADIUS_KM * c;
}

export interface BoundingBox {
  minLatitude: number;
  maxLatitude: number;
  minLongitude: number;
  maxLongitude: number;
}

/**
 * Latitude/longitude box that fully contains the radius circle.
 *
 * Uses the exact spherical-cap formulas rather than a constant km-per-degree
 * approximation, so the box is guaranteed to be a superset of the circle at any
 * latitude. That matters: the SQL prefilter must never discard a genuine match,
 * because the exact Haversine check afterwards is the only thing that filters.
 *
 *   angularRadius = r / R
 *   Δlat          = angularRadius
 *   Δlon          = asin( sin(angularRadius) / cos(lat) )
 *
 * When the cap reaches a pole the whole longitude range is in scope.
 */
export function boundingBox(
  center: Coordinates,
  radiusKm: number,
): BoundingBox {
  const toDegrees = (radians: number) => (radians * 180) / Math.PI;
  const toRadiansLocal = (degrees: number) => (degrees * Math.PI) / 180;

  const angularRadius = radiusKm / EARTH_RADIUS_KM;
  // A hair of margin so floating-point noise can never make the box exclude a
  // point that is genuinely inside the circle. ~0.1 m; harmless over-selection.
  const SAFETY_DEG = 1e-6;
  const angularRadiusDeg = toDegrees(angularRadius) + SAFETY_DEG;

  const minLatitude = Math.max(-90, center.latitude - angularRadiusDeg);
  const maxLatitude = Math.min(90, center.latitude + angularRadiusDeg);

  // Does the cap touch a pole? Then every longitude is reachable.
  const touchesPole =
    center.latitude + angularRadiusDeg >= 90 ||
    center.latitude - angularRadiusDeg <= -90;

  if (touchesPole) {
    return { minLatitude, maxLatitude, minLongitude: -180, maxLongitude: 180 };
  }

  const cosLat = Math.cos(toRadiansLocal(center.latitude));
  const ratio = Math.sin(angularRadius) / cosLat;
  // Guard asin's domain against a tiny floating-point overshoot.
  const lonDelta = ratio >= 1 ? 180 : toDegrees(Math.asin(ratio));

  let minLongitude = center.longitude - lonDelta;
  let maxLongitude = center.longitude + lonDelta;
  if (lonDelta >= 180) {
    minLongitude = -180;
    maxLongitude = 180;
  } else {
    // Wrap across the antimeridian so a BETWEEN/OR comparison stays correct.
    if (minLongitude < -180) minLongitude += 360;
    if (maxLongitude > 180) maxLongitude -= 360;
  }

  return { minLatitude, maxLatitude, minLongitude, maxLongitude };
}

/**
 * True when a longitude falls inside a box that may wrap the antimeridian.
 */
export function longitudeInBox(
  longitude: number,
  box: BoundingBox,
): boolean {
  if (box.minLongitude <= box.maxLongitude) {
    return longitude >= box.minLongitude && longitude <= box.maxLongitude;
  }
  // Wrapped: the box covers [min..180] ∪ [-180..max].
  return longitude >= box.minLongitude || longitude <= box.maxLongitude;
}

/**
 * Decides whether a candidate is inside the radius. The tolerance absorbs
 * floating-point noise so a supervisor placed at exactly the boundary is
 * included rather than excluded by a rounding artefact.
 */
export const DISTANCE_TOLERANCE_KM = 0.001;

export function withinRadius(
  from: Coordinates,
  to: Coordinates,
  radiusKm: number,
): { eligible: boolean; distanceKm: number } {
  const distanceKm = haversineKm(from, to);
  return {
    eligible: distanceKm <= radiusKm + DISTANCE_TOLERANCE_KM,
    distanceKm,
  };
}

/** Rounds to 0.1 km for display; the raw value stays available to callers. */
export function roundKm(distanceKm: number): number {
  return Math.round(distanceKm * 10) / 10;
}

/**
 * Clamps a requested radius into the allowed range. The server always calls
 * this, so `?radiusKm=100` becomes the configured radius rather than being
 * honoured.
 */
export function clampRadius(
  radiusKm: unknown,
  maxRadiusKm: number = configuredRadiusKm(),
): number {
  const requested = Number(radiusKm);
  if (!Number.isFinite(requested) || requested <= 0) return maxRadiusKm;
  return Math.min(requested, maxRadiusKm);
}

/** Parses a numeric(10,7) column value (returned as a string by pg). */
export function parseCoordinate(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
