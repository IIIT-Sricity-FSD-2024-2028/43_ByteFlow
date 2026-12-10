// The crop plan and weather workflows across farmer and supervisor, against a stand-in forecast.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'
import {startStub} from './support/weather-stub.mjs'

const DB = 'farmops_crops_test'
let api, stub, farmer, other, supervisor, stranger
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)

const ok = async (browser, method, path, body) => {
  const result = await browser.call(method, path, body)
  assert.ok(result.status < 300, `${method} ${path} ${result.status} ${JSON.stringify(result.body)}`)
  return result.body.data
}
const status = async (browser, method, path, body) => (await browser.call(method, path, body)).status

async function newFarmer(n) {
  const {browser, user} = await register(api, 'Farmer', n)
  await ok(browser, 'PUT', '/farmer/profile/about', {name: 'Farmer ' + n, phone: user.phone, preferredLanguage: 'English'})
  await ok(browser, 'PUT', '/farmer/profile/farm', {farmArea: 5, farmAreaUnit: 'Acres'})
  await ok(browser, 'PUT', '/farmer/location', {latitude: 20, longitude: 73.8, source: 'MAP', villageTown: 'Ozar', district: 'Nashik', state: 'Maharashtra', pinCode: '422206'})
  return {browser, id: user.id}
}
async function newSupervisor(n) {
  const {browser, user} = await register(api, 'Supervisor', n)
  await testSql(DB, `UPDATE users SET status='active', verified_until=now() + interval '1 year' WHERE id=$1`, [user.id])
  await testSql(DB, `INSERT INTO supervisor_workplaces (supervisor_id, latitude, longitude, source, village_town, district, state, pin_code, confirmed_at)
    VALUES ($1, 20.02, 73.8, 'MAP', 'Mohadi', 'Nashik', 'Maharashtra', '422207', now())`, [user.id])
  return {browser, id: user.id}
}
async function hire(f, s) {
  await ok(f.browser, 'POST', '/farmer/supervision/requests', {supervisorId: s.id, planCode: 'standard'})
  const [{id}] = (await ok(f.browser, 'GET', '/farmer/supervision')).agreements
  await ok(s.browser, 'POST', `/supervisor/supervision/${id}/accept`)
  const {paymentId} = await ok(f.browser, 'POST', `/farmer/supervision/requests/${id}/payments`)
  await ok(f.browser, 'POST', `/farmer/supervision/payments/${paymentId}/complete`, {outcome: 'success'})
}

before(async () => {
  stub = await startStub()
  process.env.TEST_WEATHER_URL = `http://127.0.0.1:${stub.address().port}/`
  process.env.WEATHER_MONITOR_MS = '300'
  await resetDatabase(DB)
  api = await start(DB)
  farmer = await newFarmer(51)
  other = await newFarmer(52)
  supervisor = await newSupervisor(53)
  stranger = await newSupervisor(54)
})
after(async () => { await stop(api); stub.close(); await dropDatabase(DB) })

test('crop features stay closed until supervision is paid', async () => {
  assert.equal(await status(farmer.browser, 'GET', '/farmer/crops/plans'), 403)
  await hire(farmer, supervisor)
  await hire(other, stranger)
  assert.deepEqual(await ok(farmer.browser, 'GET', '/farmer/crops/plans'), [])
})

let plotId, plan
const reasons = (assessment) => Object.fromEntries(assessment.warnings.filter((w) => w.requiresReason).map((w) => [w.code, 'Agreed with my supervisor']))

test('plots, soil tests, catalogue and recommendations', async () => {
  const catalogue = await ok(farmer.browser, 'GET', '/farmer/crops/catalogue')
  assert.equal(catalogue.crops.length, 50)
  let land = await ok(farmer.browser, 'GET', '/farmer/crops/land')
  assert.equal(land.plots[0].size, 5)
  assert.equal(await status(farmer.browser, 'POST', '/farmer/crops/plots', {name: 'Too big', area: 9, areaUnit: 'Acres'}), 400)
  land = await ok(farmer.browser, 'POST', '/farmer/crops/plots', {name: 'North', area: 2, areaUnit: 'Acres', irrigation: ''})
  plotId = land.plots[1].id
  assert.equal(await status(farmer.browser, 'POST', `/farmer/crops/plots/${plotId}/soil-tests`, {testedOn: today}), 400)
  land = await ok(farmer.browser, 'POST', `/farmer/crops/plots/${plotId}/soil-tests`, {testedOn: today, ph: 6.8, organicCarbon: 0.3, nitrogen: 200})
  assert.ok(land.plots[1].tests[0].ratings.some((r) => r.rating === 'Low'))
  assert.equal(await status(other.browser, 'PUT', `/farmer/crops/plots/${plotId}`, {name: 'x', area: 1, areaUnit: 'Acres'}), 404)
  const ranked = await ok(farmer.browser, 'POST', '/farmer/crops/recommendations', {plotId, sowingDate: today, area: 1, budget: 20000})
  assert.ok(ranked.recommendations.length > 0)
  assert.ok(ranked.recommendations[0].checks.some((c) => c.label === 'Soil pH' && c.result === 'unknown'))
})

