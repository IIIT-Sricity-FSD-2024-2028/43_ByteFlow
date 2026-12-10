// End-to-end auth tests against a throwaway database in the local cluster.
import {after, before, describe, test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {account, client as browser, register as registerOn, testSql as sql, origin, password, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const require = createRequire(import.meta.url)
const DB = 'farmops_test'
let api, app

const client = () => browser(api)
const register = (role, n) => registerOn(api, role, n)
const testSql = (text, values) => sql(DB, text, values)

before(async () => {
  await resetDatabase(DB)
  api = await start(DB)
  app = api.app
})
after(async () => {
  await stop(api)
  await dropDatabase(DB)
})

describe('registration and sign-in', () => {
  test('public roles register; supervisor stays pending verification', async () => {
    const farmer = await register('Farmer', 11)
    assert.equal(farmer.user.status, 'active')
    assert.match(farmer.result.setCookie, /HttpOnly/)
    assert.match(farmer.result.setCookie, /SameSite=Lax/)
    assert.ok(!JSON.stringify(farmer.result.body).match(/password|hash|eyJ/i))
    assert.equal((await register('Worker', 12)).user.status, 'active')
    assert.equal((await register('Supervisor', 13)).user.status, 'PENDING_VERIFICATION')
    const [row] = await testSql(`SELECT password_hash FROM users WHERE email='farmer11@example.test'`)
    assert.match(row.password_hash, /^\$2[aby]\$12\$/)
  })

  test('staff roles cannot be self-registered', async () => {
    for (const role of ['SupervisorVerificationAdmin', 'OperationsAdmin', 'TechnicalAdmin', 'CustomerCareAgent', 'Superuser', 'Admin']) {
      const result = await client().call('POST', '/auth/register', account(role, 20))
      assert.equal(result.status, 400, role)
    }
    const extra = await client().call('POST', '/auth/register', {...account('Worker', 21), status: 'active'})
    assert.equal(extra.status, 400)
  })

  test('duplicate email or phone is rejected', async () => {
    const email = await client().call('POST', '/auth/register', {...account('Worker', 30), email: 'FARMER11@example.test'})
    assert.equal(email.status, 409)
    const phone = await client().call('POST', '/auth/register', {...account('Worker', 31), phone: '9000-000 011'.replace('-', '')})
    assert.equal(phone.status, 409)
  })

  test('weak passwords are rejected', async () => {
    for (const weak of ['short1', 'onlyletters', '12345678', 'x1'.repeat(37), ' padded123 ']) {
      const result = await client().call('POST', '/auth/register', {...account('Worker', 32), password: weak})
      assert.equal(result.status, 400, weak)
      assert.equal(result.body.errors[0].field, 'password')
    }
  })

  test('sign-in works by email or phone; failures look identical', async () => {
    for (const identifier of ['Farmer11@Example.test', '9000000011']) {
      assert.equal((await client().call('POST', '/auth/login', {identifier, password})).status, 200)
    }
    const wrong = await client().call('POST', '/auth/login', {identifier: 'farmer11@example.test', password: 'Wrong-pass1'})
    const unknown = await client().call('POST', '/auth/login', {identifier: 'nobody@example.test', password})
    assert.deepEqual([wrong.status, unknown.status], [401, 401])
    assert.equal(wrong.body.message, unknown.body.message)
    assert.equal(wrong.body.success, false)
  })
})

describe('sessions', () => {
  test('logout revokes the token, not just the cookie', async () => {
    const {browser} = await register('Worker', 40)
    const stolen = browser.cookie
    assert.equal((await browser.call('GET', '/auth/me')).status, 200)
    assert.equal((await browser.call('POST', '/auth/logout')).status, 200)
    browser.cookie = stolen
    assert.equal((await browser.call('GET', '/auth/me')).status, 401)
  })

  test('expired and forged sessions are refused', async () => {
    const {browser, user} = await register('Worker', 41)
    await testSql(`UPDATE sessions SET expires_at = now() - interval '1 second' WHERE user_id = $1`, [user.id])
    assert.equal((await browser.call('GET', '/auth/me')).status, 401)

    const {JwtService} = require('@nestjs/jwt')
    const jwt = new JwtService()
    const [{id: sid}] = await testSql(`UPDATE sessions SET expires_at = now() + interval '1 day' WHERE user_id = $1 RETURNING id`, [user.id])
    browser.cookie = 'farmops_session=' + jwt.sign({sub: user.id, sid}, {secret: process.env.JWT_SECRET, expiresIn: -10})
    assert.equal((await browser.call('GET', '/auth/me')).status, 401)
    browser.cookie = 'farmops_session=' + jwt.sign({sub: user.id, sid}, {secret: 'x'.repeat(48)})
    assert.equal((await browser.call('GET', '/auth/me')).status, 401)
  })

  test('users manage only their own sessions', async () => {
    const first = await register('Worker', 42)
    const second = client()
    await second.call('POST', '/auth/login', {identifier: 'worker42@example.test', password})
    const list = (await second.call('GET', '/auth/sessions')).body.data
    assert.equal(list.length, 2)
    const other = list.find((s) => !s.current).id

    const stranger = await register('Worker', 43)
    assert.equal((await stranger.browser.call('DELETE', `/auth/sessions/${other}`)).status, 404)
    assert.equal((await first.browser.call('GET', '/auth/me')).status, 200)

    assert.equal((await second.call('DELETE', `/auth/sessions/${other}`)).status, 200)
    assert.equal((await first.browser.call('GET', '/auth/me')).status, 401)
    assert.equal((await second.call('DELETE', '/auth/sessions')).status, 200)
    assert.equal((await second.call('GET', '/auth/me')).status, 200)
  })

  test('blocking an account ends access immediately', async () => {
    const {browser, user} = await register('Worker', 44)
    await testSql(`UPDATE users SET status='blocked' WHERE id=$1`, [user.id])
    assert.equal((await browser.call('GET', '/auth/me')).status, 401)
    const login = await client().call('POST', '/auth/login', {identifier: user.email, password})
    assert.equal(login.status, 401)
    assert.match(login.body.message, /blocked/)
  })

  test('writes from an unknown web origin are refused', async () => {
    const {browser} = await register('Worker', 45)
    assert.equal((await browser.call('POST', '/auth/logout', undefined, {Origin: 'http://evil.example'})).status, 403)
    assert.equal((await browser.call('POST', '/auth/logout', undefined, {Origin: origin})).status, 200)
  })
})

describe('passwords', () => {
  let codes
  before(() => {
    const {MailService} = require('../dist/auth/mail.service')
    app.get(MailService, {strict: false}).sendResetCode = async (email, code) => codes.push({email, code})
  })
  const forgot = (identifier) => client().call('POST', '/auth/forgot-password', {identifier})
  const reset = (identifier, code, newPassword) => client().call('POST', '/auth/reset-password', {identifier, code, newPassword})
  const signIn = (identifier, pass) => client().call('POST', '/auth/login', {identifier, password: pass})
  const next = 'Monsoon-2027'
  const wrong = (code) => (code === '000000' ? '111111' : '000000')

  test('reset code is single-use, ends sessions and sets the new password', async () => {
    codes = []
    const {browser, user} = await register('Worker', 60)
    const known = await forgot(user.email)
    const unknown = await forgot('nobody@example.test')
    assert.deepEqual(known.body.data, unknown.body.data)
    assert.equal(codes.length, 1)
    await forgot(user.email) // within the resend cooldown
    assert.equal(codes.length, 1)
    const {code} = codes[0]
    const [row] = await testSql('SELECT code_hash FROM password_resets WHERE user_id=$1', [user.id])
    assert.notEqual(row.code_hash, code)

    assert.equal((await reset(user.email, wrong(code), next)).status, 400)
    assert.match((await reset(user.email, code, password)).body.message, /must be different/)
    assert.equal((await reset(user.email, code, 'weak')).status, 400)
    assert.equal((await reset(user.email, code, next)).status, 200)
    assert.equal((await reset(user.email, code, 'Another-2027')).status, 400)
    assert.equal((await browser.call('GET', '/auth/me')).status, 401)
    assert.equal((await signIn(user.email, password)).status, 401)
    assert.equal((await signIn(user.email, next)).status, 200)
  })

  test('codes lock after five wrong guesses and expire', async () => {
    codes = []
    const {user} = await register('Worker', 61)
    await forgot(user.phone)
    for (let i = 0; i < 5; i++) assert.equal((await reset(user.phone, wrong(codes[0].code), next)).status, 400)
    assert.equal((await reset(user.phone, codes[0].code, next)).status, 400)

    await testSql(`UPDATE password_resets SET sent_at = now() - interval '2 minutes' WHERE user_id=$1`, [user.id])
    await forgot(user.phone)
    await testSql(`UPDATE password_resets SET expires_at = now() - interval '1 second' WHERE user_id=$1`, [user.id])
    assert.equal((await reset(user.phone, codes[1].code, next)).status, 400)
  })

  test('changing the password needs the current one and ends other sessions', async () => {
    const {browser, user} = await register('Supervisor', 62)
    const other = client()
    await other.call('POST', '/auth/login', {identifier: user.email, password})
    const change = (currentPassword, newPassword) => browser.call('POST', '/auth/change-password', {currentPassword, newPassword})
    assert.equal((await change('Wrong-pass-1', next)).status, 400)
    assert.equal((await change(password, password)).status, 400)
    assert.equal((await browser.call('GET', '/auth/me')).status, 200)
    const before = browser.cookie
    assert.equal((await change(password, next)).status, 200)
    assert.notEqual(browser.cookie, before)
    assert.equal((await browser.call('GET', '/auth/me')).status, 200)
    assert.equal((await other.call('GET', '/auth/me')).status, 401)
    assert.equal((await signIn(user.email, next)).status, 200)
    assert.equal((await client().call('POST', '/auth/change-password', {currentPassword: next, newPassword: password})).status, 401)
  })
})

describe('authorization', () => {
  let admin
  before(async () => {
    const {UsersService} = require('../dist/users/users.service')
    await app.get(UsersService, {strict: false}).create({name: 'Root', email: 'root@example.test', password, role: 'Superuser'})
    admin = client()
    assert.equal((await admin.call('POST', '/auth/login', {identifier: 'root@example.test', password})).status, 200)
  })

  const staff = (role, n) => ({name: `Staff ${n}`, email: `staff${n}@example.test`, password, role})

  test('anonymous and ordinary users cannot reach administration', async () => {
    assert.equal((await client().call('GET', '/admin/roles')).status, 401)
    assert.equal((await client().call('POST', '/admin/staff', staff('OperationsAdmin', 1))).status, 401)
    for (const [role, n] of [['Farmer', 50], ['Worker', 51], ['Supervisor', 52]]) {
      const {browser} = await register(role, n)
      assert.equal((await browser.call('GET', '/admin/roles')).status, 403, role)
      assert.equal((await browser.call('POST', '/admin/staff', staff('Superuser', 2))).status, 403, role)
    }
  })

  test('Super Admin provisions staff, who get only their role’s permissions', async () => {
    const created = await admin.call('POST', '/admin/staff', staff('OperationsAdmin', 3))
    assert.equal(created.status, 201, JSON.stringify(created.body))
    assert.equal((await admin.call('POST', '/admin/staff', staff('Farmer', 4))).status, 400)

    const ops = client()
    const me = await ops.call('POST', '/auth/login', {identifier: 'staff3@example.test', password})
    assert.deepEqual(me.body.data.permissions, ['operations:view', 'subscriptions:view', 'users:view'])
    assert.equal((await ops.call('GET', '/admin/roles')).status, 403)

    // Role grant, then revocation, apply to the existing session.
    const grant = (permissions) => admin.call('PUT', '/admin/roles/OperationsAdmin/permissions', {permissions})
    assert.equal((await grant(['permissions:view'])).status, 200)
    assert.equal((await ops.call('GET', '/admin/roles')).status, 200)
    // Holding the permission is not enough to provision staff.
    assert.equal((await ops.call('POST', '/admin/staff', staff('Superuser', 5))).status, 403)
    assert.equal((await grant([])).status, 200)
    assert.equal((await ops.call('GET', '/admin/roles')).status, 403)

    const id = created.body.data.id
    const override = (body) => admin.call('PUT', `/admin/users/${id}/permissions`, {permission: 'permissions:view', ...body})
    await override({granted: true})
    assert.equal((await ops.call('GET', '/admin/roles')).status, 200)
    await override({granted: true, expiresAt: '2020-01-01T00:00:00Z'})
    assert.equal((await ops.call('GET', '/admin/roles')).status, 403)
  })

  test('Super Admin grants are fixed and unknown permissions refused', async () => {
    assert.equal((await admin.call('PUT', '/admin/roles/Superuser/permissions', {permissions: []})).status, 403)
    assert.equal((await admin.call('PUT', '/admin/roles/Worker/permissions', {permissions: ['nope:all']})).status, 400)
  })

  test('a route without a declared rule is refused', async () => {
    const {AccessGuard} = require('../dist/rbac/access.guard')
    const guard = new AccessGuard(
      {getAllAndOverride: () => undefined},
      {resolve: async () => ({id: 's', user: {role: 'Superuser', status: 'active'}})},
      {}, {getOrThrow: () => origin}, {record: async () => {}})
    const context = {getHandler() {}, getClass() {}, switchToHttp: () => ({getRequest: () => ({method: 'GET', headers: {}})})}
    await assert.rejects(guard.canActivate(context), {status: 403})
  })
})

describe('rate limiting', () => {
  test('repeated sign-in attempts are throttled', async () => {
    process.env.AUTH_RATE_LIMIT = '3'
    const statuses = []
    const browser = client()
    for (let i = 0; i < 5; i++) {
      statuses.push((await browser.call('POST', '/auth/login', {identifier: 'throttle@example.test', password})).status)
    }
    assert.ok(statuses.includes(429), String(statuses))
  })
})
