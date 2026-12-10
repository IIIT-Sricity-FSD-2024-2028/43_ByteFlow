// Only the people on finished work can rate each other; scores, penalties and review follow.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_rating_test'
let api, farmer, supervisor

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
  await resetDatabase(DB)
  api = await start(DB)
  farmer = await newFarmer(84)
  supervisor = await newSupervisor(85)
  await hire(farmer, supervisor)
})
after(async () => { await stop(api); await dropDatabase(DB) })

const scores = (data, value) => Object.fromEntries(data.pending[0].parameters.map(([k]) => [k, value]))

test('a completed visit lets each side rate once, and a very low score records a penalty', async () => {
  assert.equal((await ok(farmer.browser, 'GET', '/ratings')).pending.length, 0)
  await testSql(DB, `INSERT INTO visit_requests (farmer_id, supervisor_id, type, preferred_date, status) VALUES ($1, $2, 'inspection', now(), 'completed')`, [farmer.id, supervisor.id])
  await testSql(DB, `INSERT INTO rating_config (id, settings) VALUES (1, '{"recentWeight": 1}')`)
  const mine = await ok(farmer.browser, 'GET', '/ratings')
  const [due] = mine.pending
  assert.equal(due.type, 'farmer_to_supervisor')
  assert.equal(due.parameters.length, 10)
  const body = {type: due.type, targetId: due.targetId, userId: due.userId, scores: scores(mine, 1)}
  assert.equal(await status(farmer.browser, 'POST', '/ratings', {...body, scores: {overallExperience: 5}}), 400)
  assert.equal(await status(supervisor.browser, 'POST', '/ratings', body), 400)
  const after = await ok(farmer.browser, 'POST', '/ratings', body)
  assert.equal(after.pending.length, 0)
  assert.equal(after.given.length, 1)
  assert.equal(await status(farmer.browser, 'POST', '/ratings', body), 400)

  const theirs = await ok(supervisor.browser, 'GET', '/ratings')
  assert.equal(theirs.profile.score, 200)
  assert.equal(theirs.penalties[0].amount, 500)
  assert.equal(theirs.pending[0].type, 'supervisor_to_farmer')
  assert.equal(await status(farmer.browser, 'GET', '/admin/ratings'), 403)

  const report = await ok(farmer.browser, 'GET', '/analytics')
  assert.ok(report.facts.some(([label]) => label === 'Net'))
  assert.equal((await ok(supervisor.browser, 'GET', '/analytics')).facts[0][0], 'Farmers now')
})
