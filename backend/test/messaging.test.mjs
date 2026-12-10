// Who may message whom, read state and live updates.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_messaging_test'
let api, farmer, other, supervisor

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
  farmer = await newFarmer(81)
  other = await newFarmer(82)
  supervisor = await newSupervisor(83)
  await hire(farmer, supervisor)
})
after(async () => { await stop(api); await dropDatabase(DB) })

test('only people working together can message, and history stays with them', async () => {
  const contacts = await ok(farmer.browser, 'GET', '/messages/contacts')
  assert.deepEqual(contacts.map((c) => [c.id, c.canSend, c.online]), [[supervisor.id, true, false]])
  const live = new AbortController()
  const stream = await fetch(api.base + '/events', {headers: {Cookie: supervisor.browser.cookie}, signal: live.signal})
  assert.equal(stream.status, 200)
  // The stream must actually deliver an event.
  const reader = stream.body.getReader()
  let received = ''
  while (!received.includes('data:')) received += new TextDecoder().decode((await reader.read()).value)
  assert.equal((await ok(farmer.browser, 'GET', '/messages/contacts'))[0].online, true)
  live.abort()
  await ok(farmer.browser, 'POST', `/messages/${supervisor.id}`, {body: 'Leaves are turning yellow'})
  await ok(farmer.browser, 'POST', `/messages/${supervisor.id}`, {body: 'On the north plot'})
  const [inbox] = await ok(supervisor.browser, 'GET', '/messages/contacts')
  assert.equal(inbox.unread, 2)
  const notices = (await ok(supervisor.browser, 'GET', '/notifications')).filter((n) => n.title.startsWith('Message from'))
  assert.equal(notices.length, 1)
  assert.equal((await ok(supervisor.browser, 'GET', `/messages/${farmer.id}`)).length, 2)
  assert.equal((await ok(supervisor.browser, 'GET', '/messages/contacts'))[0].unread, 0)

  assert.equal(await status(other.browser, 'POST', `/messages/${supervisor.id}`, {body: 'hello'}), 403)
  assert.equal(await status(other.browser, 'GET', `/messages/${farmer.id}`), 404)
  assert.equal(await status(farmer.browser, 'POST', `/messages/${other.id}`, {body: 'hello'}), 403)
  assert.equal(await status(farmer.browser, 'POST', `/messages/${supervisor.id}`, {body: '   '}), 400)

  await testSql(DB, `UPDATE supervision_agreements SET end_date = (now() AT TIME ZONE 'Asia/Kolkata')::date`)
  assert.equal(await status(supervisor.browser, 'POST', `/messages/${farmer.id}`, {body: 'late'}), 403)
  assert.equal((await ok(farmer.browser, 'GET', `/messages/${supervisor.id}`)).length, 2)
})
