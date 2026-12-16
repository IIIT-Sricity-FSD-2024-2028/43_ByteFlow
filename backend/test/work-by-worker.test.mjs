// Farmer analytics "Work by worker": one row per worker, with hours under Hours and wages under Wages paid.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_work_by_worker_test'
let api, farmer
const here = {latitude: 20, longitude: 73.8, accuracy: 10}

const ok = async (browser, method, path, body) => {
  const result = await browser.call(method, path, body)
  assert.ok(result.status < 300, `${method} ${path} ${result.status} ${JSON.stringify(result.body)}`)
  return result.body.data
}
const sql = (text, values) => testSql(DB, text, values)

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
// A paid supervision plan unlocks the farm, as in the other work tests.
async function hire(f, s) {
  await ok(f.browser, 'POST', '/farmer/supervision/requests', {supervisorId: s.id, planCode: 'standard'})
  const [{id}] = (await ok(f.browser, 'GET', '/farmer/supervision')).agreements
  await ok(s.browser, 'POST', `/supervisor/supervision/${id}/accept`)
  const {paymentId} = await ok(f.browser, 'POST', `/farmer/supervision/requests/${id}/payments`)
  await ok(f.browser, 'POST', `/farmer/supervision/payments/${paymentId}/complete`, {outcome: 'success'})
}
async function newWorker(n) {
  const {browser, user} = await register(api, 'Worker', n)
  // Every test account gets the same name, so each worker gets their own.
  const name = `Worker ${n}`
  await sql(`UPDATE users SET name = $2, profile_completed=true, status='active' WHERE id=$1`, [user.id, name])
  await sql(`INSERT INTO worker_profiles (user_id, preferred_language, skills, experience_years, availability) VALUES ($1, 'Hindi', '{Harvesting,Irrigation}', 3, 'Full-time')`, [user.id])
  await sql(`INSERT INTO worker_locations (worker_id, latitude, longitude, source, village_town, district, state, pin_code, confirmed_at)
    VALUES ($1, 20.01, 73.8, 'MAP', 'Ozar', 'Nashik', 'Maharashtra', '422206', now())`, [user.id])
  return {browser, id: user.id, name}
}
// Hires the worker, works one shift of the given length, approves it and pays it in full.
async function workAndPay(w, hours, pay) {
  await ok(farmer.browser, 'POST', '/farmer/team/invitations', {workerId: w.id, dailyWage: 600})
  const [request] = (await ok(w.browser, 'GET', '/worker/employment')).requests
  await ok(w.browser, 'POST', `/worker/requests/${request.id}/respond`, {decision: 'accept'})
  await ok(w.browser, 'POST', '/worker/attendance/check-in', {location: here})
  const [checkIn] = (await ok(w.browser, 'GET', '/worker/attendance')).records
  await ok(farmer.browser, 'POST', `/farmer/attendance/${checkIn.id}/decision`, {decision: 'approve'})
  await sql(`UPDATE attendance SET check_in = now() - interval '${hours} hours' WHERE worker_id = $1`, [w.id])
  await ok(w.browser, 'POST', '/worker/attendance/check-out')
  const [record] = (await ok(w.browser, 'GET', '/worker/attendance')).records
  await ok(farmer.browser, 'POST', `/farmer/attendance/${record.id}/decision`, {decision: 'approve'})
  if (pay) {
    const employmentId = (await ok(farmer.browser, 'GET', '/farmer/team')).staff.find((s) => s.workerId === w.id).id
    const [created] = await ok(farmer.browser, 'POST', '/farmer/wages', {employmentId})
    await ok(farmer.browser, 'POST', `/farmer/wages/${created.id}/pay`, {method: 'cash'})
  }
}

const table = async () => (await ok(farmer.browser, 'GET', '/analytics')).tables.find((t) => t.title === 'Work by worker')

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  farmer = await newFarmer(101)
  await hire(farmer, await newSupervisor(102))
})
after(async () => { await stop(api); await dropDatabase(DB) })

test('with no approved work the table is empty and keeps its four columns', async () => {
  const empty = await table()
  assert.deepEqual(empty.columns, ['Worker', 'Approved days', 'Hours', 'Wages paid'])
  assert.deepEqual(empty.rows, [])
})

test('each worker gets one row: days, hours and wages paid in their own columns', async () => {
  const eight = await newWorker(103)
  const four = await newWorker(104)
  await workAndPay(eight, 8, true)
  await workAndPay(four, 4, false)

  const report = await table()
  assert.deepEqual(report.columns, ['Worker', 'Approved days', 'Hours', 'Wages paid'])
  assert.equal(report.rows.length, 2)
  for (const row of report.rows) assert.equal(row.length, report.columns.length, `row ${JSON.stringify(row)}`)

  const [truth] = await sql(`SELECT u.id, sum(a.hours)::float AS hours FROM attendance a JOIN users u ON u.id = a.worker_id WHERE a.farmer_id = $1 AND a.worker_id = $2 AND a.status = 'approved' GROUP BY u.id`, [farmer.id, eight.id])
  const payment = await sql(`SELECT sum(paid_amount)::float AS paid FROM wage_payments WHERE worker_id = $1 AND status = 'paid'`, [eight.id])
  const eightRow = report.rows.find((r) => r[0] === eight.name)
  assert.equal(eightRow[1], 1)
  assert.ok(Math.abs(eightRow[2] - truth.hours) < 0.01, `hours ${eightRow[2]} vs ${truth.hours}`)
  assert.ok(Math.abs(eightRow[2] - 8) < 0.05, 'eight hours worked')
  assert.equal(eightRow[3], payment[0].paid)
  assert.ok(eightRow[3] > 0)

  const fourRow = report.rows.find((r) => r[0] === four.name)
  assert.deepEqual([fourRow[1], fourRow[3]], [1, 0], 'unpaid worker shows zero wages paid')
  assert.ok(Math.abs(fourRow[2] - 4) < 0.05)

  // Sorted by hours, most first, as the server has always done.
  assert.deepEqual(report.rows.map((r) => r[0]), [eight.name, four.name])
})
