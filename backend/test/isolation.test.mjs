// Each account reads its own records only, and a new account has none.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_isolation_test'
let api
before(async () => { await resetDatabase(DB); api = await start(DB) })
after(async () => { await stop(api); await dropDatabase(DB) })

test('new accounts start empty and never see each other', async () => {
  const farmers = []
  for (const [n, farmName] of [[41, 'First Fields'], [42, 'Second Fields']]) {
    const {browser, user} = await register(api, 'Farmer', n)
    const fresh = (await browser.call('GET', '/farmer/onboarding')).body.data
    assert.equal(fresh.profile, null)
    assert.equal(fresh.location, null)
    await browser.call('PUT', '/farmer/profile/about', {name: 'Owner', phone: user.phone, preferredLanguage: 'English'})
    await browser.call('PUT', '/farmer/profile/farm', {farmName, farmArea: 2, farmAreaUnit: 'Acres'})
    await browser.call('PUT', '/farmer/location', {latitude: 20, longitude: 73.8, source: 'MAP', villageTown: 'Ozar', district: 'Nashik', state: 'Maharashtra', pinCode: '422206'})
    farmers.push({browser, id: user.id, farmName, email: user.email})
  }
  for (const [mine, other] of [farmers, [...farmers].reverse()]) {
    const own = (await mine.browser.call('GET', '/farmer/onboarding')).body.data
    assert.equal(own.account.email, mine.email)
    assert.equal(own.profile.farmName, mine.farmName)
    assert.ok(!JSON.stringify(own).includes(other.farmName))
    // Naming someone else in the address or body changes nothing.
    const asked = (await mine.browser.call('GET', `/farmer/onboarding?userId=${other.id}`)).body.data
    assert.equal(asked.account.email, mine.email)
    assert.deepEqual((await mine.browser.call('GET', '/farmer/supervision')).body.data.agreements, [])
  }

  // A request shows to its own farmer and supervisor, not to anyone else.
  const supervisors = []
  for (const n of [43, 44]) {
    const {browser, user} = await register(api, 'Supervisor', n)
    await testSql(DB, `UPDATE users SET status='active', verified_until=now() + interval '1 year' WHERE id=$1`, [user.id])
    await testSql(DB, `INSERT INTO supervisor_workplaces (supervisor_id, latitude, longitude, source, village_town, district, state, pin_code, confirmed_at)
      VALUES ($1, 20.02, 73.8, 'MAP', 'Mohadi', 'Nashik', 'Maharashtra', '422207', now())`, [user.id])
    assert.deepEqual((await browser.call('GET', '/supervisor/supervision')).body.data.requests, [])
    supervisors.push({browser, id: user.id})
  }
  const sent = await farmers[0].browser.call('POST', '/farmer/supervision/requests', {supervisorId: supervisors[0].id, planCode: 'standard'})
  assert.equal(sent.status, 201, JSON.stringify(sent.body))
  const [{id}] = (await farmers[0].browser.call('GET', '/farmer/supervision')).body.data.agreements
  assert.deepEqual((await farmers[1].browser.call('GET', '/farmer/supervision')).body.data.agreements, [])
  assert.deepEqual((await supervisors[1].browser.call('GET', '/supervisor/supervision')).body.data.requests, [])
  assert.equal((await farmers[1].browser.call('POST', `/farmer/supervision/requests/${id}/cancel`, {})).status, 404)
  assert.equal((await supervisors[1].browser.call('POST', `/supervisor/supervision/${id}/accept`)).status, 404)
})
