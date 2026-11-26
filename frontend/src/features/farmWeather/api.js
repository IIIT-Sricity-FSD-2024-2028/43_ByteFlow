import { request } from '../../services/apiClient';

export const getSupervisedFarms = () => request('/farm-weather/farmers');
export const getFarmDetails = (farmerId) => request(`/farm-weather/farmers/${farmerId}`);
export const sendWeatherWarning = (farmerId, warning) =>
  request(`/farm-weather/farmers/${farmerId}/warnings`, { method: 'POST', body: warning, retries: 0 });
export const getMyWeatherWarnings = () => request('/farm-weather/my-warnings');
export const acknowledgeWeatherWarning = (id) =>
  request(`/farm-weather/my-warnings/${id}/acknowledge`, { method: 'PATCH' });
export const saveFarmCoordinates = (coordinates) =>
  request('/farm-weather/my-location', { method: 'PUT', body: coordinates });

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const FORECAST_DAYS = 3;
const RULES = {
  rainMm: { low: 35.5, medium: 64.5, high: 115.6 },
  gustKmh: { low: 40, medium: 50, high: 62 },
  maxTempC: { low: 38, medium: 40, high: 45 },
  minTempC: { low: 7, medium: 4, high: 2 },
};
const RANK = { low: 1, medium: 2, high: 3 };
const ADVICE = {
  rain: 'Clear field drains, delay spraying and fertilizer, and move harvested produce under cover.',
  wind: 'Stake tall crops, secure sheds and covers, and avoid spraying.',
  heat: 'Irrigate early morning or evening, mulch, and give workers shade and water breaks.',
  cold: 'Irrigate lightly in the evening and cover nurseries and young plants overnight.',
  storm: 'Keep workers out of open fields during lightning and protect stored produce.',
};

function atOrAbove(value, bands) {
  if (value === null || value === undefined) return null;
  if (value >= bands.high) return 'high';
  if (value >= bands.medium) return 'medium';
  return value >= bands.low ? 'low' : null;
}

function atOrBelow(value, bands) {
  if (value === null || value === undefined) return null;
  if (value <= bands.high) return 'high';
  if (value <= bands.medium) return 'medium';
  return value <= bands.low ? 'low' : null;
}

function thunderstormLevel(code) {
  if (code === 96 || code === 99) return 'high';
  return code === 95 ? 'medium' : null;
}

export async function fetchFarmWeather(location, signal) {
  const latitude = Number(location?.latitude);
  const longitude = Number(location?.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error('Set your farm location in Settings to see weather advisories.');
  }

  const query = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max',
    timezone: 'Asia/Kolkata',
    forecast_days: String(FORECAST_DAYS),
  });
  const response = await fetch(`${FORECAST_URL}?${query}`, { signal });
  if (!response.ok) throw new Error(`Weather service returned ${response.status}`);
  const { daily } = await response.json();
  if (!daily?.time) throw new Error('The weather service sent no forecast.');

  const worst = new Map();
  const add = (date, kind, level, title, detail) => {
    if (!level) return;
    const existing = worst.get(kind);
    if (existing && RANK[existing.priority] >= RANK[level]) return;
    const description = `${date}: ${detail}. ${ADVICE[kind]}`;
    worst.set(kind, {
      id: `weather-${kind}-${date}`,
      source: 'weather',
      title,
      desc: description,
      description,
      priority: level,
      category: 'Weather',
      location: 'Your farm',
      status: 'active',
      createdAt: `${date}T00:00:00+05:30`,
      updatedAt: new Date().toISOString(),
      history: [],
      actions: [],
    });
  };

  daily.time.forEach((date, index) => {
    const rain = daily.precipitation_sum?.[index];
    const gust = daily.wind_gusts_10m_max?.[index];
    const max = daily.temperature_2m_max?.[index];
    const min = daily.temperature_2m_min?.[index];
    add(date, 'rain', atOrAbove(rain, RULES.rainMm), 'Heavy rain forecast', `${rain} mm of rain expected`);
    add(date, 'wind', atOrAbove(gust, RULES.gustKmh), 'Strong wind forecast', `gusts up to ${gust} km/h`);
    add(date, 'heat', atOrAbove(max, RULES.maxTempC), 'High temperature forecast', `up to ${max}°C`);
    add(date, 'cold', atOrBelow(min, RULES.minTempC), 'Low temperature forecast', `down to ${min}°C`);
    add(date, 'storm', thunderstormLevel(daily.weather_code?.[index]), 'Thunderstorm forecast', 'thunderstorm with lightning possible');
  });

  return { warnings: [...worst.values()], updatedAt: new Date().toISOString() };
}
