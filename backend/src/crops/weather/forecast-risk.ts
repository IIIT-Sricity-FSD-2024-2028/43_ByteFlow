import { formatDate } from "../logic/dates";
import { Hazard, HazardLevel, HazardType, LEVEL_RANK } from "./farm-weather.types";
import {
  ALERT_RULES,
  levelAtOrAbove,
  levelAtOrBelow,
  thunderstormLevel,
} from "./alert-levels";
import { ForecastDay } from "./forecast.client";

/** The worst day of each hazard in the forecast; limits are in alert-levels.ts. */
export function assessForecast(days: ForecastDay[]): Hazard[] {
  const worst = new Map<HazardType, Hazard>();
  const add = (
    day: ForecastDay,
    type: HazardType,
    level: HazardLevel | null,
    title: string,
    description: string,
  ) => {
    if (!level) return;
    const existing = worst.get(type);
    if (existing && LEVEL_RANK[existing.level] >= LEVEL_RANK[level]) return;
    worst.set(type, {
      id: `forecast:${type}:${day.date}`,
      type,
      level,
      title,
      description: `${formatDate(day.date)}: ${description}.`,
      source: "Forecast (Open-Meteo)",
      validUntil: `${day.date}T23:59:59+05:30`,
    });
  };

  for (const day of days) {
    const { rainMm: rain, windGustKmh: gust, maxTemp: max, minTemp: min } = day;
    add(day, "heavy_rain", levelAtOrAbove(rain, ALERT_RULES.rainMm), "Rain forecast", `${rain} mm of rain expected`);
    add(day, "strong_wind", levelAtOrAbove(gust, ALERT_RULES.gustKmh), "Strong wind forecast", `gusts up to ${gust} km/h`);
    add(day, "heatwave", levelAtOrAbove(max, ALERT_RULES.maxTempC), "High temperature forecast", `up to ${max}°C`);
    add(day, "cold_wave", levelAtOrBelow(min, ALERT_RULES.minTempC), "Low temperature forecast", `down to ${min}°C`);
    add(day, "thunderstorm", thunderstormLevel(day.code), "Thunderstorm forecast", "thunderstorm with lightning possible");
  }
  return [...worst.values()];
}
