export type HazardLevel = "low" | "medium" | "high";

export const LEVEL_RANK: Record<HazardLevel, number> = {
  low: 0,
  medium: 1,
  high: 2,
};

export const HAZARD_TYPES = [
  "cyclone",
  "heavy_rain",
  "flood",
  "strong_wind",
  "thunderstorm",
  "heatwave",
  "cold_wave",
  "drought",
  "other",
] as const;

export type HazardType = (typeof HAZARD_TYPES)[number];

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface Hazard {
  id: string;
  type: HazardType;
  level: HazardLevel;
  title: string;
  description: string;
  source: string;
  validUntil?: string;
  url?: string;
}
