// A cancelled paid plan: the refund reduces supervision expense, is never income, and every screen agrees.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {register, password, testSql, start, stop, client, resetDatabase, dropDatabase} from './helpers.mjs'

const bcryptHash = async (value) => createRequire(import.meta.url)('../dist/auth/password').hashPassword(value)
const DB = 'farmops_refund_test'
let api, root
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
  await sql(`UPDATE users SET status='active', verified_until=now() + interval '1 year' WHERE id=$1`, [user.id])
  await sql(`INSERT INTO supervisor_workplaces (supervisor_id, latitude, longitude, source, village_town, district, state, pin_code, confirmed_at)
    VALUES ($1, 20.02, 73.8, 'MAP', 'Mohadi', 'Nashik', 'Maharashtra', '422207', now())`, [user.id])
  return {browser, id: user.id}
}
// Hires and pays the Standard plan (₹2,500 for 3 months).
async function hire(f, s) {
  await ok(f.browser, 'POST', '/farmer/supervision/requests', {supervisorId: s.id, planCode: 'standard'})
  const [{id}] = (await ok(f.browser, 'GET', '/farmer/supervision')).agreements.filter((a) => a.supervisor.id === s.id)
  await ok(s.browser, 'POST', `/supervisor/supervision/${id}/accept`)
  const {paymentId} = await ok(f.browser, 'POST', `/farmer/supervision/requests/${id}/payments`)
  await ok(f.browser, 'POST', `/farmer/supervision/payments/${paymentId}/complete`, {outcome: 'success'})
  return id
}
const finance = (f) => ok(f.browser, 'GET', '/farmer/finance')
const analytics = (browser) => ok(browser, 'GET', '/analytics')
const share = async (s, id) => (await ok(s.browser, 'GET', '/supervisor/supervision')).requests.find((r) => r.id === id).share
const fact = (report, label) => report.facts.find(([name]) => name === label)[1]

let farmer, supervisor, agreementId

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  const [row] = await sql(`INSERT INTO users (name, email, password_hash, role, status) VALUES ('Root Admin','root@example.test',$1,'Superuser','active') RETURNING id`,
    [await bcryptHash(password)])
  assert.ok(row.id)
  root = client(api)
  assert.equal((await root.call('POST', '/auth/login', {identifier: 'root@example.test', password})).status, 200)
  farmer = await newFarmer(81)
  supervisor = await newSupervisor(82)
  agreementId = await hire(farmer, supervisor)
  // Two of the three months have not started yet, so two months are refunded.
  await sql(`UPDATE supervision_agreements SET start_date = $1, end_date = $2 WHERE id = $3`, [day(-5), day(85), agreementId])
})
after(async () => { await stop(api); await dropDatabase(DB) })

test('a cancelled paid plan is a refund that reduces supervision expense, never income', async () => {
  const before = await finance(farmer)
  assert.deepEqual([before.income, before.expenses, before.net], [0, 2500, -2500])
  assert.equal(await share(supervisor, agreementId), 2250)

  await ok(farmer.browser, 'POST', `/farmer/supervision/requests/${agreementId}/cancel`, {})
  const [refund] = await sql('SELECT amount::float AS amount, months FROM refunds WHERE agreement_id = $1', [agreementId])
  assert.deepEqual([refund.amount, refund.months], [1666.67, 2])

  const after = await finance(farmer)
  assert.equal(after.income, 0, 'the refund is not income')
  assert.equal(after.expenses, 833.33, 'supervision expense is reduced by the refund')
  assert.equal(after.net, -833.33)
  assert.equal(after.margin, null)
  assert.deepEqual(after.expensesByCategory.find((c) => c.name === 'supervision'), {name: 'supervision', amount: 833.33})
  assert.equal(after.lines.filter((l) => l.kind === 'income').length, 0)
  const line = after.lines.find((l) => l.source === 'refund')
  assert.deepEqual([line.kind, line.amount], ['expense', -1666.67])
  assert.deepEqual(after.months.map((m) => [m.income, m.expenses, m.net]), [[0, 833.33, -833.33]])

  const report = await analytics(farmer.browser)
  assert.deepEqual([fact(report, 'Income'), fact(report, 'Expenses'), fact(report, 'Net')], [0, 833.33, -833.33])
  assert.equal(await share(supervisor, agreementId), 750, 'supervisor share is 90% of paid minus refunded')
  assert.equal(fact(await analytics(supervisor.browser), 'Your share of plan fees'), 750)
  assert.equal(fact(await analytics(supervisor.browser), 'Refunded to farmers'), 1666.67)
})

test('admin transactions and their CSV list the refund once, next to the payment', async () => {
  const page = await ok(root, 'GET', '/admin/transactions')
  const mine = page.items.filter((t) => t.agreementId === agreementId)
  assert.equal(mine.length, 2)
  const payment = mine.find((t) => t.kind === 'payment')
  const refund = mine.find((t) => t.kind === 'refund')
  assert.deepEqual([payment.status, payment.amount], ['succeeded', 2500])
  assert.deepEqual([refund.status, refund.amount, refund.platformAmount, refund.supervisorAmount], ['refunded', 1666.67, null, null])
  assert.match(refund.reference, /^FARMOPS-REFUND-/)

  const csv = (await root.call('GET', '/admin/export/transactions')).body.toString()
  const rows = csv.split('\r\n').filter((r) => r.includes(refund.reference))
  assert.equal(rows.length, 1)
  assert.match(rows[0], /"refund"/)
  assert.match(rows[0], /"1666\.67"/)
})

test('cancelling again does not create a second refund or a second payment', async () => {
  assert.ok((await farmer.browser.call('POST', `/farmer/supervision/requests/${agreementId}/cancel`, {})).status >= 400)
  assert.equal((await sql('SELECT count(*)::int AS n FROM refunds WHERE agreement_id = $1', [agreementId]))[0].n, 1)
  assert.equal((await sql(`SELECT count(*)::int AS n FROM payments WHERE agreement_id = $1 AND status = 'succeeded'`, [agreementId]))[0].n, 1)
  assert.equal((await finance(farmer)).expenses, 833.33)
})

test('a term that has already started refunds nothing and leaves finance unchanged', async () => {
  const other = await newFarmer(83)
  const boss = await newSupervisor(84)
  const id = await hire(other, boss)
  await sql(`UPDATE supervision_agreements SET start_date = $1, end_date = $2 WHERE id = $3`, [day(-100), day(80), id])
  assert.equal(await share(boss, id), 2250)

  assert.equal(await status(other.browser, 'POST', `/farmer/supervision/requests/${id}/cancel`, {}), 200)
  assert.equal((await sql('SELECT count(*)::int AS n FROM refunds WHERE agreement_id = $1', [id]))[0].n, 0)
  const money = await finance(other)
  assert.deepEqual([money.income, money.expenses, money.net], [0, 2500, -2500])
  assert.equal(money.lines.filter((l) => l.source === 'refund').length, 0)
})
