export interface FarmLocationConfig {
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

export interface CapturedLocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export type LocationVerificationStatus =
  | "verified"
  | "outside_radius"
  | "low_accuracy"
  | "not_configured"
  | "location_unavailable"
  | "permission_denied"
  | "timeout"
  | "invalid_location";

export interface LocationVerification {
  status: LocationVerificationStatus;
  distanceMeters?: number;
  radiusMeters?: number;
  accuracyMeters?: number;
  message: string;
  checkedAt: string;
}

const EARTH_RADIUS_M = 6371000;

/** Great-circle distance between two WGS84 points, in metres. */
export function haversineMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h))));
}

function isValidCoordinate(location: CapturedLocation | undefined): boolean {
  if (!location) return false;
  const { latitude, longitude, accuracy } = location;
  if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) {
    return false;
  }
  if (Number(latitude) < -90 || Number(latitude) > 90) return false;
  if (Number(longitude) < -180 || Number(longitude) > 180) return false;
  if (accuracy !== undefined && (!Number.isFinite(Number(accuracy)) || Number(accuracy) < 0)) {
    return false;
  }
  return true;
}

/**
 * Evaluate a check-in position against the farmer's configured location.
 * Never reports "verified" when the data needed to prove it is missing.
 */
export function evaluateAttendanceLocation(
  config: FarmLocationConfig | null | undefined,
  location: CapturedLocation | undefined,
  clientError?: string,
): LocationVerification {
  const checkedAt = new Date().toISOString();

  if (clientError) {
    const status: LocationVerificationStatus =
      clientError === "permission_denied" || clientError === "timeout"
        ? clientError
        : "location_unavailable";
    return {
      status,
      message:
        status === "permission_denied"
          ? "Location permission was denied on the worker's device; attendance is not location-verified."
          : status === "timeout"
            ? "Location capture timed out; attendance is not location-verified."
            : "Location was unavailable on the worker's device; attendance is not location-verified.",
      checkedAt,
    };
  }

  if (!config || !Number.isFinite(Number(config.latitude)) || !Number.isFinite(Number(config.longitude))) {
    return {
      status: "not_configured",
      message:
        "This farm has no attendance location configured, so check-ins cannot be location-verified. Ask the farmer to set the farm location and radius in settings.",
      checkedAt,
    };
  }

  if (!location) {
    return {
      status: "location_unavailable",
      message: "No location was captured for this check-in.",
      checkedAt,
    };
  }

  if (!isValidCoordinate(location)) {
    return {
      status: "invalid_location",
      message: "The captured coordinates were invalid, so the check-in is not location-verified.",
      checkedAt,
    };
  }

  const radiusMeters = Number(config.radiusMeters || 0);
  const accuracyMeters = Number(location.accuracy ?? 0);
  const distanceMeters = haversineMeters(
    { latitude: Number(config.latitude), longitude: Number(config.longitude) },
    { latitude: Number(location.latitude), longitude: Number(location.longitude) },
  );

  const base = { distanceMeters, radiusMeters, accuracyMeters, checkedAt };

  if (distanceMeters > radiusMeters) {
    return {
      ...base,
      status: "outside_radius",
      message: `Check-in was ${distanceMeters} m from the farm (allowed radius ${radiusMeters} m).`,
    };
  }

  // Accuracy worse than the allowed radius cannot prove presence inside it.
  if (accuracyMeters > radiusMeters) {
    return {
      ...base,
      status: "low_accuracy",
      message: `GPS accuracy was ±${Math.round(accuracyMeters)} m, which is larger than the ${radiusMeters} m radius.`,
    };
  }

  return {
    ...base,
    status: "verified",
    message: `Check-in verified within the farm radius (${distanceMeters} m from the farm centre).`,
  };
}
