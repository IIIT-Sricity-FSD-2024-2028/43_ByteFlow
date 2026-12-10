// Farmer profile and farm location onboarding.
import {after, before, describe, test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createRequire} from 'node:module'
import {client, register, testSql, testEnv, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const require = createRequire(import.meta.url)
const DB = 'farmops_farmer_test'
let api, geocoder
const lookups = []
let geocoderDown = false

// A stand-in for Nominatim.
function answer(request, response) {
  const url = new URL(request.url, 'http://geocoder')
  lookups.push({path: url.pathname, agent: request.headers['user-agent'], at: Date.now()})
  if (geocoderDown) return response.writeHead(503).end()
  response.setHeader('content-type', 'application/json')
  response.end(JSON.stringify(url.pathname === '/search'
    ? [{display_name: 'Ozar, Nashik, Maharashtra, India', lat: '20.0953', lon: '73.9286'}]
    : {address: {state: 'Maharashtra', state_district: 'Nashik District', postcode: '422 206'}}))
}

before(async () => {
  geocoder = createServer(answer)
  await new Promise((done) => geocoder.listen(0, '127.0.0.1', done))
  process.env.TEST_GEOCODER_URL = 'http://127.0.0.1:' + geocoder.address().port
  await resetDatabase(DB)
  api = await start(DB)
})
after(async () => {
  await stop(api)
  geocoder.close()
  await dropDatabase(DB)
})

const farm = {farmName: 'Green Valley', farmArea: 5.5, farmAreaUnit: 'Acres', ownership: 'Owned', soilType: '', irrigationSource: 'Well'}
const location = {latitude: 19.9975, longitude: 73.7898, source: 'MANUAL', villageTown: 'Ozar', district: 'Nashik', state: 'Maharashtra', pinCode: '422206'}
const about = (phone) => ({name: '  Asha   Patil ', phone, preferredLanguage: 'Marathi'})

async function complete(browser, phone) {
  assert.equal((await browser.call('PUT', '/farmer/profile/about', about(phone))).status, 200)
  assert.equal((await browser.call('PUT', '/farmer/profile/farm', farm)).status, 200)
  return browser.call('PUT', '/farmer/location', location)
}

describe('farmer onboarding', () => {
  test('saves step by step, resumes after signing in again, then moves to supervisor discovery', async () => {
    const {browser, user} = await register(api, 'Farmer', 80)
    const start_ = (await browser.call('GET', '/farmer/onboarding')).body.data
    assert.equal(start_.stage, 'profile_incomplete')
    assert.deepEqual(start_.steps, {about: false, farm: false, location: false})
    assert.equal(start_.account.phone, user.phone)

    assert.equal((await browser.call('PUT', '/farmer/profile/farm', farm)).status, 409)
    await browser.call('PUT', '/farmer/profile/about', about(user.phone))
    assert.equal((await browser.call('PUT', '/farmer/location', location)).status, 409)
    await browser.call('PUT', '/farmer/profile/farm', farm)
    await browser.call('POST', '/auth/logout')

    await browser.call('POST', '/auth/login', {identifier: user.email, password: 'Harvest-2026'})
    const resumed = (await browser.call('GET', '/farmer/onboarding')).body.data
    assert.deepEqual(resumed.steps, {about: true, farm: true, location: false})
    assert.equal(resumed.profile.farmArea, 5.5)
    assert.equal(resumed.profile.soilType, null)
    assert.equal(resumed.account.name, 'Asha Patil')
    assert.equal((await browser.call('GET', '/auth/me')).body.data.farmerProfileCompleted, false)

    const done = (await browser.call('PUT', '/farmer/location', location)).body.data
    assert.equal(done.stage, 'no_supervisor')
    const me = (await browser.call('GET', '/auth/me')).body.data
    assert.deepEqual([me.farmerProfileCompleted, me.farmAccessUnlocked], [true, false])
  })

  test('profile and location can be updated', async () => {
    const {browser, user} = await register(api, 'Farmer', 81)
    await complete(browser, user.phone)
    await browser.call('PUT', '/farmer/profile/farm', {farmArea: 2, farmAreaUnit: 'Hectares'})
    const updated = (await browser.call('PUT', '/farmer/location', {...location, latitude: 18.52, source: 'GPS'})).body.data
    assert.deepEqual([updated.profile.farmArea, updated.profile.farmAreaUnit], [2, 'Hectares'])
    assert.deepEqual([updated.location.latitude, updated.location.source], [18.52, 'GPS'])
    assert.equal(updated.stage, 'no_supervisor')
    assert.equal((await testSql(DB, 'SELECT 1 FROM farm_locations WHERE farmer_id=$1', [user.id])).length, 1)
  })

  test('rejects invalid values and fields a client may not set', async () => {
    const {browser, user} = await register(api, 'Farmer', 82)
    const other = await register(api, 'Worker', 83)
    await browser.call('PUT', '/farmer/profile/about', about(user.phone))
    const bad = async (path, body, field) => {
      const result = await browser.call('PUT', path, body)
      assert.equal(result.status, 400, JSON.stringify(body))
      assert.ok(result.body.errors.some((e) => e.field === field), JSON.stringify(result.body.errors))
    }
    await bad('/farmer/profile/about', {...about(user.phone), name: 'A'}, 'name')
    await bad('/farmer/profile/about', about('12345'), 'phone')
    await bad('/farmer/profile/about', {...about(user.phone), preferredLanguage: 'Klingon'}, 'preferredLanguage')
    assert.equal((await browser.call('PUT', '/farmer/profile/about', about(other.user.phone))).status, 409)
    for (const farmArea of [0, -1, '5', 100001, 1.234]) await bad('/farmer/profile/farm', {...farm, farmArea}, 'farmArea')
    await bad('/farmer/profile/farm', {...farm, farmAreaUnit: 'Metres'}, 'farmAreaUnit')
    await browser.call('PUT', '/farmer/profile/farm', farm)
    await bad('/farmer/location', {...location, latitude: 51.5}, 'latitude')
    await bad('/farmer/location', {...location, longitude: -0.12}, 'longitude')
    await bad('/farmer/location', {...location, latitude: '19.9'}, 'latitude')
    await bad('/farmer/location', {...location, pinCode: '012345'}, 'pinCode')
    await bad('/farmer/location', {...location, villageTown: '   '}, 'villageTown')
    await bad('/farmer/location', {...location, state: 'Texas'}, 'state')
    await bad('/farmer/location', {...location, farmerId: other.user.id}, 'farmerId')
    await bad('/farmer/profile/farm', {...farm, farmAccessUnlocked: true}, 'farmAccessUnlocked')
  })

  test('only an active farmer reaches these records, and only their own', async () => {
    assert.equal((await client(api).call('GET', '/farmer/onboarding')).status, 401)
    for (const [role, n] of [['Worker', 84], ['Supervisor', 85]]) {
      const {browser} = await register(api, role, n)
      assert.equal((await browser.call('GET', '/farmer/onboarding')).status, 403, role)
      assert.equal((await browser.call('PUT', '/farmer/location', location)).status, 403, role)
    }
    const first = await register(api, 'Farmer', 86)
    await complete(first.browser, first.user.phone)
    const second = await register(api, 'Farmer', 87)
    const seen = (await second.browser.call('GET', '/farmer/onboarding')).body.data
    assert.equal(seen.location, null)
    assert.equal(seen.profile, null)
  })

  test('a completed profile does not open farm features', async () => {
    const {AccessGuard} = require('../dist/rbac/access.guard')
    const attempt = (user) => new AccessGuard(
      {getAllAndOverride: (key) => (key === 'roles' ? ['Farmer'] : undefined)},
      {resolve: async () => ({id: 's', user: {role: 'Farmer', status: 'active', ...user}})},
      {permissionsFor: async () => []}, {getOrThrow: () => testEnv(DB).CORS_ORIGINS}, {record: async () => {}}
    ).canActivate({getHandler() {}, getClass() {}, switchToHttp: () => ({getRequest: () => ({method: 'GET', headers: {}})})})

    await assert.rejects(attempt({farmerProfileCompleted: false, farmAccessUnlocked: false}), {status: 403})
    await assert.rejects(attempt({farmerProfileCompleted: true, farmAccessUnlocked: false}), {status: 403})
    await assert.rejects(attempt({farmerProfileCompleted: false, farmAccessUnlocked: true}), {status: 403})
    assert.equal(await attempt({farmerProfileCompleted: true, farmAccessUnlocked: true}), true)
  })

  test('keeps experience and method optional', async () => {
    const {browser, user} = await register(api, 'Farmer', 88)
    await browser.call('PUT', '/farmer/profile/about', {...about(user.phone), farmingExperience: 12})
    const saved = (await browser.call('PUT', '/farmer/profile/farm', {...farm, farmingMethod: 'Organic'})).body.data
    assert.deepEqual([saved.profile.farmingExperience, saved.profile.farmingMethod], [12, 'Organic'])
    for (const farmingExperience of [-1, 81, 2.5, '4']) {
      assert.equal((await browser.call('PUT', '/farmer/profile/about', {...about(user.phone), farmingExperience})).status, 400)
    }
    assert.equal((await browser.call('PUT', '/farmer/location', {...location, source: 'MAP'})).body.data.location.source, 'MAP')
  })

  test('looks places up through the server, spaced out and cached, and fails softly', async () => {
    const {browser} = await register(api, 'Farmer', 89)
    const search = () => browser.call('POST', '/places/search', {query: 'Ozar'})
    const [first, second] = await Promise.all([
      search(), browser.call('POST', '/places/reverse', {latitude: 19.9975, longitude: 73.7898})
    ])
    assert.deepEqual(first.body.data, [{label: 'Ozar, Nashik, Maharashtra, India', latitude: 20.0953, longitude: 73.9286}])
    assert.deepEqual(second.body.data, {state: 'Maharashtra', districts: ['Nashik District'], pinCode: '422206'})
    assert.ok(Math.abs(lookups[1].at - lookups[0].at) >= 950)
    assert.equal(lookups[0].agent, 'FarmOps/0.1')
    await search()
    assert.equal(lookups.length, 2)

    assert.equal((await browser.call('POST', '/places/search', {query: 'ab'})).status, 400)
    assert.equal((await browser.call('POST', '/places/reverse', {latitude: 51.5, longitude: -0.12})).status, 400)
    assert.equal((await client(api).call('POST', '/places/search', {query: 'Ozar'})).status, 401)

    geocoderDown = true
    assert.equal((await browser.call('POST', '/places/search', {query: 'Pune'})).status, 503)
  })
})
