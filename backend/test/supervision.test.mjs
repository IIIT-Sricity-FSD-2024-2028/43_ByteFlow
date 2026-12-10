// Discovery, requests, the demonstration gateway and farm access, across both roles.
import {after, before, describe, test} from 'node:test'
import assert from 'node:assert/strict'
import {client, register, password, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_supervision_test'
let api
before(async () => { await resetDatabase(DB); api = await start(DB) })
after(async () => { await stop(api); await dropDatabase(DB) })

const HOME = {latitude: 20, longitude: 73.8}
const place = (extra) => ({...HOME, source: 'MAP', villageTown: 'Ozar', district: 'Nashik', state: 'Maharashtra', pinCode: '422206', ...extra})
const sql = (text, values) => testSql(DB, text, values)

async function farmer(n) {
  const {browser, user} = await register(api, 'Farmer', n)
  await browser.call('PUT', '/farmer/profile/about', {name: 'Farm Owner', phone: user.phone, preferredLanguage: 'English'})
  await browser.call('PUT', '/farmer/profile/farm', {farmArea: 3, farmAreaUnit: 'Acres'})
  assert.equal((await browser.call('PUT', '/farmer/location', place())).status, 200)
  return {browser, id: user.id}
}

// Verification itself is covered by supervisor.test; here the verified state is set directly.
async function supervisor(n, latitude = 20.02, {verified = true} = {}) {
  const {browser, user} = await register(api, 'Supervisor', n)
  await sql(`INSERT INTO supervisor_workplaces (supervisor_id, latitude, longitude, source, village_town, district, state, pin_code, confirmed_at)
    VALUES ($1, $2, 73.8, 'MAP', 'Mohadi', 'Nashik', 'Maharashtra', '422207', now())`, [user.id, latitude])
  if (verified) await sql(`UPDATE users SET status='active', verified_until=now() + interval '1 year' WHERE id=$1`, [user.id])
  return {browser, id: user.id}
}

const base = '/farmer/supervision'
const overview = async (f) => (await f.browser.call('GET', base)).body.data
const ask = (f, s, planCode = 'standard', extra) => f.browser.call('POST', `${base}/requests`, {supervisorId: s.id, planCode, ...extra})
const answer = (s, id, action, body) => s.browser.call('POST', `/supervisor/supervision/${id}/${action}`, body)
const farmAccess = async (f) => (await f.browser.call('GET', '/auth/me')).body.data.farmAccessUnlocked
const openPayment = (f, id) => f.browser.call('POST', `${base}/requests/${id}/payments`)
const finish = (f, id, outcome) => f.browser.call('POST', `${base}/payments/${id}/complete`, {outcome})

describe('supervisor discovery, allocation and payment', () => {
  let first, near, far, unverified, id

  test('shows only verified supervisors near a completed farm', async () => {
    near = await supervisor(10)
    far = await supervisor(11, 20.5)
    unverified = await supervisor(12, 20.01, {verified: false})
    const incomplete = await register(api, 'Farmer', 13)
    assert.equal((await incomplete.browser.call('GET', `${base}/supervisors`)).status, 409)
    assert.equal((await overview(incomplete)).stage, 'profile_incomplete')

    first = await farmer(14)
    assert.equal((await overview(first)).stage, 'no_supervisor')
    const {supervisors, radiusKm} = (await first.browser.call('GET', `${base}/supervisors`)).body.data
    assert.deepEqual([radiusKm, supervisors.map((s) => s.id)], [15, [near.id]])
    assert.deepEqual(supervisors[0].plans.map((p) => [p.code, p.price, p.months, p.visitsPerMonth, p.seatsLeft]),
      [['standard', 2500, 3, 1, 3], ['advanced', 4000, 4, 2, 3], ['premium', 5500, 6, 2, 3]])
    const shown = JSON.stringify(supervisors)
    assert.ok(!/email|phone|latitude|422207/.test(shown), 'no contact or exact position before acceptance')
    for (const other of [far, unverified]) {
      assert.equal((await first.browser.call('GET', `${base}/supervisors/${other.id}`)).status, 404)
      assert.equal((await ask(first, other)).status, 400)
    }
  })

  test('creates one request, priced by the server, for the supervisor to answer', async () => {
    assert.equal((await ask(first, near, 'gold')).status, 400)
    assert.equal((await ask(first, near, 'standard', {price: 1})).status, 400)
    assert.equal((await ask(first, near, 'standard', {startDate: '2020-01-01'})).status, 400)
    const sent = await ask(first, near, 'standard', {notes: 'Onion and grapes'})
    assert.equal(sent.status, 201)
    assert.equal(sent.body.data.stage, 'request_pending')
    id = sent.body.data.agreements[0].id
    assert.equal(sent.body.data.agreements[0].price, 2500)
    assert.equal(sent.body.data.agreements[0].supervisor.phone, undefined)
    assert.equal((await ask(first, near)).status, 409)
    assert.equal((await openPayment(first, id)).status, 409, 'not before acceptance')
    const inbox = (await near.browser.call('GET', '/supervisor/supervision')).body.data
    assert.deepEqual([inbox.requests[0].farmer.name, inbox.requests[0].farmer.farmArea], ['Farm Owner', 3])
  })

  test('keeps other accounts away from the request', async () => {
    const stranger = await farmer(15)
    const rival = await supervisor(16, 20.03)
    for (const call of [openPayment(stranger, id), stranger.browser.call('POST', `${base}/requests/${id}/cancel`, {}), answer(rival, id, 'accept')]) {
      assert.equal((await call).status, 404)
    }
    assert.equal((await answer(first, id, 'accept')).status, 403)
    assert.equal((await answer(unverified, id, 'accept')).status, 403)
    assert.equal((await near.browser.call('GET', base)).status, 403)
    assert.equal((await client(api).call('GET', base)).status, 401)
    assert.equal((await overview(stranger)).agreements.length, 0)
  })

  test('takes a change request and a resubmission, then accepts', async () => {
    assert.equal((await answer(near, id, 'request-changes', {reason: 'short'})).status, 400)
    await answer(near, id, 'request-changes', {reason: 'Please choose a later start date.'})
    assert.equal((await answer(near, id, 'accept')).status, 409)
    const changed = (await first.browser.call('POST', `${base}/requests/${id}/resubmit`, {notes: 'Start next month'})).body.data
    assert.deepEqual([changed.agreements[0].status, changed.agreements[0].revision], ['pending', 2])
    assert.equal((await answer(near, id, 'accept')).status, 200)
    const accepted = await overview(first)
    assert.equal(accepted.stage, 'payment_pending')
    assert.ok(accepted.agreements[0].supervisor.phone)
    assert.deepEqual(accepted.agreements[0].events.map((e) => e.action), ['requested', 'changes_requested', 'resubmitted', 'accepted'])
    assert.equal(await farmAccess(first), false, 'acceptance alone opens nothing')
  })

  test('records failed and cancelled payments, and one success only', async () => {
    const attempt = async () => (await openPayment(first, id)).body.data.paymentId
    const one = await attempt()
    assert.equal(await attempt(), one, 'an open attempt is reused')
    await finish(first, one, 'failed')
    const two = await attempt()
    await finish(first, two, 'cancelled')
    assert.equal(await farmAccess(first), false)
    assert.equal((await finish(first, two, 'success')).status, 409, 'a closed attempt cannot be turned into a success')

    const three = await attempt()
    const stranger = await farmer(17)
    assert.equal((await finish(stranger, three, 'success')).status, 404)
    assert.equal((await finish(near, three, 'success')).status, 403)
    const results = await Promise.all([finish(first, three, 'success'), finish(first, three, 'success')])
    assert.deepEqual(results.map((r) => r.status), [200, 200], 'a repeated confirmation is harmless')
    const paid = await overview(first)
    assert.equal(paid.stage, 'unlocked')
    assert.equal(await farmAccess(first), true)
    assert.deepEqual(paid.agreements[0].payments.map((p) => p.status), ['failed', 'cancelled', 'succeeded'])
    assert.equal(paid.agreements[0].payments[2].receiptNumber, `FO-R-${String(three).padStart(6, '0')}`)
    assert.equal((await openPayment(first, id)).status, 409)
    const [totals] = await sql(`SELECT count(*)::int AS n, sum(amount)::int AS amount, sum(platform_amount)::int AS platform, sum(supervisor_amount)::int AS share FROM payments WHERE status='succeeded'`)
    assert.deepEqual(totals, {n: 1, amount: 2500, platform: 250, share: 2250})
    assert.equal((await near.browser.call('GET', '/supervisor/supervision')).body.data.requests[0].share, 2250)
  })

  test('keeps access after signing in again and refuses a second agreement or a supervisor cancelling a paid one', async () => {
    const returned = client(api)
    const login = await returned.call('POST', '/auth/login', {identifier: 'farmer14@example.test', password})
    assert.equal(login.body.data.farmAccessUnlocked, true)
    const other = await supervisor(18, 20.04)
    assert.equal((await ask(first, other)).status, 409)
    assert.equal((await answer(near, id, 'cancel')).status, 409)
    const actions = (await sql(`SELECT DISTINCT action FROM audit_logs`)).map((r) => r.action)
    for (const action of ['supervision.requested', 'supervision.accepted', 'payment.initiated', 'payment.failed', 'payment.cancelled', 'payment.succeeded']) {
      assert.ok(actions.includes(action), action)
    }
  })

  test('rejection ends a request; expiry allows asking again', async () => {
    const f = await farmer(20)
    const rejected = (await ask(f, near)).body.data.agreements[0].id
    await answer(near, rejected, 'reject', {reason: 'Fully committed this season'})
    let state = await overview(f)
    assert.deepEqual([state.stage, state.agreements[0].status, state.agreements[0].reason], ['no_supervisor', 'rejected', 'Fully committed this season'])
    assert.equal((await f.browser.call('POST', `${base}/requests/${rejected}/request-again`)).status, 409)

    const stale = (await ask(f, near)).body.data.agreements[0].id
    await sql(`UPDATE supervision_agreements SET expires_at = now() - interval '1 minute' WHERE id=$1`, [stale])
    assert.equal((await answer(near, stale, 'accept')).status, 409)
    state = await overview(f)
    assert.equal(state.agreements[0].status, 'expired')
    const again = (await f.browser.call('POST', `${base}/requests/${stale}/request-again`)).body.data
    assert.deepEqual([again.agreements[0].status, again.agreements[0].supersedesId, again.agreements[1].status], ['pending', stale, 'expired'])
  })

  test('holds three farmers per plan, even when answered at once', async () => {
    const busy = await supervisor(21, 19.97)
    const farmers = []
    for (const n of [30, 31, 32, 33]) farmers.push(await farmer(n))
    const ids = []
    for (const f of farmers) ids.push((await ask(f, busy)).body.data.agreements[0].id)
    const results = await Promise.all(ids.map((request) => answer(busy, request, 'accept')))
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 200, 200, 409])
    const late = await farmer(34)
    assert.equal((await ask(late, busy)).status, 409)
    const card = (await late.browser.call('GET', `${base}/supervisors/${busy.id}`)).body.data
    assert.deepEqual(card.plans.map((p) => p.seatsLeft), [0, 3, 3])
    assert.equal((await ask(late, busy, 'premium')).status, 201)

    // Withdrawing an unpaid agreement frees its seat.
    const index = results.findIndex((r) => r.status === 200)
    const payment = (await openPayment(farmers[index], ids[index])).body.data.paymentId
    assert.equal((await farmers[index].browser.call('POST', `${base}/requests/${ids[index]}/cancel`, {})).status, 200)
    assert.equal((await finish(farmers[index], payment, 'success')).status, 409)
    assert.equal((await ask(await farmer(35), busy)).status, 201)
  })

  test('never lets a farmer hold two agreements', async () => {
    const [a, b] = [await supervisor(40, 20.05), await supervisor(41, 20.06)]
    const f = await farmer(42)
    const one = (await ask(f, a)).body.data.agreements[0].id
    const two = (await ask(f, b)).body.data.agreements[0].id
    const results = await Promise.all([answer(a, one, 'accept'), answer(b, two, 'accept')])
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  })

  test('holds payment while the supervisor is not verified, and without the demo gateway', async () => {
    const s = await supervisor(50, 20.07)
    const f = await farmer(51)
    const request = (await ask(f, s)).body.data.agreements[0].id
    await answer(s, request, 'accept')
    await sql(`UPDATE users SET verified_until = now() - interval '1 day' WHERE id=$1`, [s.id])
    assert.equal((await openPayment(f, request)).status, 409)
    await sql(`UPDATE users SET verified_until = now() + interval '1 day' WHERE id=$1`, [s.id])
    const {ConfigService} = await import('@nestjs/config')
    const config = api.app.get(ConfigService)
    const original = config.get.bind(config)
    config.get = (key) => (key === 'PAYMENT_DEMO' ? 'false' : original(key))
    assert.equal((await openPayment(f, request)).status, 503)
    config.get = original
    assert.equal((await openPayment(f, request)).status, 200)
  })
})
