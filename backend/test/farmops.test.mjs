// Hiring, tasks, attendance, wages, finance, inventory, visits and issues, across every role.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_work_test'
let api, farmer, other, supervisor, stranger, worker, second, planId, activities
const day = (offset = 0) => new Date(Date.now() + 330 * 60_000 + offset * 86_400_000).toISOString().slice(0, 10)
const today = day()
const here = {latitude: 20, longitude: 73.8, accuracy: 10}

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

async function newWorker(n) {
  const {browser, user} = await register(api, 'Worker', n)
  await testSql(DB, `UPDATE users SET profile_completed=true, status='active' WHERE id=$1`, [user.id])
  await testSql(DB, `INSERT INTO worker_profiles (user_id, preferred_language, skills, experience_years, availability) VALUES ($1, 'Hindi', '{Harvesting,Irrigation}', 3, 'Full-time')`, [user.id])
  await testSql(DB, `INSERT INTO worker_locations (worker_id, latitude, longitude, source, village_town, district, state, pin_code, confirmed_at)
    VALUES ($1, 20.01, 73.8, 'MAP', 'Ozar', 'Nashik', 'Maharashtra', '422206', now())`, [user.id])
  return {browser, id: user.id, email: user.email}
}

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  farmer = await newFarmer(61)
  other = await newFarmer(62)
  supervisor = await newSupervisor(63)
  stranger = await newSupervisor(64)
  worker = await newWorker(65)
  second = await newWorker(66)
  await hire(farmer, supervisor)
  await hire(other, stranger)
})
after(async () => { await stop(api); await dropDatabase(DB) })

test('one worker, one farmer, with invitations and applications', async () => {
  const found = await ok(farmer.browser, 'GET', '/farmer/team/search?skill=harvest&maxKm=5')
  assert.equal(found.length, 2)
  assert.equal(found[0].phone, undefined)
  await ok(farmer.browser, 'POST', '/farmer/team/invitations', {workerId: worker.id, dailyWage: 600})
  assert.equal(await status(farmer.browser, 'POST', '/farmer/team/invitations', {workerId: worker.id, dailyWage: 600}), 400)
  await ok(other.browser, 'POST', '/farmer/team/invitations', {identifier: worker.email, dailyWage: 700})
  const mine = await ok(worker.browser, 'GET', '/worker/employment')
  const [theirs, ours] = mine.requests
  assert.equal(await status(second.browser, 'POST', `/worker/requests/${ours.id}/respond`, {decision: 'accept'}), 404)
  await ok(worker.browser, 'POST', `/worker/requests/${ours.id}/respond`, {decision: 'accept'})
  assert.equal(await status(worker.browser, 'POST', `/worker/requests/${theirs.id}/respond`, {decision: 'accept'}), 400)
  assert.equal(await status(worker.browser, 'POST', '/worker/applications', {farmerId: other.id}), 400)
  await ok(second.browser, 'POST', '/worker/applications', {farmerId: farmer.id})
  const [application] = (await ok(farmer.browser, 'GET', '/farmer/team')).requests.filter((r) => r.direction === 'application')
  assert.equal(await status(farmer.browser, 'POST', `/farmer/team/requests/${application.id}/respond`, {decision: 'accept'}), 400)
  const team = await ok(farmer.browser, 'POST', `/farmer/team/requests/${application.id}/respond`, {decision: 'accept', dailyWage: 500})
  assert.equal(team.staff.length, 2)
  assert.equal(await status(other.browser, 'PUT', `/farmer/team/workers/${worker.id}/wage`, {dailyWage: 1}), 404)
  assert.equal(await status(worker.browser, 'GET', '/farmer/team'), 403)
})

