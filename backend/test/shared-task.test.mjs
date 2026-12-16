// A direct task shared by two workers: each one's own answer, and the 10-minute window for an unanswered one.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_shared_task_test'
const here = {latitude: 20, longitude: 73.8, accuracy: 10}
const day = (offset = 0) => new Date(Date.now() + 330 * 60_000 + offset * 86_400_000).toISOString().slice(0, 10)
const today = day()
let api, farmer, supervisor, first, second, planId, activities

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
async function newSupervisor(n) {
  const {browser, user} = await register(api, 'Supervisor', n)
  await sql(`UPDATE users SET status='active', verified_until=now() + interval '1 year' WHERE id=$1`, [user.id])
  await sql(`INSERT INTO supervisor_workplaces (supervisor_id, latitude, longitude, source, village_town, district, state, pin_code, confirmed_at)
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
async function newWorker(n) {
  const {browser, user} = await register(api, 'Worker', n)
  await sql(`UPDATE users SET profile_completed=true, status='active' WHERE id=$1`, [user.id])
  await sql(`INSERT INTO worker_profiles (user_id, preferred_language, skills, experience_years, availability) VALUES ($1, 'Hindi', '{Harvesting,Irrigation}', 3, 'Full-time')`, [user.id])
  await sql(`INSERT INTO worker_locations (worker_id, latitude, longitude, source, village_town, district, state, pin_code, confirmed_at)
    VALUES ($1, 20.01, 73.8, 'MAP', 'Ozar', 'Nashik', 'Maharashtra', '422206', now())`, [user.id])
  return {browser, id: user.id}
}
// Invite, accept, and check in for the day.
async function employ(f, w, wage) {
  await ok(f.browser, 'POST', '/farmer/team/invitations', {workerId: w.id, dailyWage: wage})
  const request = (await ok(w.browser, 'GET', '/worker/employment')).requests[0]
  await ok(w.browser, 'POST', `/worker/requests/${request.id}/respond`, {decision: 'accept'})
  await ok(w.browser, 'POST', '/worker/attendance/check-in', {location: here})
}
const tasksOf = async (browser) => (await ok(browser, 'GET', '/worker/tasks')).tasks
const workerState = (task, id) => task.workers.find((w) => w.id === id)?.response
// Same rule the app uses for the first task: no earlier than the first activity starts.
const deadlineFor = (list) => { const earliest = list.map((a) => a.start).filter(Boolean).sort()[0]; return earliest > today ? earliest : today }

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  farmer = await newFarmer(71)
  supervisor = await newSupervisor(72)
  await hire(farmer, supervisor)
  first = await newWorker(73)
  second = await newWorker(74)
  await ok(farmer.browser, 'PUT', '/farmer/attendance-point', {latitude: 20, longitude: 73.8, radiusMeters: 200})
  await employ(farmer, first, 600)
  await employ(farmer, second, 600)

  const plot = (await ok(farmer.browser, 'GET', '/farmer/crops/land')).plots[0].id
  const input = {cropId: 'wheat', plotId: plot, area: 1, budget: 20000, sowingDate: today}
  const {assessment} = await ok(farmer.browser, 'POST', '/farmer/crops/assess', input)
  const overrides = Object.fromEntries(assessment.warnings.filter((w) => w.requiresReason).map((w) => [w.code, 'Agreed with my supervisor']))
  planId = (await ok(farmer.browser, 'POST', '/farmer/crops/plans', input)).id
  await ok(farmer.browser, 'POST', `/farmer/crops/plans/${planId}/actions/submit`, {overrides})
  await ok(supervisor.browser, 'POST', `/supervisor/crops/plans/${planId}/actions/approve`, {})
  await ok(farmer.browser, 'POST', `/farmer/crops/plans/${planId}/actions/accept`, {})
  activities = (await ok(farmer.browser, 'GET', '/farmer/task-activities'))[0].activities
})
after(async () => { await stop(api); await dropDatabase(DB) })

// Each worker answers for their own part; the server only ever changes that worker's row.
test('two workers on one task each see and answer their own assignment', async () => {
  const [task] = await ok(farmer.browser, 'POST', '/farmer/tasks', {planId, activityId: activities[0].id, title: 'Shared field prep', priority: 'high', deadline: deadlineFor(activities), estimatedHours: 4, mode: 'direct', workerIds: [first.id, second.id]})
  assert.equal(workerState(task, first.id), 'awaiting')
  assert.equal(workerState(task, second.id), 'awaiting')

  await ok(second.browser, 'POST', `/worker/tasks/${task.id}/answer`, {accept: true})
  const seenByFirst = (await tasksOf(first.browser)).find((t) => t.id === task.id)
  assert.equal(workerState(seenByFirst, first.id), 'awaiting', 'first worker still has to answer')
  assert.equal(workerState(seenByFirst, second.id), 'accepted')
  assert.equal(await status(first.browser, 'POST', `/worker/tasks/${task.id}/answer`, {accept: true}), 200)
  assert.equal(await status(first.browser, 'POST', `/worker/tasks/${task.id}/answer`, {accept: true}), 400, 'a second accept is refused')
  const seenBySecond = (await tasksOf(second.browser)).find((t) => t.id === task.id)
  assert.equal(workerState(seenBySecond, first.id), 'accepted')
  assert.equal(workerState(seenBySecond, second.id), 'accepted')
})

// The 10-minute window lapses only the row nobody answered; an accepted row is never touched.
test('an unanswered assignment lapses after its window; an accepted one is left alone', async () => {
  assert.ok(activities.length >= 2, 'the plan needs a second activity for a second open task')
  const [task] = await ok(farmer.browser, 'POST', '/farmer/tasks', {planId, activityId: activities[1].id, title: 'Window check', priority: 'low', deadline: deadlineFor(activities.slice(1)), estimatedHours: 1, mode: 'direct', workerIds: [first.id, second.id]})
  await ok(second.browser, 'POST', `/worker/tasks/${task.id}/answer`, {accept: true})
  await sql(`UPDATE task_assignments SET respond_by = now() + interval '5 minutes' WHERE task_id = $1 AND worker_id = $2`, [task.id, first.id])
  let seen = (await tasksOf(first.browser)).find((t) => t.id === task.id)
  assert.equal(workerState(seen, first.id), 'awaiting', 'inside the window nothing lapses')

  await sql(`UPDATE task_assignments SET respond_by = now() - interval '1 minute' WHERE task_id = $1 AND worker_id = $2`, [task.id, first.id])
  // An expired assignment leaves the worker's own list, so the lapse is read from the farmer's view.
  seen = (await ok(farmer.browser, 'GET', '/farmer/tasks')).find((t) => t.id === task.id)
  assert.equal(workerState(seen, first.id), 'expired')
  assert.equal(workerState(seen, second.id), 'accepted', 'the accepted worker keeps the assignment')
  assert.equal((await tasksOf(second.browser)).find((t) => t.id === task.id)?.workers.find((w) => w.id === second.id)?.response, 'accepted')
  assert.equal(await status(first.browser, 'POST', `/worker/tasks/${task.id}/answer`, {accept: true}), 400, 'an expired assignment cannot be answered')
})
