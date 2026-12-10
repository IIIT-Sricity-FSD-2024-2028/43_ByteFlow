import { Injectable } from "@nestjs/common";
import { GeoPoint } from "./farm-weather.types";
import { getJson } from "./http.util";

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const FRESH_MS = 15 * 60_000;
const USABLE_MS = 3 * 60 * 60_000;

export interface ForecastDay {
  date: string;
  code: number;
  maxTemp: number | null;
  minTemp: number | null;
  rainMm: number | null;
  rainChance: number | null;
  windGustKmh: number | null;
}

export interface Forecast {
  fetchedAt: string;
  stale: boolean;
  current: {
    time: string;
    code: number;
    temperature: number;
    humidity: number;
    rainMm: number;
    windKmh: number;
    windGustKmh: number;
  };
  days: ForecastDay[];
}

@Injectable()
export class ForecastClient {
  private readonly cache = new Map<string, { at: number; value: Forecast }>();

  /** Null means "unknown"; callers must never present that as fair weather. */
  async get(point: GeoPoint): Promise<Forecast | null> {
    // About 1 km: accurate enough for weather without sharing the exact farm.
    const latitude = point.latitude.toFixed(2);
    const longitude = point.longitude.toFixed(2);
    const key = `${latitude},${longitude}`;
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.at < FRESH_MS) return cached.value;

    try {
      const query = new URLSearchParams({
        latitude,
        longitude,
        timezone: "Asia/Kolkata",
        forecast_days: "7",
        current:
          "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m",
        daily:
          "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max",
      });
      const { current, daily } = await getJson(`${process.env.WEATHER_FORECAST_URL || FORECAST_URL}?${query}`);
      const value: Forecast = {
        fetchedAt: new Date().toISOString(),
        stale: false,
        current: {
          time: current.time,
          code: current.weather_code,
          temperature: current.temperature_2m,
          humidity: current.relative_humidity_2m,
          rainMm: current.precipitation,
          windKmh: current.wind_speed_10m,
          windGustKmh: current.wind_gusts_10m,
        },
        days: daily.time.map((date: string, i: number) => ({
          date,
          code: daily.weather_code[i],
          maxTemp: daily.temperature_2m_max[i],
          minTemp: daily.temperature_2m_min[i],
          rainMm: daily.precipitation_sum[i],
          rainChance: daily.precipitation_probability_max[i],
          windGustKmh: daily.wind_gusts_10m_max[i],
        })),
      };
      this.cache.set(key, { at: Date.now(), value });
      return value;
    } catch {
      if (cached && Date.now() - cached.at < USABLE_MS) return { ...cached.value, stale: true };
      return null;
    }
  }
}
