// Shared by the end-to-end tests. Each test file uses its own throwaway database in the local cluster.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'

const require = createRequire(import.meta.url)
export const backendDir = fileURLToPath(new URL('..', import.meta.url))
require('dotenv').config({path: backendDir + '.env'})
const {Client} = require('pg')

const development = process.env.DATABASE_URL
export const origin = process.env.CORS_ORIGINS.split(',')[0]
export const password = 'Harvest-2026'

const urlFor = (name) => Object.assign(new URL(development), {pathname: '/' + name}).href
export const testEnv = (name) => ({
  ...process.env, NODE_ENV: 'test', DATABASE_URL: urlFor(name), AUTH_RATE_LIMIT: '1000', PAYMENT_DEMO: 'true', SOILGRIDS_URL: 'off', WEATHER_FORECAST_URL: process.env.TEST_WEATHER_URL ?? 'off', WEATHER_ALERTS_URL: process.env.TEST_WEATHER_URL ?? 'off', WEATHER_CYCLONE_URL: process.env.TEST_WEATHER_URL ?? 'off', SUPERVISOR_DISCOVERY_RADIUS_KM: '15', SESSION_TTL_HOURS: '24',
  GEOCODER_URL: process.env.TEST_GEOCODER_URL ?? '' // Tests never call a real geocoder.
})

async function query(connectionString, text, values) {
  const db = new Client({connectionString})
  await db.connect()
  try { return (await db.query(text, values)).rows } finally { await db.end() }
}
export const testSql = (name, text, values) => query(urlFor(name), text, values)
export const dropDatabase = (name) => query(development, `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
export async function resetDatabase(name) {
  await dropDatabase(name)
  await query(development, `CREATE DATABASE ${name}`)
}

export async function start(name) {
  Object.assign(process.env, testEnv(name))
  const {NestFactory} = require('@nestjs/core')
  const {AppModule} = require('../dist/app.module')
  const {setupApp} = require('../dist/app.setup')
  const {DataSource} = require('typeorm')
  const app = await NestFactory.create(AppModule, {logger: false})
  setupApp(app)
  await app.listen(0, '127.0.0.1')
  await app.get(DataSource).runMigrations()
  return {app, base: (await app.getUrl()) + '/api'}
}
export const stop = (api) => api?.app.close()

// A tiny browser: keeps its own session cookie.
export function client(api) {
  let cookie = ''
  const call = async (method, path, body, headers = {}) => {
    const response = await fetch(api.base + path, {
      method,
      headers: {...(body && !(body instanceof FormData) && {'Content-Type': 'application/json'}), ...(cookie && {Cookie: cookie}), ...headers},
      body: body instanceof FormData ? body : body && JSON.stringify(body)
    })
    const set = response.headers.getSetCookie()[0]
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0]
    const json = response.headers.get('content-type')?.includes('json')
    return {status: response.status, setCookie: set, headers: response.headers, body: json ? await response.json() : Buffer.from(await response.arrayBuffer())}
  }
  return {call, get cookie() { return cookie }, set cookie(value) { cookie = value }}
}

export const account = (role, n) => ({name: `${role} Test`, email: `${role.toLowerCase()}${n}@example.test`, phone: `90000000${n}`, password, role})
export async function register(api, role, n) {
  const browser = client(api)
  const result = await browser.call('POST', '/auth/register', account(role, n))
  assert.equal(result.status, 201, JSON.stringify(result.body))
  return {browser, user: result.body.data, result}
}