test('a plan goes back and forth until the farmer accepts it', async () => {
  const input = {cropId: 'wheat', plotId, area: 1.5, budget: 20000, sowingDate: today}
  const {assessment, timeline} = await ok(farmer.browser, 'POST', '/farmer/crops/assess', input)
  assert.equal(assessment.budget.status, 'unavailable')
  assert.ok(timeline.activities.length > 5)
  assert.equal(await status(farmer.browser, 'POST', '/farmer/crops/assess', {...input, area: 4}), 400)
  plan = await ok(farmer.browser, 'POST', '/farmer/crops/plans', input)
  assert.equal(plan.status, 'draft')
  assert.equal(await status(supervisor.browser, 'GET', `/supervisor/crops/plans/${plan.id}`), 404)
  if (Object.keys(reasons(assessment)).length) assert.equal(await status(farmer.browser, 'POST', `/farmer/crops/plans/${plan.id}/actions/submit`, {}), 400)
  plan = await ok(farmer.browser, 'POST', `/farmer/crops/plans/${plan.id}/actions/submit`, {overrides: reasons(assessment)})
  assert.equal(plan.status, 'pending_supervisor')

  const as = (action, body) => ok(supervisor.browser, 'POST', `/supervisor/crops/plans/${plan.id}/actions/${action}`, body)
  assert.equal(await status(stranger.browser, 'GET', `/supervisor/crops/plans/${plan.id}`), 404)
  assert.equal(await status(other.browser, 'GET', `/farmer/crops/plans/${plan.id}`), 404)
  assert.equal(await status(supervisor.browser, 'POST', `/supervisor/crops/plans/${plan.id}/actions/accept`, {}), 404)
  assert.equal((await as('request_changes', {message: 'Use a smaller area'})).status, 'changes_requested')
  plan = await ok(farmer.browser, 'PUT', `/farmer/crops/plans/${plan.id}`, {...input, area: 1, overrides: reasons(assessment), submit: true})
  assert.equal(plan.status, 'pending_supervisor')
  plan = await as('approve', {})
  assert.equal(plan.status, 'pending_farmer')
  plan = await ok(farmer.browser, 'POST', `/farmer/crops/plans/${plan.id}/actions/request_revision`, {message: 'Please add a field walk'})
  const activities = plan.versions.at(-1).activities
  const walk = {id: 'walk', type: 'custom', title: 'Field walk', description: '', start: '2028-01-01', end: '2028-01-02', resources: [], estimatedCost: null, actions: [], basis: ''}
  assert.equal(await status(supervisor.browser, 'POST', `/supervisor/crops/plans/${plan.id}/actions/approve`, {activities: [walk, ...activities]}), 400)
  plan = await as('approve', {activities: [...activities, walk], message: 'Added'})
  plan = await ok(farmer.browser, 'POST', `/farmer/crops/plans/${plan.id}/actions/accept`, {})
  assert.equal(plan.status, 'active')
  assert.equal(plan.activities.length, activities.length + 1)
})

test('work is recorded and completed work cannot be rewritten', async () => {
  const future = plan.activities.find((a) => a.start > today)
  assert.equal(await status(farmer.browser, 'PATCH', `/farmer/crops/plans/${plan.id}/activities/${future.id}`, {done: true}), 400)
  plan = await ok(farmer.browser, 'PATCH', `/farmer/crops/plans/${plan.id}/activities/land-prep`, {done: true, actualCost: 1500})
  assert.equal(plan.activities.find((a) => a.id === 'land-prep').done, true)
  assert.ok(plan.overdueCount >= 1)
  const changed = plan.versions.at(-1).activities.map((a) => (a.id === 'land-prep' ? {...a, title: 'Something else'} : a))
  assert.equal(await status(supervisor.browser, 'POST', `/supervisor/crops/plans/${plan.id}/actions/propose`, {activities: changed, message: 'Rewrite history'}), 400)
})

