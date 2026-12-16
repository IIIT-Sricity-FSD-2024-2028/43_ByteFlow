// Farmer issues: who can handle them with and without an in-force supervisor.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {client, register, password, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_issues_test'
let api, staff, farmer, unsupervised, supervisor, supervised

const bcryptHash = async (value) => createRequire(import.meta.url)('../dist/auth/password').hashPassword(value)
const sql = (text, values) => testSql(DB, text, values)
const ok = async (browser, method, path, body) => {
  const result = await browser.call(method, path, body)
  assert.ok(result.status < 300, `${method} ${path} ${result.status} ${JSON.stringify(result.body)}`)
  return result.body.data
}
const status = async (browser, method, path, body) => (await browser.call(method, path, body)).status
const issueOf = async (browser, id) => (await ok(browser, 'GET', '/issues')).find((i) => i.id === id)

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
const reportIssue = (browser, title) => ok(browser, 'POST', '/issues', {category: 'water', priority: 'high', title, description: 'The pump does not start at all'})

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  const [row] = await sql(`INSERT INTO users (name, email, password_hash, role, status) VALUES ('Root Admin','root@example.test',$1,'Superuser','active') RETURNING id`, [await bcryptHash(password)])
  assert.ok(row.id)
  const root = client(api)
  assert.equal((await root.call('POST', '/auth/login', {identifier: 'root@example.test', password})).status, 200)
  staff = root
  farmer = await newFarmer(81)
  unsupervised = await newFarmer(82)
  supervisor = await newSupervisor(83)
  supervised = await newFarmer(84)
  await hire(supervised, supervisor)
})
after(async () => { await stop(api); await dropDatabase(DB) })

test('a farm with no in-force supervisor has a handling path to a closed issue', async () => {
  const issue = await reportIssue(unsupervised.browser, 'Pump broken, no supervisor')
  assert.equal((await issueOf(unsupervised.browser, issue.id)).unsupervised, true)
  assert.equal(await status(supervisor.browser, 'POST', `/issues/${issue.id}/actions/start`, {}), 404, 'supervisor is not on this farm')

  // Operations staff see it on the escalations queue and handle it.
  const queued = (await ok(staff, 'GET', '/issues')).filter((i) => i.unsupervised && i.status !== 'closed')
  assert.ok(queued.some((i) => i.id === issue.id))
  assert.equal(await status(staff, 'POST', `/issues/${issue.id}/actions/start`, {}), 200)
  assert.equal(await status(staff, 'POST', `/issues/${issue.id}/actions/resolve`, {}), 400, 'note required')
  await ok(staff, 'POST', `/issues/${issue.id}/actions/resolve`, {note: 'Replaced the pump'})

  // The reporter confirms it; the closed state is terminal.
  await ok(unsupervised.browser, 'POST', `/issues/${issue.id}/actions/close`, {})
  assert.equal((await issueOf(unsupervised.browser, issue.id)).status, 'closed')
  assert.equal(await status(unsupervised.browser, 'POST', `/issues/${issue.id}/actions/reopen`, {note: 'again'}), 400)
  const notices = await ok(unsupervised.browser, 'GET', '/notifications')
  assert.ok(notices.some((n) => n.title.startsWith('Issue work started')))
  assert.ok(notices.some((n) => n.title.startsWith('Issue resolved')))
})

test('an unsupervised issue that comes back can be escalated and handled by staff', async () => {
  const issue = await reportIssue(unsupervised.browser, 'Pump still broken, no supervisor')
  await ok(staff, 'POST', `/issues/${issue.id}/actions/start`, {})
  for (let i = 0; i < 2; i++) {
    await ok(staff, 'POST', `/issues/${issue.id}/actions/resolve`, {note: 'Fixed'})
    await ok(unsupervised.browser, 'POST', `/issues/${issue.id}/actions/reopen`, {note: 'Still broken'})
  }
  await ok(unsupervised.browser, 'POST', `/issues/${issue.id}/actions/escalate`, {note: 'Needs help'})
  await ok(staff, 'POST', `/issues/${issue.id}/actions/acknowledge`, {})
  await ok(staff, 'POST', `/issues/${issue.id}/actions/resolve`, {note: 'Sent a technician'})
  await ok(unsupervised.browser, 'POST', `/issues/${issue.id}/actions/close`, {})
  const done = await issueOf(unsupervised.browser, issue.id)
  assert.deepEqual([done.status, done.escalation], ['closed', 'resolved'])
  assert.equal(done.events.at(-1).action, 'confirmed fixed')
})

test('with an in-force supervisor the supervisor handles the issue and staff do not', async () => {
  const issue = await reportIssue(supervised.browser, 'Sprayer clogged')
  assert.equal((await issueOf(supervised.browser, issue.id)).unsupervised, false)
  assert.equal(await status(staff, 'POST', `/issues/${issue.id}/actions/start`, {}), 400, 'staff only act on escalations or orphans')
  await ok(supervisor.browser, 'POST', `/issues/${issue.id}/actions/start`, {})
  await ok(supervisor.browser, 'POST', `/issues/${issue.id}/actions/resolve`, {note: 'Cleared the nozzle'})
  await ok(supervised.browser, 'POST', `/issues/${issue.id}/actions/close`, {})
  assert.equal((await issueOf(supervised.browser, issue.id)).status, 'closed')
})