test('attendance needs the farmer, and a task needs a checked-in worker', async () => {
  const plot = (await ok(farmer.browser, 'GET', '/farmer/crops/land')).plots[0].id
  const input = {cropId: 'wheat', plotId: plot, area: 1, budget: 20000, sowingDate: today}
  const {assessment} = await ok(farmer.browser, 'POST', '/farmer/crops/assess', input)
  const overrides = Object.fromEntries(assessment.warnings.filter((w) => w.requiresReason).map((w) => [w.code, 'Agreed with my supervisor']))
  const plan = await ok(farmer.browser, 'POST', '/farmer/crops/plans', input)
  planId = plan.id
  await ok(farmer.browser, 'POST', `/farmer/crops/plans/${planId}/actions/submit`, {overrides})
  await ok(supervisor.browser, 'POST', `/supervisor/crops/plans/${planId}/actions/approve`, {})
  await ok(farmer.browser, 'POST', `/farmer/crops/plans/${planId}/actions/accept`, {})
  activities = (await ok(farmer.browser, 'GET', '/farmer/task-activities'))[0].activities

  const body = {planId, activityId: activities[0].id, title: 'Prepare the field', priority: 'high', deadline: today, estimatedHours: 4, mode: 'direct', workerIds: [worker.id]}
  const first = activities.map((a) => a.start).filter(Boolean).sort()[0]
  if (first > today) body.deadline = first
  assert.equal(await status(farmer.browser, 'POST', '/farmer/tasks', body), 400, 'worker not checked in')

  await ok(farmer.browser, 'PUT', '/farmer/attendance-point', {latitude: 20, longitude: 73.8, radiusMeters: 200})
  const attendance = await ok(worker.browser, 'POST', '/worker/attendance/check-in', {location: here})
  assert.equal(attendance.records[0].verification.status, 'verified')
  assert.equal(await status(worker.browser, 'POST', '/worker/attendance/check-in', {location: here}), 400)
  assert.equal(await status(worker.browser, 'POST', '/worker/attendance/check-out'), 400, 'check-in not yet approved')
  const record = attendance.records[0].id
  assert.equal(await status(other.browser, 'POST', `/farmer/attendance/${record}/decision`, {decision: 'approve'}), 404)
  await ok(farmer.browser, 'POST', `/farmer/attendance/${record}/decision`, {decision: 'approve'})

  const [task] = await ok(farmer.browser, 'POST', '/farmer/tasks', body)
  assert.equal(task.workers[0].response, 'awaiting')
  assert.equal(await status(farmer.browser, 'POST', '/farmer/tasks', body), 400, 'one open task per activity')
  assert.equal(await status(worker.browser, 'POST', `/worker/tasks/${task.id}/start`, {location: here}), 400, 'accept first')
  await ok(worker.browser, 'POST', `/worker/tasks/${task.id}/answer`, {accept: true})
  assert.equal(await status(second.browser, 'POST', `/worker/tasks/${task.id}/start`, {location: here}), 404)
  await ok(worker.browser, 'POST', `/worker/tasks/${task.id}/start`, {location: here})

  // An issue holds the task until it is resolved and confirmed.
  const issue = await ok(worker.browser, 'POST', '/issues', {category: 'water', priority: 'high', title: 'Pump broken', description: 'The pump does not start at all', taskId: task.id})
  assert.equal(await status(worker.browser, 'POST', `/worker/tasks/${task.id}/progress`, {progress: 50}), 400)
  assert.equal(await status(other.browser, 'POST', `/issues/${issue.id}/actions/resolve`, {note: 'x'}), 404)
  assert.equal(await status(worker.browser, 'POST', `/issues/${issue.id}/actions/resolve`, {note: 'x'}), 400)
  for (let i = 0; i < 2; i++) {
    await ok(farmer.browser, 'POST', `/issues/${issue.id}/actions/resolve`, {note: 'Fixed'})
    await ok(worker.browser, 'POST', `/issues/${issue.id}/actions/reopen`, {note: 'Still broken'})
  }
  await ok(worker.browser, 'POST', `/issues/${issue.id}/actions/escalate`, {note: 'Needs help'})
  await ok(supervisor.browser, 'POST', `/issues/${issue.id}/actions/acknowledge`, {})
  await ok(supervisor.browser, 'POST', `/issues/${issue.id}/actions/resolve`, {note: 'Replaced the starter'})
  await ok(worker.browser, 'POST', `/issues/${issue.id}/actions/close`, {})
  assert.equal(await status(stranger.browser, 'GET', `/issues/${issue.id}/photos/1`), 404)

  const png = new FormData()
  png.append('file', new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])], {type: 'image/png'}), 'a.png')
  await ok(worker.browser, 'POST', `/issues/${issue.id}/photos`, png)
  const [{photos}] = await ok(farmer.browser, 'GET', '/issues')
  assert.equal((await farmer.browser.call('GET', `/issues/${issue.id}/photos/${photos[0].id}`)).status, 200)

  await ok(worker.browser, 'POST', `/worker/tasks/${task.id}/progress`, {progress: 100, submit: true})
  assert.equal(await status(farmer.browser, 'POST', `/farmer/tasks/${task.id}/review`, {decision: 'send-back'}), 400)
  await ok(farmer.browser, 'POST', `/farmer/tasks/${task.id}/review`, {decision: 'approve'})
})

