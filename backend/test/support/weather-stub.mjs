// A stand-in for the forecast and alert services: heavy rain tomorrow, clear otherwise.
import {createServer} from 'node:http'

const day = (offset) => new Date(Date.now() + 330 * 60_000 + offset * 86_400_000).toISOString().slice(0, 10)

export function forecast() {
  const time = [0, 1, 2, 3, 4, 5, 6].map(day)
  const of = (value, wet = value) => time.map((_, i) => (i === 1 ? wet : value))
  return {
    current: {time: day(0) + 'T09:00', weather_code: 1, temperature_2m: 27, relative_humidity_2m: 55, precipitation: 0, wind_speed_10m: 9, wind_gusts_10m: 15},
    daily: {time, weather_code: of(1, 63), temperature_2m_max: of(29), temperature_2m_min: of(17), precipitation_sum: of(0, 80), precipitation_probability_max: of(5, 90), wind_gusts_10m_max: of(15)}
  }
}

export function startStub(port = 0) {
  const server = createServer((request, response) => {
    if (request.url.includes('forecast_days')) return response.end(JSON.stringify(forecast()))
    if (request.url.includes('rss')) return response.end('<rss><channel></channel></rss>')
    response.end(JSON.stringify({features: []}))
  })
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)))
}

if (process.argv[2] === 'serve') await startStub(Number(process.argv[3]))
