// One definition of a supervisor's farmers, shared by the inbox, Farmers page, analytics and admin operations.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {client, register, password, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_supervisor_counts_test'
let api, root, supervisor, ravi, lakshmi, kiran, meera

const bcryptHash = async (value) => createRequire(import.meta.url)('../dist/auth/password').hashPassword(value)
const sql = (text, values) => testSql(DB, text, values)
const ok = async (browser, method, path, body) => {
  const result = await browser.call(method, path, body)
  assert.ok(result.status < 300, `${method} ${path} ${result.status} ${JSON.stringify(result.body)}`)
  return result.body.data
}

async function newFarmer(n) {
  const {browser, user} = await register(api, 'Farmer', n)
  await ok(browser, 'PUT', '/farmer/profile/about', {name: 'Farmer ' + n, phone: user.phone, preferredLanguage: 'English'})
  await ok(browser, 'PUT', '/farmer/profile/farm', {farmArea: 5, farmAreaUnit: 'Acres'})
  await ok(browser, 'PUT', '/farmer/location', {latitude: 20, longitude: 73.8, source: 'MAP', villageTown: 'Ozar', district: 'Nashik', state: 'Maharashtra', pinCode: '422206'})
  return {browser, id: user.id}
}
async function newSupervisor(n) {
  const {browser, user} = await register(api, 'Supervisor', n)
  await sql(`UPDATE users SET status='active', verified_until=now() + interval '1 year' WHERE id=$1`, [user.id])
  await sql(`INSERT INTO supervisor_workplaces (supervisor_id, latitude, longitude, source, village_town, district, state, pin_code, confirmed_at)
    VALUES ($1, 20.02, 73.8, 'MAP', 'Mohadi', 'Nashik', 'Maharashtra', '422207', now())`, [user.id])
  return {browser, id: user.id}
}
// Request and accept. Returns the agreement id.
async function request(f, s) {
  await ok(f.browser, 'POST', '/farmer/supervision/requests', {supervisorId: s.id, planCode: 'standard'})
  const agreement = (await ok(f.browser, 'GET', '/farmer/supervision')).agreements[0]
  await ok(s.browser, 'POST', `/supervisor/supervision/${agreement.id}/accept`)
  return agreement.id
}
async function pay(f, agreementId) {
  const {paymentId} = await ok(f.browser, 'POST', `/farmer/supervision/requests/${agreementId}/payments`)
  await ok(f.browser, 'POST', `/farmer/supervision/payments/${paymentId}/complete`, {outcome: 'success'})
}

const inbox = () => ok(supervisor.browser, 'GET', '/supervisor/supervision')
const farmersPage = () => ok(supervisor.browser, 'GET', '/supervisor/farmers')
const analyticsFarmersNow = async () => (await ok(supervisor.browser, 'GET', '/analytics')).facts.find((f) => f[0] === 'Farmers now')[1]
const adminRow = async () => (await ok(root, 'GET', '/admin/operations')).supervisors.find((s) => s.id === supervisor.id)
const adminSupervised = async () => (await ok(root, 'GET', '/admin/operations')).farmers.supervised

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  await sql(`INSERT INTO users (name, email, password_hash, role, status) VALUES ('Root Admin','root@example.test',$1,'Superuser','active')`, [await bcryptHash(password)])
  root = client(api)
  assert.equal((await root.call('POST', '/auth/login', {identifier: 'root@example.test', password})).status, 200)
  supervisor = await newSupervisor(91)
  ravi = await newFarmer(92)
  lakshmi = await newFarmer(93)
  kiran = await newFarmer(94)
  meera = await newFarmer(95)
  // Paid and in force.
  await pay(ravi, await request(ravi, supervisor))
  // Accepted but unpaid: awaiting payment, not a farmer yet.
  lakshmi.agreement = await request(lakshmi, supervisor)
  // Paid, then cancelled by the supervisor: neither.
  kiran.agreement = await request(kiran, supervisor)
  await pay(kiran, kiran.agreement)
  await ok(kiran.browser, 'POST', `/farmer/supervision/requests/${kiran.agreement}/cancel`, {reason: 'Moved away from the district'})
  // Request still waiting for an answer: neither.
  await ok(meera.browser, 'POST', '/farmer/supervision/requests', {supervisorId: supervisor.id, planCode: 'standard'})
})
after(async () => { await stop(api); await dropDatabase(DB) })

test('the supervisor inbox reports active farmers (paid, in force) apart from awaiting payment', async () => {
  const data = await inbox()
  assert.deepEqual(data.farmers, {active: 1, awaitingPayment: 1})
  const active = data.requests.filter((r) => r.active).map((r) => r.farmer.name)
  assert.deepEqual(active, ['Farmer 92'])
  assert.equal(data.requests.filter((r) => r.status === 'accepted' && !r.paid).length, 1)
})

test('the Farmers page, analytics and admin operations give the same farmer count', async () => {
  assert.equal((await farmersPage()).length, 1)
  assert.equal(await analyticsFarmersNow(), 1)
  assert.equal((await adminRow()).farmers, 1)
  assert.equal(await adminSupervised(), 1)
})

test('once the unpaid farmer pays, every screen counts two and none awaits payment', async () => {
  await pay(lakshmi, lakshmi.agreement)
  const data = await inbox()
  assert.deepEqual(data.farmers, {active: 2, awaitingPayment: 0})
  assert.equal((await farmersPage()).length, 2)
  assert.equal(await analyticsFarmersNow(), 2)
  assert.equal((await adminRow()).farmers, 2)
  assert.equal(await adminSupervised(), 2)
})