test('one wage calculation, never paid twice, counted once in finance', async () => {
  await testSql(DB, `UPDATE attendance SET check_in = now() - interval '8 hours' WHERE worker_id = $1`, [worker.id])
  await ok(worker.browser, 'POST', '/worker/attendance/check-out')
  const [record] = (await ok(worker.browser, 'GET', '/worker/attendance')).records
  await ok(farmer.browser, 'POST', `/farmer/attendance/${record.id}/decision`, {decision: 'approve'})
  const team = await ok(farmer.browser, 'GET', '/farmer/team')
  const job = team.staff.find((s) => s.workerId === worker.id)

  // 8 attended hours at ₹600 a day, with a 4-hour task: 540 + 30.
  const preview = await ok(farmer.browser, 'POST', '/farmer/wages/preview', {employmentId: job.id})
  assert.equal(preview.attendanceAmount, 540)
  assert.equal(preview.taskAmount, 30)
  assert.equal(preview.total, 570)
  assert.equal(await status(other.browser, 'POST', '/farmer/wages/preview', {employmentId: job.id}), 404)

  assert.equal(await status(farmer.browser, 'POST', '/farmer/wages', {employmentId: job.id, adjustments: [{amount: -40, reason: 'Late arrival'}]}), 400, 'attendance pay is protected')
  let [payment] = await ok(farmer.browser, 'POST', '/farmer/wages', {employmentId: job.id, adjustments: [{amount: 50, reason: 'Travel'}]})
  assert.equal(payment.amount, 620)
  assert.equal(await status(farmer.browser, 'POST', '/farmer/wages', {employmentId: job.id}), 400)
  await ok(farmer.browser, 'POST', `/farmer/wages/${payment.id}/cancel`)
  ;[payment] = await ok(farmer.browser, 'POST', '/farmer/wages', {employmentId: job.id})
  assert.equal(payment.amount, 570)
  assert.equal(await status(farmer.browser, 'POST', `/farmer/wages/${payment.id}/pay`, {method: 'cash', paidAmount: 100}), 400)

  // Employment ends; the wage is still payable and the history stays.
  await ok(worker.browser, 'POST', '/worker/employment/end', {reason: 'Moving'})
  await ok(farmer.browser, 'POST', `/farmer/wages/${payment.id}/pay`, {method: 'cash'})
  assert.equal(await status(farmer.browser, 'POST', `/farmer/wages/${payment.id}/pay`, {method: 'cash'}), 400)
  const earnings = await ok(worker.browser, 'GET', '/worker/earnings')
  assert.equal(earnings.paid, 570)
  assert.equal((await ok(worker.browser, 'GET', '/worker/employment')).former.length, 1)

  await ok(farmer.browser, 'POST', '/farmer/finance/entries', {kind: 'income', category: 'crop sale', amount: 10000, date: today, planId})
  const items = await ok(farmer.browser, 'POST', '/farmer/inventory', {name: 'Urea', type: 'fertilizer', unit: 'kg', threshold: 10, quantity: 5})
  const item = items[0].id
  assert.equal(await status(farmer.browser, 'POST', `/farmer/inventory/${item}/movements`, {kind: 'use', quantity: 6}), 400)
  await ok(farmer.browser, 'POST', `/farmer/inventory/${item}/movements`, {kind: 'add', quantity: 20, cost: 400})
  const [after] = await ok(farmer.browser, 'POST', `/farmer/inventory/${item}/movements`, {kind: 'use', quantity: 20, planId})
  assert.equal(after.quantity, 5)
  assert.equal(after.status, 'low')
  assert.equal(await status(other.browser, 'POST', `/farmer/inventory/${item}/movements`, {kind: 'use', quantity: 1}), 404)
  assert.equal(await status(farmer.browser, 'DELETE', `/farmer/inventory/${item}`), 400)

  const money = await ok(farmer.browser, 'GET', '/farmer/finance')
  const supervision = money.lines.filter((l) => l.source === 'supervision').reduce((s, l) => s + l.amount, 0)
  assert.ok(supervision > 0)
  assert.equal(money.expenses, 570 + 400 + supervision)
  assert.equal(money.income, 10000)
})

