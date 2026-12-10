// The staff portal: provisioning, account control, permission boundaries and records.
import {after, before, describe, test} from 'node:test'
import assert from 'node:assert/strict'
import {client, register, password, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'
import {createRequire} from 'node:module'

const bcryptHash = async (value) => createRequire(import.meta.url)('../dist/auth/password').hashPassword(value)

const DB = 'farmops_staff_test'
let api, root, rootId
const sql = (text, values) => testSql(DB, text, values)
const signIn = async (email) => {
  const browser = client(api)
  const result = await browser.call('POST', '/auth/login', {identifier: email, password})
  return {browser, status: result.status, body: result.body}
}
const staff = async (role, name) => {
  const email = `${name}@example.test`
  const created = await root.call('POST', '/admin/staff', {name: `${name} Staff`, email, password, role})
  assert.equal(created.status, 201, JSON.stringify(created.body))
  return {id: created.body.data.id, email, ...(await signIn(email))}
}

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  // The one account that has to exist before the website can be used.
  const [row] = await sql(`INSERT INTO users (name, email, password_hash, role, status) VALUES ('Root Admin','root@example.test',$1,'Superuser','active') RETURNING id`,
    [await bcryptHash(password)])
  rootId = row.id
  root = (await signIn('root@example.test')).browser
})
after(async () => { await stop(api); await dropDatabase(DB) })

const READS = ['/admin/overview', '/admin/users', '/admin/audit', '/admin/agreements', '/admin/transactions', '/admin/operations', '/admin/system']

