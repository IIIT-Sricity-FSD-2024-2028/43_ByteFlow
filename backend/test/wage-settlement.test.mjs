// A wage payment settles in parts: partial leaves the balance outstanding, overpayment is refused, and worker, farmer and finance agree.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_wage_settle_test'
let api, farmer, worker
const here = {latitude: 20, longitude: 73.8, accuracy: 10}

const ok = async (browser, method, path, body) => {
  const result = await browser.call(method, path, body)
  assert.ok(result.status < 300, `${method} ${path} ${result.status} ${JSON.stringify(result.body)}`)
  return result.body.data
}
const status = async (browser, method, path, body) => (await browser.call(method, path, body)).status
const sql = (text, values) => testSql(DB, text, values)

async function newFarmer(n) {
  const {browser, user} = await register(api, 'Farmer', n)
  await ok(browser, 'PUT', '/farmer/profile/about', {name: 'Farmer ' + n, phone: user.phone, preferredLanguage: 'English'})
  await ok(browser, 'PUT', '/farmer/profile/farm', {farmArea: 5, farmAreaUnit: 'Acres'})
  await ok(browser, 'PUT', '/farmer/location', {latitude: 20, longitude: 73.8, source: 'MAP', villageTown: 'Ozar', district: 'Nashik', state: 'Maharashtra', pinCode: '422206'})
  return {browser, id: user.id}
}
async function newWorker(n) {
  const {browser, user} = await register(api, 'Worker', n)
  await sql(`UPDATE users SET profile_completed=true, status='active' WHERE id=$1`, [user.id])
  await sql(`INSERT INTO worker_profiles (user_id, preferred_language, skills, experience_years, availability) VALUES ($1, 'Hindi', '{Harvesting,Irrigation}', 3, 'Full-time')`, [user.id])
  await sql(`INSERT INTO worker_locations (worker_id, latitude, longitude, source, village_town, district, state, pin_code, confirmed_at)
    VALUES ($1, 20.01, 73.8, 'MAP', 'Ozar', 'Nashik', 'Maharashtra', '422206', now())`, [user.id])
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

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  farmer = await newFarmer(91)
  await hire(farmer, await newSupervisor(93))
  worker = await newWorker(92)
  await ok(farmer.browser, 'POST', '/farmer/team/invitations', {workerId: worker.id, dailyWage: 600})
  const [request] = (await ok(worker.browser, 'GET', '/worker/employment')).requests
  await ok(worker.browser, 'POST', `/worker/requests/${request.id}/respond`, {decision: 'accept'})
  // One 8-hour day, approved: 90% of ₹600 is ₹540 guaranteed.
  await ok(worker.browser, 'POST', '/worker/attendance/check-in', {location: here})
  const [checkIn] = (await ok(worker.browser, 'GET', '/worker/attendance')).records
  await ok(farmer.browser, 'POST', `/farmer/attendance/${checkIn.id}/decision`, {decision: 'approve'})
  await sql(`UPDATE attendance SET check_in = now() - interval '8 hours' WHERE worker_id = $1`, [worker.id])
  await ok(worker.browser, 'POST', '/worker/attendance/check-out')
  const [record] = (await ok(worker.browser, 'GET', '/worker/attendance')).records
  await ok(farmer.browser, 'POST', `/farmer/attendance/${record.id}/decision`, {decision: 'approve'})
})
after(async () => { await stop(api); await dropDatabase(DB) })

const employmentId = async () => (await ok(farmer.browser, 'GET', '/farmer/team')).staff.find((s) => s.workerId === worker.id).id
const payment = async () => (await ok(farmer.browser, 'GET', '/farmer/wages'))[0]
const money = () => ok(farmer.browser, 'GET', '/farmer/finance')
const earnings = () => ok(worker.browser, 'GET', '/worker/earnings')

test('a partial payment leaves the balance outstanding, and excess is refused', async () => {
  // ₹540 attendance plus a ₹50 travel adjustment: ₹590, of which ₹540 is guaranteed.
  const [created] = await ok(farmer.browser, 'POST', '/farmer/wages', {employmentId: await employmentId(), adjustments: [{amount: 50, reason: 'Travel'}]})
  assert.equal(created.amount, 590)
  assert.equal(await status(farmer.browser, 'POST', `/farmer/wages/${created.id}/pay`, {method: 'cash', paidAmount: 100}), 400, 'below the guaranteed pay')
  assert.equal(await status(farmer.browser, 'POST', `/farmer/wages/${created.id}/pay`, {method: 'cash', paidAmount: 600}), 400, 'more than is owed')

  await ok(farmer.browser, 'POST', `/farmer/wages/${created.id}/pay`, {method: 'cash', paidAmount: 540, reference: 'CASH-PART'})
  const partial = await payment()
  assert.deepEqual([partial.status, partial.paidAmount, partial.outstanding], ['pending', 540, 50])
  assert.equal(await status(farmer.browser, 'POST', `/farmer/wages/${created.id}/cancel`), 400, 'money already moved')

  assert.equal(await status(farmer.browser, 'POST', `/farmer/wages/${created.id}/pay`, {method: 'cash', paidAmount: 60}), 400, 'excess over the balance')
  assert.equal((await payment()).paidAmount, 540, 'the refused excess changed nothing')

  const mine = await earnings()
  assert.deepEqual([mine.paid, mine.pending], [540, 50])
  const books = await money()
  // The ₹2,500 supervision plan paid in setup is an expense too.
  assert.equal(books.expenses, 2500 + 540)
  assert.deepEqual([books.pendingWages.amount, books.pendingWages.count], [50, 1])
  assert.deepEqual(books.lines.filter((l) => l.source === 'wage').map((l) => [l.kind, l.category, l.amount]), [['expense', 'labour', 540]])
})

test('the balance settles the payment exactly, and a repeat does nothing', async () => {
  const id = (await payment()).id
  await ok(farmer.browser, 'POST', `/farmer/wages/${id}/pay`, {method: 'UPI', reference: 'UPI-BAL'})
  const settled = await payment()
  assert.deepEqual([settled.status, settled.paidAmount, settled.outstanding], ['paid', 590, 0])

  assert.equal(await status(farmer.browser, 'POST', `/farmer/wages/${id}/pay`, {method: 'UPI'}), 400, 'repeat submit')
  assert.equal(await status(farmer.browser, 'POST', `/farmer/wages/${id}/pay`, {method: 'cash', paidAmount: 50}), 400, 'nothing left to pay')
  assert.equal((await payment()).paidAmount, 590)

  const mine = await earnings()
  assert.deepEqual([mine.paid, mine.pending], [590, 0])
  const books = await money()
  assert.equal(books.expenses, 2500 + 590)
  assert.deepEqual([books.pendingWages.amount, books.pendingWages.count], [0, 0])
})