test('attendance is paid without any task, and only once approved', async () => {
  await ok(second.browser, 'POST', '/worker/attendance/check-in', {location: here})
  await testSql(DB, `UPDATE attendance SET check_in = now() - interval '4 hours' WHERE worker_id = $1`, [second.id])
  const [record] = (await ok(second.browser, 'GET', '/worker/attendance')).records
  await ok(farmer.browser, 'POST', `/farmer/attendance/${record.id}/decision`, {decision: 'approve'})
  await ok(second.browser, 'POST', '/worker/attendance/check-out')
  const job = (await ok(farmer.browser, 'GET', '/farmer/team')).staff.find((s) => s.workerId === second.id)
  assert.equal(await status(farmer.browser, 'POST', '/farmer/wages', {employmentId: job.id}), 400, 'check-out not approved yet')
  await ok(farmer.browser, 'POST', `/farmer/attendance/${record.id}/decision`, {decision: 'approve'})
  const preview = await ok(farmer.browser, 'POST', '/farmer/wages/preview', {employmentId: job.id})
  assert.equal(preview.total, 225)
  assert.equal(preview.taskAmount, 0)
})

test('leave is approved by the employer and blocks check-in dates only once', async () => {
  const [leave] = await ok(second.browser, 'POST', '/worker/leave', {type: 'sick', startDate: day(2), endDate: day(3), reason: 'Medical appointment'})
  assert.equal(await status(second.browser, 'POST', '/worker/leave', {type: 'sick', startDate: day(3), endDate: day(4), reason: 'Medical appointment'}), 400)
  assert.equal(await status(second.browser, 'POST', '/worker/leave', {type: 'sick', startDate: today, endDate: today, reason: 'Medical appointment'}), 400)
  assert.equal(await status(other.browser, 'POST', `/farmer/leave/${leave.id}/decision`, {decision: 'approve'}), 404)
  const [decided] = await ok(farmer.browser, 'POST', `/farmer/leave/${leave.id}/decision`, {decision: 'approve'})
  assert.equal(decided.status, 'approved')
})

test('visits follow the plan allowance and end in a report', async () => {
  let visits = await ok(farmer.browser, 'GET', '/farmer/visits')
  const {limit} = visits.quota
  assert.ok(limit >= 1)
  for (let i = 0; i < limit; i++) {
    visits = await ok(farmer.browser, 'POST', '/farmer/visits', {type: 'inspection', preferredDate: day(i + 1)})
    assert.equal(await status(stranger.browser, 'POST', `/supervisor/visits/${visits.requests[0].id}/answer`, {decision: 'accept'}), 404)
    await ok(supervisor.browser, 'POST', `/supervisor/visits/${visits.requests[0].id}/answer`, {decision: 'accept'})
    assert.equal(await status(supervisor.browser, 'POST', `/supervisor/visits/${visits.requests[0].id}/answer`, {decision: 'accept'}), 400)
  }
  assert.equal(await status(farmer.browser, 'POST', '/farmer/visits', {type: 'inspection', preferredDate: day(20)}), 400)
  const requestId = visits.requests[0].id
  const inspections = async () => (await ok(farmer.browser, 'GET', '/farmer/tasks')).filter((t) => t.mode === 'inspection')
  const [task] = await inspections()
  assert.equal((await inspections()).length, limit, 'one task per accepted visit')
  assert.equal(task.title, 'Farm Inspection')
  assert.equal(await status(farmer.browser, 'POST', `/farmer/tasks/${task.id}/cancel`), 400)
  const report = {requestId, inspectionDate: today, type: 'routine', score: 80, submit: false}
  const {savedId} = await ok(supervisor.browser, 'POST', '/supervisor/reports', report)
  assert.equal((await ok(farmer.browser, 'GET', '/farmer/visits')).reports.length, 0)
  assert.equal(await status(supervisor.browser, 'PUT', `/supervisor/reports/${savedId}`, {...report, submit: true}), 400)
  await ok(supervisor.browser, 'PUT', `/supervisor/reports/${savedId}`, {...report, submit: true, observations: 'Healthy', recommendations: 'Irrigate weekly'})
  visits = await ok(farmer.browser, 'GET', '/farmer/visits')
  assert.equal(visits.reports.length, 1)
  assert.equal(visits.requests.find((r) => r.id === requestId).status, 'completed')
  assert.equal(visits.requests.find((r) => r.id === requestId).task.status, 'completed')
  assert.equal(await status(stranger.browser, 'POST', '/supervisor/reports', {...report, requestId: undefined, farmerId: farmer.id}), 404)
  assert.equal((await ok(supervisor.browser, 'GET', '/supervisor/farmers')).length, 1)
})
