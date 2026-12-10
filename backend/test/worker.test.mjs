// Worker profile onboarding.
import {after, before, describe, test} from 'node:test'
import assert from 'node:assert/strict'
import {client, register, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const DB = 'farmops_worker_test'
let api
before(async () => { await resetDatabase(DB); api = await start(DB) })
after(async () => { await stop(api); await dropDatabase(DB) })

const about = (phone) => ({name: 'Ravi Kumar', phone, preferredLanguage: 'Hindi'})
const work = {skills: ['Weeding', 'Harvesting'], experienceYears: 4, availability: 'Seasonal'}
const location = {latitude: 19.99, longitude: 73.78, source: 'MAP', villageTown: 'Ozar', district: 'Nashik', state: 'Maharashtra', pinCode: '422206'}

describe('worker onboarding', () => {
  test('saves step by step, resumes, completes and can be edited', async () => {
    const {browser, user} = await register(api, 'Worker', 10)
    assert.equal((await browser.call('PUT', '/worker/profile/work', work)).status, 409)
    await browser.call('PUT', '/worker/profile/about', about(user.phone))
    assert.equal((await browser.call('PUT', '/worker/location', location)).status, 409)
    await browser.call('PUT', '/worker/profile/work', work)
    await browser.call('POST', '/auth/logout')
    await browser.call('POST', '/auth/login', {identifier: user.email, password: 'Harvest-2026'})
    const resumed = (await browser.call('GET', '/worker/profile')).body.data
    assert.deepEqual([resumed.completed, resumed.steps], [false, {about: true, work: true, location: false}])

    assert.equal((await browser.call('PUT', '/worker/location', location)).body.data.completed, true)
    assert.equal((await browser.call('GET', '/auth/me')).body.data.profileCompleted, true)
    const reselected = ['Land preparation', 'Tractor operation', 'Spraying']
    await browser.call('PUT', '/worker/profile/work', {...work, skills: reselected})
    assert.deepEqual((await browser.call('GET', '/worker/profile')).body.data.profile.skills, reselected)
    const edited = (await browser.call('PUT', '/worker/profile/work', {...work, availability: 'Full-time'})).body.data
    assert.deepEqual([edited.completed, edited.profile.availability], [true, 'Full-time'])
  })

  test('validates values and keeps other roles and clients out', async () => {
    const {browser, user} = await register(api, 'Worker', 11)
    await browser.call('PUT', '/worker/profile/about', about(user.phone))
    for (const body of [{...work, skills: []}, {...work, experienceYears: 61}, {...work, availability: 'Sometimes'}, {...work, profileCompleted: true}]) {
      assert.equal((await browser.call('PUT', '/worker/profile/work', body)).status, 400, JSON.stringify(body))
    }
    assert.equal((await browser.call('PUT', '/worker/location', {...location, latitude: 51})).status, 400)
    assert.equal((await client(api).call('GET', '/worker/profile')).status, 401)
    for (const [role, n] of [['Farmer', 12], ['Supervisor', 13]]) {
      const other = await register(api, role, n)
      assert.equal((await other.browser.call('GET', '/worker/profile')).status, 403, role)
    }
    const second = await register(api, 'Worker', 14)
    assert.equal((await second.browser.call('GET', '/worker/profile')).body.data.profile, null)
    assert.equal((await testSql(DB, 'SELECT profile_completed AS done FROM users WHERE id=$1', [user.id]))[0].done, false)
  })
})
