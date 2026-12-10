import { HazardLevel } from "./farm-weather.types";

/**
 * The rules that sort weather into low / medium / high.
 *
 * Rain and wind follow IMD's bands (64.5 mm heavy, 115.6 mm very heavy,
 * 62 km/h gale); heat and cold follow IMD's absolute limits for the plains.
 * The low bands and cyclone distances are FarmOps' own early-notice margins.
 * The "How alerts are categorised" table on the supervisor page mirrors this.
 */
export const ALERT_RULES = {
  rainMm: { low: 35.5, medium: 64.5, high: 115.6 }, // per day, at or above
  gustKmh: { low: 40, medium: 50, high: 62 }, // at or above
  maxTempC: { low: 38, medium: 40, high: 45 }, // at or above
  minTempC: { low: 7, medium: 4, high: 2 }, // at or below
  cycloneKm: { low: 1000, medium: 800, high: 500 }, // at or within
} as const;

type Bands = Record<HazardLevel, number>;

export function levelAtOrAbove(value: number | null, bands: Bands): HazardLevel | null {
  if (value === null || value === undefined) return null;
  if (value >= bands.high) return "high";
  if (value >= bands.medium) return "medium";
  return value >= bands.low ? "low" : null;
}

export function levelAtOrBelow(value: number | null, bands: Bands): HazardLevel | null {
  if (value === null || value === undefined) return null;
  if (value <= bands.high) return "high";
  if (value <= bands.medium) return "medium";
  return value <= bands.low ? "low" : null;
}

/** WMO code 95 is a thunderstorm; 96 and 99 add hail. */
export function thunderstormLevel(code: number): HazardLevel | null {
  if (code === 96 || code === 99) return "high";
  return code === 95 ? "medium" : null;
}

/**
 * Official alerts keep the issuer's rating. A missing rating is medium: an
 * alert nobody rated should not be filed as harmless.
 */
export function officialLevel(capSeverity?: string): HazardLevel {
  if (capSeverity === "Extreme" || capSeverity === "Severe") return "high";
  return capSeverity === "Minor" ? "low" : "medium";
}
