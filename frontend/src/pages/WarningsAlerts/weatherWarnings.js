// Weather advisories for the farmer's own farm (Warnings & Alerts page).
// Rewritten because the original file was never committed. It uses the same forecast
// source and limits as the supervisor's Weather Alerts
// (backend/src/farm-weather/alert-levels.ts), so both screens agree.

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const FORECAST_DAYS = 3;

const RULES = {
  rainMm: { low: 35.5, medium: 64.5, high: 115.6 }, // per day, at or above
  gustKmh: { low: 40, medium: 50, high: 62 }, // at or above
  maxTempC: { low: 38, medium: 40, high: 45 }, // at or above
  minTempC: { low: 7, medium: 4, high: 2 }, // at or below
};
const RANK = { low: 1, medium: 2, high: 3 };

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

/** WMO code 95 is a thunderstorm; 96 and 99 add hail. */
function thunderstormLevel(code) {
  if (code === 96 || code === 99) return 'high';
  return code === 95 ? 'medium' : null;
}

const ADVICE = {
  rain: 'Clear field drains, delay spraying and fertilizer, and move harvested produce under cover.',
  wind: 'Stake tall crops, secure sheds and covers, and avoid spraying.',
  heat: 'Irrigate early morning or evening, mulch, and give workers shade and water breaks.',
  cold: 'Irrigate lightly in the evening and cover nurseries and young plants overnight.',
  storm: 'Keep workers out of open fields during lightning and protect stored produce.',
};

/**
 * Fetch the forecast for the farm's saved location and turn it into warnings in
 * the same shape as the page's issue and resource warnings. One warning per hazard:
 * the worst day in the next few days.
 */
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
      id: `weather-${kind}-${date}`, // stable, so "mark as done" keeps it hidden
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

  daily.time.forEach((date, i) => {
    const rain = daily.precipitation_sum?.[i];
    const gust = daily.wind_gusts_10m_max?.[i];
    const max = daily.temperature_2m_max?.[i];
    const min = daily.temperature_2m_min?.[i];
    add(date, 'rain', atOrAbove(rain, RULES.rainMm), 'Heavy rain forecast', `${rain} mm of rain expected`);
    add(date, 'wind', atOrAbove(gust, RULES.gustKmh), 'Strong wind forecast', `gusts up to ${gust} km/h`);
    add(date, 'heat', atOrAbove(max, RULES.maxTempC), 'High temperature forecast', `up to ${max}°C`);
    add(date, 'cold', atOrBelow(min, RULES.minTempC), 'Low temperature forecast', `down to ${min}°C`);
    add(date, 'storm', thunderstormLevel(daily.weather_code?.[i]), 'Thunderstorm forecast', 'thunderstorm with lightning possible');
  });

  return { warnings: [...worst.values()], updatedAt: new Date().toISOString() };
}