test('weather suggests, the supervisor proposes and only the farmer changes the timeline', async () => {
  const before = plan.activities.find((a) => a.id === 'sowing')
  const farm = await ok(supervisor.browser, 'GET', `/supervisor/crops/weather/${farmer.id}`)
  const crop = farm.crops[0]
  assert.ok(crop.conflicts.some((c) => c.activityId === 'sowing' && c.suggestedStart > before.start), JSON.stringify(crop.conflicts))
  assert.equal(farm.sources.forecast, true)
  assert.equal(await status(stranger.browser, 'GET', `/supervisor/crops/weather/${farmer.id}`), 404)
  assert.equal((await ok(farmer.browser, 'GET', `/farmer/crops/plans/${plan.id}`)).activities.find((a) => a.id === 'sowing').start, before.start)

  const propose = () => ok(supervisor.browser, 'POST', `/supervisor/crops/plans/${plan.id}/actions/propose`, {activities: crop.suggested, message: 'Heavy rain tomorrow'})
  plan = await propose()
  assert.equal(plan.statusLabel, 'Revision proposed')
  assert.equal(plan.activities.find((a) => a.id === 'sowing').start, before.start)
  plan = await ok(farmer.browser, 'POST', `/farmer/crops/plans/${plan.id}/actions/reject_proposal`, {})
  assert.equal(plan.status, 'active')
  assert.equal(plan.currentVersionId, plan.acceptedVersionId)
  await propose()
  plan = await ok(farmer.browser, 'POST', `/farmer/crops/plans/${plan.id}/actions/accept`, {})
  assert.ok(plan.activities.find((a) => a.id === 'sowing').start > before.start)
  assert.equal(plan.activities.find((a) => a.id === 'land-prep').done, true)
})

test('warnings and notices reach only their own people, once', async () => {
  const warning = {hazardType: 'heavy_rain', severity: 'high', title: 'Rain tomorrow', message: 'Cover harvested produce.', validHours: 24}
  await ok(supervisor.browser, 'POST', `/supervisor/crops/weather/${farmer.id}/warnings`, warning)
  const weather = await ok(farmer.browser, 'GET', '/farmer/crops/weather')
  assert.equal(weather.warnings[0].title, 'Rain tomorrow')
  assert.equal(await status(other.browser, 'POST', `/farmer/crops/weather/warnings/${weather.warnings[0].id}/acknowledge`), 404)
  await ok(farmer.browser, 'POST', `/farmer/crops/weather/warnings/${weather.warnings[0].id}/acknowledge`)
  await new Promise((resolve) => setTimeout(resolve, 1500))
  const titles = (await ok(supervisor.browser, 'GET', '/notifications')).map((n) => n.title + '|' + n.body)
  assert.ok(titles.some((t) => t.startsWith('HIGH alert') || t.startsWith('MEDIUM alert')), titles.join('\n'))
  assert.equal(titles.filter((t) => t.includes('alert: Rain forecast')).length, 1)
  assert.ok((await ok(other.browser, 'GET', '/notifications')).every((n) => !n.body.includes('Cover harvested')))
})

test('harvest and cancellation end the crop and keep its history', async () => {
  assert.equal(await status(farmer.browser, 'POST', `/farmer/crops/plans/${plan.id}/actions/cancel`, {message: 'Changed my mind'}), 400)
  plan = await ok(farmer.browser, 'POST', `/farmer/crops/plans/${plan.id}/complete`, {actualSowingDate: today, harvestDate: today, actualYield: 12})
  assert.equal(plan.status, 'completed')
  assert.equal(plan.stage, 'Harvested')
  const [row] = await ok(farmer.browser, 'GET', '/farmer/crops/history')
  assert.deepEqual([row.cropName, row.actualCost, row.actualYield], ['Wheat', 1500, 12])

  const input = {cropId: 'wheat', plotId, area: 1, budget: 9000, sowingDate: today}
  const {assessment} = await ok(farmer.browser, 'POST', '/farmer/crops/assess', input)
  assert.ok(assessment.warnings.some((w) => w.code === 'ROTATION_SAME_FAMILY'))
  let second = await ok(farmer.browser, 'POST', '/farmer/crops/plans', {...input, overrides: reasons(assessment), submit: true})
  await ok(supervisor.browser, 'POST', `/supervisor/crops/plans/${second.id}/actions/approve`, {})
  await ok(farmer.browser, 'POST', `/farmer/crops/plans/${second.id}/actions/accept`, {})
  await ok(farmer.browser, 'POST', `/farmer/crops/plans/${second.id}/actions/request_cancellation`, {message: 'No seed available'})
  second = await ok(supervisor.browser, 'POST', `/supervisor/crops/plans/${second.id}/actions/approve_cancellation`, {})
  assert.equal(second.status, 'cancelled')
  const report = await ok(supervisor.browser, 'GET', `/supervisor/crops/farmers/${farmer.id}`)
  assert.equal(report.history.length, 1)
  assert.equal(await status(stranger.browser, 'GET', `/supervisor/crops/farmers/${farmer.id}`), 404)
})
