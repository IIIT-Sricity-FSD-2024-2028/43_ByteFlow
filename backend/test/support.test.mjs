// Ticket lifecycle and privacy, knowledge publication, incidents, errors and exports.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {client, register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_support_test'
let api, farmer, other, agent, rival, admin, tech

const call = async (who, method, path, body) => {
  const res = await who.browser.call(method, path, body)
  assert.ok(res.status < 300, `${method} ${path} -> ${res.status} ${JSON.stringify(res.body)}`)
  return res.body.data
}
const status = async (who, method, path, body) => (await who.browser.call(method, path, body)).status

// Staff accounts are created by the Super Admin; the role is set directly here.
async function staff(n, role) {
  const made = await register(api, 'Farmer', n)
  await testSql(DB, 'UPDATE users SET role = $2 WHERE id = $1', [made.user.id, role])
  return {browser: made.browser, id: made.user.id}
}

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  const customer = async (n) => { const made = await register(api, 'Farmer', n); return {browser: made.browser, id: made.user.id} }
  farmer = await customer(61)
  other = await customer(62)
  agent = await staff(63, 'CustomerCareAgent')
  rival = await staff(64, 'CustomerCareAgent')
  admin = await staff(65, 'Superuser')
  tech = await staff(66, 'TechnicalAdmin')
})
after(async () => { await stop(api); await dropDatabase(DB) })

test('a ticket keeps staff notes private and moves through its lifecycle', async () => {
  const [category] = await call(farmer, 'GET', '/support/categories')
  const ticket = await call(farmer, 'POST', '/support/tickets', {categoryId: category.id, subject: 'Cannot see my receipt', description: 'The receipt page is empty for me.'})
  assert.equal(ticket.status, 'OPEN')
  const base = `/admin/support/tickets/${ticket.id}`
  assert.equal(await status(other, 'GET', `/support/tickets/${ticket.id}`), 404)
  assert.equal(await status(farmer, 'GET', base), 403)

  await call(agent, 'POST', `${base}/claim`)
  assert.equal(await status(rival, 'POST', `${base}/claim`), 400)
  assert.equal(await status(rival, 'POST', `${base}/resolve`, {body: 'Done'}), 400)
  await call(agent, 'POST', `${base}/messages`, {body: 'Internal: check payment 4', internal: true})
  await call(agent, 'POST', `${base}/messages`, {body: 'Which date was it?', needsCustomer: true})
  let mine = await call(farmer, 'GET', `/support/tickets/${ticket.id}`)
  assert.equal(mine.status, 'WAITING_FOR_CUSTOMER')
  assert.deepEqual(mine.messages.map((m) => m.body), ['Which date was it?'])
  assert.ok(!mine.history.some((h) => h.event === 'NOTE_ADDED'))
  await call(farmer, 'POST', `/support/tickets/${ticket.id}/messages`, {body: 'Yesterday'})
  await call(agent, 'POST', `${base}/resolve`, {body: 'The receipt now shows.'})
  await call(farmer, 'POST', `/support/tickets/${ticket.id}/reopen`, {body: 'Still empty'})
  await call(agent, 'POST', `${base}/resolve`, {body: 'Please reload the page.'})
  await call(farmer, 'POST', `/support/tickets/${ticket.id}/confirm`)
  mine = await call(farmer, 'POST', `/support/tickets/${ticket.id}/rating`, {rating: 4})
  assert.equal(mine.status, 'CLOSED')
  assert.equal(await status(farmer, 'POST', `/support/tickets/${ticket.id}/rating`, {rating: 5}), 400)
  assert.equal((await call(admin, 'GET', '/admin/support/settings')).report.rating, 4)
})

test('only the Super Admin publishes help, and drafts stay hidden', async () => {
  const [category] = await call(farmer, 'GET', '/support/categories')
  const article = {title: 'Paying for a plan', body: 'Open Supervision and choose Continue to payment.', categoryId: category.id, status: 'draft'}
  assert.equal(await status(agent, 'POST', '/admin/support/articles', article), 403)
  const [saved] = await call(admin, 'POST', '/admin/support/articles', article)
  assert.equal((await call(farmer, 'GET', '/support/articles')).length, 0)
  await call(admin, 'PATCH', `/admin/support/articles/${saved.id}`, {...article, status: 'published'})
  assert.equal((await call(farmer, 'GET', '/support/articles')).length, 1)
})

test('incidents, the error log and exports are limited by role', async () => {
  const security = {kind: 'security', title: 'Repeated sign-in failures', description: 'Many failed sign-ins from one address.', severity: 'high'}
  const made = await call(tech, 'POST', '/admin/incidents', security)
  assert.equal(await status(tech, 'POST', '/admin/incidents', {...security, kind: 'operational'}), 400)
  await call(tech, 'PATCH', `/admin/incidents/${made.incidents[0].id}`, {status: 'resolved', note: 'Address blocked upstream'})
  assert.equal(await status(farmer, 'GET', '/admin/incidents'), 403)
  assert.equal(await status(agent, 'GET', '/admin/errors'), 403)
  assert.ok((await call(tech, 'GET', '/admin/errors')).metrics.length)

  assert.equal(await status(tech, 'GET', '/admin/export/users'), 403)
  const res = await admin.browser.call('GET', '/admin/export/users')
  assert.equal(res.status, 200)
})