describe('staff portal', () => {
  let verifier, operations, technical, support, farmer, supervisor

  test('the Super Admin creates every staff role through the API', async () => {
    verifier = await staff('SupervisorVerificationAdmin', 'verify')
    operations = await staff('OperationsAdmin', 'ops')
    technical = await staff('TechnicalAdmin', 'tech')
    support = await staff('CustomerCareAgent', 'support')
    for (const account of [verifier, operations, technical, support]) assert.equal(account.status, 200)
    // A new reviewer can see and decide applications without any further grant.
    assert.deepEqual(verifier.body.data.permissions, ['verification:review', 'verification:view'])
    assert.equal((await verifier.browser.call('GET', '/verification/applications')).status, 200)
    assert.equal((await root.call('POST', '/admin/staff', {name: 'Nope', email: 'x@example.test', password, role: 'Farmer'})).status, 400)
    farmer = await register(api, 'Farmer', 11)
    supervisor = await register(api, 'Supervisor', 12)
  })

  test('each role reads only what it is permitted', async () => {
    const allowed = {
      root: READS, verifier: [],
      operations: ['/admin/overview', '/admin/users', '/admin/agreements', '/admin/operations'],
      technical: ['/admin/system'],
      support: ['/admin/overview', '/admin/users'],
    }
    const who = {root, verifier: verifier.browser, operations: operations.browser, technical: technical.browser, support: support.browser}
    for (const [name, browser] of Object.entries(who)) {
      for (const path of READS) {
        assert.equal((await browser.call('GET', path)).status, allowed[name].includes(path) ? 200 : 403, `${name} ${path}`)
      }
    }
    for (const path of READS) {
      assert.equal((await farmer.browser.call('GET', path)).status, 403, path)
      assert.equal((await client(api).call('GET', path)).status, 401, path)
    }
  })

  test('other staff cannot see staff accounts, and contact details are masked without the right', async () => {
    const list = async (browser, query = '') => (await browser.call('GET', '/admin/users' + query)).body.data
    assert.equal((await list(root)).total, 7)
    assert.equal((await list(root, '?role=staff')).total, 5)
    assert.equal((await list(root, '?role=Farmer&search=farmer11@')).total, 1)
    const forOps = await list(operations.browser)
    assert.equal(forOps.total, 2)
    assert.ok(forOps.items.every((u) => u.email.includes('•••') && u.phone.startsWith('••')))
    assert.equal((await list(operations.browser, '?search=farmer11@')).total, 0, 'no probing by contact detail')
    assert.equal((await list(support.browser)).items[0].email.includes('@example.test'), true)
    assert.equal((await support.browser.call('GET', `/admin/users/${rootId}`)).status, 404)
    const detail = (await support.browser.call('GET', `/admin/users/${farmer.user.id}`)).body.data
    assert.equal(detail.stage, 'Farm profile not complete')
    assert.equal(detail.history, null)
    assert.equal(detail.agreements, null)
    assert.equal(detail.permissions, null)
    assert.ok(!JSON.stringify(detail).match(/password/i))
    const [{ count }] = await sql(`SELECT count(*)::int AS count FROM audit_logs WHERE action='user.record_viewed'`)
    assert.equal(count, 1)
  })

  test('nobody can escalate their own or another account', async () => {
    for (const browser of [verifier.browser, operations.browser, support.browser, farmer.browser]) {
      assert.equal((await browser.call('POST', '/admin/staff', {name: 'Sneaky', email: 'sneak@example.test', password, role: 'Superuser'})).status, 403)
      assert.equal((await browser.call('PUT', `/admin/users/${support.id}/role`, {role: 'Superuser'})).status, 403)
      assert.equal((await browser.call('PUT', `/admin/users/${support.id}/status`, {status: 'blocked', reason: 'no'})).status, 403)
      assert.equal((await browser.call('PUT', `/admin/users/${support.id}/permissions`, {permission: 'audit:view', granted: true})).status, 403)
    }
    assert.equal((await root.call('PUT', '/admin/roles/OperationsAdmin/permissions', {permissions: ['users:manage']})).status, 403)
    assert.equal((await root.call('PUT', '/admin/roles/Farmer/permissions', {permissions: ['users:view']})).status, 403)
    assert.equal((await root.call('PUT', `/admin/users/${support.id}/permissions`, {permission: 'staff:create', granted: true})).status, 403)
    assert.equal((await root.call('PUT', `/admin/users/${farmer.user.id}/permissions`, {permission: 'users:view', granted: true})).status, 403)
    assert.equal((await root.call('PUT', `/admin/users/${farmer.user.id}/role`, {role: 'Superuser'})).status, 403)
  })

  test('permission changes apply to the next request', async () => {
    assert.equal((await support.browser.call('GET', '/admin/audit')).status, 403)
    await root.call('PUT', `/admin/users/${support.id}/permissions`, {permission: 'audit:view', granted: true})
    assert.equal((await support.browser.call('GET', '/admin/audit')).status, 200)
    await root.call('DELETE', `/admin/users/${support.id}/permissions/audit:view`)
    assert.equal((await support.browser.call('GET', '/admin/audit')).status, 403)
    await root.call('PUT', '/admin/roles/CustomerCareAgent/permissions', {permissions: ['users:view', 'support:view']})
    assert.ok((await support.browser.call('GET', '/admin/users')).body.data.items[0].email.includes('•••'))
  })

  test('the last Super Admin and your own account are protected', async () => {
    assert.equal((await root.call('PUT', `/admin/users/${rootId}/status`, {status: 'blocked', reason: 'oops'})).status, 403)
    assert.equal((await root.call('PUT', `/admin/users/${rootId}/role`, {role: 'TechnicalAdmin'})).status, 403)
    const second = await staff('Superuser', 'second')
    // Both try to remove each other at once: one must survive.
    const results = await Promise.all([
      root.call('PUT', `/admin/users/${second.id}/status`, {status: 'blocked', reason: 'race'}),
      second.browser.call('PUT', `/admin/users/${rootId}/status`, {status: 'blocked', reason: 'race'}),
    ])
    assert.equal(results.filter((r) => r.status === 200).length, 1, JSON.stringify(results.map((r) => r.body)))
    const [{ count }] = await sql(`SELECT count(*)::int AS count FROM users WHERE role='Superuser' AND status='active'`)
    assert.equal(count, 1)
    await sql(`UPDATE users SET status='active' WHERE role='Superuser'`)
    root = (await signIn('root@example.test')).browser
  })

  test('suspension ends sessions, and reactivation never grants unearned verification', async () => {
    assert.equal((await root.call('PUT', `/admin/users/${farmer.user.id}/status`, {status: 'blocked'})).status, 400)
    assert.equal((await root.call('PUT', `/admin/users/${farmer.user.id}/status`, {status: 'blocked', reason: 'Test'})).status, 200)
    assert.equal((await farmer.browser.call('GET', '/auth/me')).status, 401)
    assert.equal((await signIn('farmer11@example.test')).status, 401)
    await root.call('PUT', `/admin/users/${farmer.user.id}/status`, {status: 'active'})
    assert.equal((await farmer.browser.call('GET', '/auth/me')).status, 401, 'old session stays dead')
    assert.equal((await signIn('farmer11@example.test')).status, 200)
    await root.call('PUT', `/admin/users/${supervisor.user.id}/status`, {status: 'blocked', reason: 'Test'})
    const back = await root.call('PUT', `/admin/users/${supervisor.user.id}/status`, {status: 'active'})
    assert.equal(back.body.data.status, 'PENDING_VERIFICATION')
  })

  test('a role change drops old powers and exceptions', async () => {
    await root.call('PUT', `/admin/users/${technical.id}/permissions`, {permission: 'audit:view', granted: true})
    const changed = await root.call('PUT', `/admin/users/${technical.id}/role`, {role: 'OperationsAdmin'})
    assert.equal(changed.status, 200)
    assert.deepEqual(changed.body.data.permissions.overrides, [])
    assert.equal((await technical.browser.call('GET', '/auth/me')).status, 401)
    const again = await signIn(technical.email)
    assert.equal((await again.browser.call('GET', '/admin/system')).status, 403)
    assert.equal((await again.browser.call('GET', '/admin/operations')).status, 200)
  })

  test('records are filterable and hold no secrets', async () => {
    const audit = async (query) => (await root.call('GET', '/admin/audit' + query)).body.data
    assert.ok((await audit('?action=account.suspended')).total >= 2)
    assert.ok((await audit('?action=staff.created')).items.every((i) => i.actorName === 'Root Admin'))
    assert.ok((await audit(`?userId=${farmer.user.id}`)).total >= 3)
    assert.equal((await audit('?from=2100-01-01')).total, 0)
    assert.ok(!JSON.stringify(await audit('')).includes(password))
    for (const path of ['/admin/agreements', '/admin/transactions?status=succeeded']) {
      assert.deepEqual((await root.call('GET', path)).body.data.items, [])
    }
    const system = (await root.call('GET', '/admin/system')).body.data
    assert.equal(system.database.status, 'up')
    assert.ok(system.database.migrations > 0)
    assert.ok(!JSON.stringify(system).match(/postgres(ql)?:|@example|secret/i))
  })
})
