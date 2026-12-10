// Terms ending, grace, renewal, replacement and refunds.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_lifecycle_test'
let api, farmer, first, second
const day = (offset = 0) => new Date(Date.now() + 330 * 60_000 + offset * 86_400_000).toISOString().slice(0, 10)
const sql = (text, values) => testSql(DB, text, values)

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

const overview = () => ok(farmer.browser, 'GET', '/farmer/supervision')
const latest = async () => (await overview()).agreements[0]
const entry = {name: 'Seed', type: 'seeds', unit: 'kg', threshold: 1}

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  farmer = await newFarmer(71)
  first = await newSupervisor(72)
  second = await newSupervisor(73)
  await hire(farmer, first)
})
after(async () => { await stop(api); await dropDatabase(DB) })

test('a term that ends leaves records readable, frees the place and can be renewed', async () => {
  assert.equal((await overview()).canRenew, false)
  await sql(`UPDATE supervision_agreements SET start_date = $1, end_date = $2`, [day(-80), day(7)])
  assert.equal((await overview()).canRenew, true)
  const notices = await ok(farmer.browser, 'GET', '/notifications')
  assert.ok(notices.some((n) => n.title === 'Supervision ends soon'))

  await sql(`UPDATE supervision_agreements SET end_date = $1`, [day()])
  const state = await overview()
  assert.equal(state.access, 'readonly')
  assert.equal(state.agreements[0].status, 'ended')
  assert.equal(state.graceEnds, day(7))
  assert.equal(state.stage, 'unlocked')
  await ok(farmer.browser, 'GET', '/farmer/inventory')
  await ok(farmer.browser, 'GET', '/farmer/crops/plans')
  assert.equal(await status(farmer.browser, 'POST', '/farmer/inventory', entry), 403)
  assert.equal(await status(farmer.browser, 'GET', '/farmer/wages'), 200)
  assert.equal(await status(farmer.browser, 'POST', '/farmer/wages/preview', {employmentId: 999}), 404, 'wages stay open')
  assert.equal((await ok(first.browser, 'GET', '/supervisor/supervision')).capacity[0].taken, 0)

  await hire(farmer, second)
  assert.equal((await overview()).access, 'full')
  await ok(farmer.browser, 'POST', '/farmer/inventory', entry)
})

test('a renewal waits for the running term and cancelling refunds unused months', async () => {
  await sql(`UPDATE supervision_agreements SET end_date = $1 WHERE status = 'accepted'`, [day(10)])
  await hire(farmer, second)
  const state = await overview()
  const [renewal] = state.agreements
  assert.equal(renewal.startDate, day(10))
  assert.equal(renewal.followsId, state.currentId)
  assert.equal(state.access, 'full')
  assert.equal(await status(farmer.browser, 'POST', '/farmer/supervision/requests', {supervisorId: first.id, planCode: 'standard'}), 409)
  // The waiting renewal has not started, so all of it comes back.
  await ok(farmer.browser, 'POST', `/farmer/supervision/requests/${renewal.id}/cancel`, {})
  assert.equal((await latest()).refund.amount, 2500)
})

test('an unavailable supervisor keeps routine work open and can be replaced', async () => {
  const before = (await overview()).currentId
  await sql(`UPDATE supervision_agreements SET start_date = $1, end_date = $2 WHERE id = $3`, [day(-5), day(85), before])
  await sql(`UPDATE users SET status = 'blocked' WHERE id = $1`, [second.id])
  const state = await overview()
  assert.equal(state.supervisorUnavailable, true)
  assert.equal(state.access, 'full')
  await ok(farmer.browser, 'POST', '/farmer/inventory', {...entry, name: 'Urea'})
  assert.equal(await status(farmer.browser, 'POST', '/farmer/visits', {type: 'inspection', preferredDate: day(1)}), 400)

  await hire(farmer, first)
  const done = await overview()
  const old = done.agreements.find((a) => a.id === before)
  assert.equal(old.status, 'cancelled')
  assert.deepEqual([old.refund.months, old.refund.amount], [2, 1666.67])
  assert.equal(done.agreements[0].startDate, day())
  assert.equal(done.access, 'full')
  assert.equal(done.currentId, done.agreements[0].id)
})

test('unpaid and unanswered changes lapse', async () => {
  await ok(farmer.browser, 'POST', `/farmer/supervision/requests/${(await overview()).currentId}/cancel`, {})
  assert.equal((await overview()).access, 'readonly')
  await ok(farmer.browser, 'POST', '/farmer/supervision/requests', {supervisorId: first.id, planCode: 'standard'})
  const {id} = await latest()
  await ok(first.browser, 'POST', `/supervisor/supervision/${id}/accept`)
  const [{hours}] = await sql(`SELECT round(extract(epoch FROM expires_at - now()) / 3600) AS hours FROM supervision_agreements WHERE id = $1`, [id])
  assert.equal(Number(hours), 48)
  await sql(`UPDATE supervision_agreements SET expires_at = now() - interval '1 minute' WHERE id = $1`, [id])
  assert.equal((await latest()).status, 'expired')
})
