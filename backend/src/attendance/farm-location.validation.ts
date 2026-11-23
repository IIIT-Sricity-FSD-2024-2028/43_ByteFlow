import { BadRequestException } from "@nestjs/common";

/** Limits for the farm check-in circle (the settings card uses the same range). */
export const MIN_RADIUS_METERS = 25;
export const MAX_RADIUS_METERS = 5000;

export interface FarmLocationInput {
  latitude?: unknown;
  longitude?: unknown;
  radiusMeters?: unknown;
}

export interface FarmLocation {
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

function toNumber(value: unknown): number {
  if (value === null || value === undefined || value === "") return NaN;
  return typeof value === "number" ? value : Number(value);
}

/**
 * Checks the farm location a farmer saves for attendance check-in.
 * Returns clean numbers, or throws a 400 that names the bad field.
 */
export function validateFarmLocation(input: FarmLocationInput): FarmLocation {
  const latitude = toNumber(input?.latitude);
  const longitude = toNumber(input?.longitude);
  const radiusMeters = toNumber(input?.radiusMeters);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new BadRequestException("Latitude must be a number between -90 and 90.");
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new BadRequestException("Longitude must be a number between -180 and 180.");
  }
  if (latitude === 0 && longitude === 0) {
    throw new BadRequestException("Pick the farm on the map before saving.");
  }
  if (
    !Number.isFinite(radiusMeters) ||
    radiusMeters < MIN_RADIUS_METERS ||
    radiusMeters > MAX_RADIUS_METERS
  ) {
    throw new BadRequestException(
      `Radius must be between ${MIN_RADIUS_METERS} and ${MAX_RADIUS_METERS} metres.`,
    );
  }

  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    radiusMeters: Math.round(radiusMeters),
  };
}
