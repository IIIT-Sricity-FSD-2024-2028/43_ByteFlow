// Audit trail, CSRF and production configuration.
import {after, before, describe, test} from 'node:test'
import assert from 'node:assert/strict'
import {origin, password, client, register, testSql, testEnv, start, stop, backendDir, resetDatabase, dropDatabase} from './helpers.mjs'
import {spawn, spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'

const require = createRequire(import.meta.url)
const DB = 'farmops_security_test'
let api

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
})
after(async () => {
  await stop(api)
  await dropDatabase(DB)
})

const actions = async (where = '', values) => (await testSql(DB, `SELECT * FROM audit_logs ${where} ORDER BY id`, values))

describe('audit trail', () => {
  const next = 'Monsoon-2027'
  const codes = []
  const secrets = [password, next, 'Typed-Secret-9']

  test('security events record actor, target and time, without secrets', async () => {
    const {MailService} = require('../dist/auth/mail.service')
    api.app.get(MailService, {strict: false}).sendResetCode = async (_, code) => codes.push(code)

    const {browser, user} = await register(api, 'Worker', 70)
    secrets.push(browser.cookie.split('=')[1])
    await client(api).call('POST', '/auth/login', {identifier: user.email, password: 'Typed-Secret-9'})
    // A password typed into the identifier box must not be stored either.
    await client(api).call('POST', '/auth/login', {identifier: 'Typed-Secret-9', password})
    await browser.call('POST', '/auth/login', {identifier: user.email, password})
    secrets.push(browser.cookie.split('=')[1])
    await browser.call('POST', '/auth/change-password', {currentPassword: password, newPassword: next})
    await browser.call('POST', '/auth/logout')
    await client(api).call('POST', '/auth/forgot-password', {identifier: user.email})
    secrets.push(codes[0])
    await client(api).call('POST', '/auth/reset-password', {identifier: user.email, code: codes[0], newPassword: password})

    const rows = await actions()
    assert.deepEqual(rows.map((row) => row.action), [
      'user.registered', 'auth.login_failed', 'auth.login_failed', 'auth.login_succeeded', 'password.changed',
      'auth.logout', 'password.reset_requested', 'password.reset_completed'
    ])
    for (const row of rows) assert.ok(row.created_at && row.ip, row.action)
    assert.equal(rows[0].actor_id, user.id)
    assert.equal(rows[1].target_id, String(user.id))
    assert.equal(rows[2].target_id, null)
    const text = JSON.stringify(rows.map(({created_at, ...row}) => row))
    for (const secret of secrets) assert.ok(!text.includes(secret), 'a secret reached the audit log')
  })

  test('privileged actions and refusals are recorded with their changes', async () => {
    const {UsersService} = require('../dist/users/users.service')
    const root = await api.app.get(UsersService, {strict: false}).create({name: 'Root', email: 'root@example.test', password, role: 'Superuser'})
    const admin = client(api)
    await admin.call('POST', '/auth/login', {identifier: root.email, password})
    const staff = (await admin.call('POST', '/admin/staff', {name: 'Ops', email: 'ops@example.test', password, role: 'OperationsAdmin'})).body.data
    await admin.call('PUT', '/admin/roles/OperationsAdmin/permissions', {permissions: ['permissions:view']})
    await admin.call('PUT', `/admin/users/${staff.id}/permissions`, {permission: 'staff:create', granted: false})
    await admin.call('DELETE', `/admin/users/${staff.id}/permissions/staff:create`)
    const {browser: worker} = await register(api, 'Worker', 71)
    assert.equal((await worker.call('GET', '/admin/roles')).status, 403)

    const [created] = await actions(`WHERE action = 'staff.created'`)
    assert.deepEqual([created.actor_id, created.target_id, created.details.role], [root.id, String(staff.id), 'OperationsAdmin'])
    const [changed] = await actions(`WHERE action = 'role_permissions.changed'`)
    assert.deepEqual(changed.details, {before: ['operations:view', 'subscriptions:view', 'users:view'], after: ['permissions:view']})
    assert.equal((await actions(`WHERE action LIKE 'user_permission.%'`)).length, 2)
    assert.equal((await actions(`WHERE action = 'access.denied'`)).length, 1)
  })

  test('records cannot be edited or deleted', async () => {
    for (const statement of [`UPDATE audit_logs SET action = 'x'`, 'DELETE FROM audit_logs', 'TRUNCATE audit_logs']) {
      await assert.rejects(testSql(DB, statement), /append-only/)
    }
  })
})

describe('cross-site requests', () => {
  test('writes from other origins are refused before anything happens', async () => {
    const account = {name: 'Evil', email: 'evil@example.test', phone: '9000000072', password, role: 'Worker'}
    for (const evil of ['http://evil.example', 'http://localhost:9999', 'null']) {
      assert.equal((await client(api).call('POST', '/auth/register', account, {Origin: evil})).status, 403, evil)
    }
    assert.equal((await testSql(DB, `SELECT 1 FROM users WHERE email = $1`, [account.email])).length, 0)
    const preflight = await fetch(api.base + '/auth/login', {method: 'OPTIONS', headers: {Origin: 'http://evil.example', 'Access-Control-Request-Method': 'POST'}})
    assert.equal(preflight.headers.get('access-control-allow-origin'), null)
    const allowed = await client(api).call('POST', '/auth/register', account, {Origin: origin})
    assert.equal(allowed.status, 201)
  })
})

describe('production configuration', () => {
  test('cookies are Secure, no reset code leaks, docs are off', async () => {
    const port = '3199'
    const child = spawn('node', ['dist/main'], {cwd: backendDir, env: {...testEnv(DB), NODE_ENV: 'production', PORT: port}})
    let output = ''
    child.stdout.on('data', (data) => { output += data })
    child.stderr.on('data', (data) => { output += data })
    try {
      const base = `http://127.0.0.1:${port}/api`
      for (let i = 0; i < 50 && !(await fetch(base + '/health').then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100))
      const browser = client({base})
      const result = await browser.call('POST', '/auth/register', {name: 'Prod', email: 'prod@example.test', phone: '9000000073', password, role: 'Worker'})
      for (const flag of [/HttpOnly/, /Secure/, /SameSite=Lax/, /Path=\/api/]) assert.match(result.setCookie, flag)
      const forgot = await client({base}).call('POST', '/auth/forgot-password', {identifier: 'prod@example.test'})
      assert.equal(forgot.body.data.delivery, 'unconfigured')
      assert.ok(!/"code"|\b\d{6}\b/.test(JSON.stringify(forgot.body.data)))
      assert.equal((await fetch(base + '/docs')).status, 404)
      await new Promise((r) => setTimeout(r, 300))
      assert.match(output, /email delivery is not configured/)
      assert.ok(!/reset code for/i.test(output), 'a reset code was logged')
    } finally {
      child.kill()
    }
  })

  test('the server will not start without an explicit environment', () => {
    const env = testEnv(DB)
    env.NODE_ENV = ''
    const result = spawnSync('node', ['dist/main'], {cwd: backendDir, env, encoding: 'utf8', timeout: 15_000})
    assert.notEqual(result.status, 0)
    assert.match(result.stdout + result.stderr, /NODE_ENV/)
  })
})
