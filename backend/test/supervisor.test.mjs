// Supervisor registration to verification: documents, review, corrections and access.
import {after, before, describe, test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtemp, readdir, readFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {client, register, password, testSql, start, stop, resetDatabase, dropDatabase} from './helpers.mjs'

const require = createRequire(import.meta.url)
const DB = 'farmops_supervisor_test'
let api, uploads

before(async () => {
  uploads = await mkdtemp(join(tmpdir(), 'farmops-uploads-'))
  process.env.UPLOAD_DIR = uploads
  process.env.VERIFICATION_RESUBMIT_COOLDOWN_SECONDS = '0'
  await resetDatabase(DB)
  api = await start(DB)
})
after(async () => { await stop(api); await dropDatabase(DB); await rm(uploads, {recursive: true, force: true}) })

const chunk = (type, data) => {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(data.length)
  head.write(type, 4)
  return Buffer.concat([head, data, Buffer.alloc(4)])
}
const png = (width, height) => {
  const size = Buffer.alloc(13)
  size.writeUInt32BE(width, 0)
  size.writeUInt32BE(height, 4)
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', size), chunk('tEXt', Buffer.from('GPS secret-position')), chunk('IEND', Buffer.alloc(0))])
}
const pdf = Buffer.from('%PDF-1.4\n%%EOF')
const KEYS = {GOVERNMENT_ID: 'AADHAAR', CERTIFICATE: 'cca'}
const upload = (browser, docType, data = pdf, name = 'proof.pdf', type = 'application/pdf', entryKey = KEYS[docType]) => {
  const form = new FormData()
  form.set('docType', docType)
  if (entryKey) form.set('entryKey', entryKey)
  form.set('file', new Blob([data], {type}), name)
  return browser.call('POST', '/supervisor/documents', form)
}
const photo = (browser, docType) => upload(browser, docType, png(600, 600), 'photo.png', 'image/png')

const qualifications = {
  personal: {dob: '1990-04-12', gender: 'Female'},
  education: {degreeLevel: 'UG', program: 'B.Sc. (Hons.) Agriculture', institutionName: 'Mahatma Phule Krishi Vidyapeeth', state: 'Maharashtra', graduationYear: 2012},
  experience: {years: 5, employer: 'Krishi Kendra', startDate: '2018-06-01'}
}
const certifications = {certifications: [{id: 'cca', type: 'CCA', issuer: 'ICCA', issueDate: '2024-01-15'}]}
const workplace = {latitude: 20, longitude: 73.8, source: 'MAP', villageTown: 'Ozar', district: 'Nashik', state: 'Maharashtra', pinCode: '422206'}
const consent = {accepted: true, version: '2026-11'}
const get = async (browser) => (await browser.call('GET', '/supervisor/application')).body.data

// Synthetic numbers: they pass the checksum but identify nobody.
const AADHAAR = '234567890124'
const save = (browser, part, body) => browser.call('PUT', part === 'workplace' ? '/supervisor/workplace' : `/supervisor/application/${part}`, body)
const aadhaarBody = (number) => ({governmentIdType: 'AADHAAR', governmentIdNumber: number})

async function fill(browser, aadhaar = AADHAAR) {
  for (const type of ['DEGREE_CERTIFICATE', 'CERTIFICATE', 'GOVERNMENT_ID']) assert.equal((await upload(browser, type)).status, 201, type)
  for (const [part, body] of [['qualifications', qualifications], ['certifications', certifications], ['identity', aadhaarBody(aadhaar)], ['workplace', workplace]]) {
    assert.equal((await save(browser, part, body)).status, 200, part)
  }
  await photo(browser, 'PASSPORT_PHOTO')
  await photo(browser, 'LIVE_SELFIE')
}

async function staff(n, role = 'SupervisorVerificationAdmin') {
  const {UsersService} = require('../dist/users/users.service')
  const email = `staff${n}@example.test`
  await api.app.get(UsersService).create({name: `Reviewer ${n}`, email, password, role})
  const browser = client(api)
  assert.equal((await browser.call('POST', '/auth/login', {identifier: email, password})).status, 200)
  return browser
}

describe('supervisor application and verification', () => {
  let applicant, applicantId, reviewer, other, id

  test('will not save a section without its document or a well-formed Aadhaar', async () => {
    const {browser} = await register(api, 'Supervisor', 30)
    const refused = async (part, body, field) => {
      const result = await save(browser, part, body)
      assert.equal(result.status, 400, JSON.stringify(body))
      if (field) assert.ok(result.body.errors.some((e) => e.field === field), `${field}: ${JSON.stringify(result.body.errors)}`)
    }
    await refused('qualifications', qualifications, 'DEGREE_CERTIFICATE')
    await refused('certifications', certifications, 'certificate.cca')
    await refused('identity', aadhaarBody(AADHAAR), 'GOVERNMENT_ID')
    assert.equal((await upload(browser, 'CERTIFICATE', pdf, 'c.pdf', 'application/pdf', null)).status, 400)
    assert.equal((await upload(browser, 'GOVERNMENT_ID', pdf, 'g.pdf', 'application/pdf', 'RATION_CARD')).status, 400)

    // A certificate for one entry does not satisfy another.
    await upload(browser, 'CERTIFICATE', pdf, 'other.pdf', 'application/pdf', 'a1')
    await refused('certifications', certifications, 'certificate.cca')

    await upload(browser, 'GOVERNMENT_ID')
    for (const number of ['034567890124', '134567890124', '23456789012', '2345678901240', '23456789012a', '234567890123']) {
      await refused('identity', aadhaarBody(number), 'governmentIdNumber')
    }
    const pasted = await save(browser, 'identity', aadhaarBody(' 3456 7890-1238 '))
    assert.equal(pasted.status, 200)
    assert.ok(!JSON.stringify(pasted.body).includes('345678901238'))
  })

  test('keeps each certificate with its entry and resumes with every file', async () => {
    const {browser} = await register(api, 'Supervisor', 31)
    const soil = {id: 'soil-1', type: 'SOIL_SCIENCE', issuer: 'ICAR', issueDate: '2023-03-01'}
    await upload(browser, 'CERTIFICATE')
    await upload(browser, 'CERTIFICATE', pdf, 'soil.pdf', 'application/pdf', 'soil-1')
    assert.equal((await save(browser, 'certifications', {certifications: [...certifications.certifications, soil]})).status, 200)
    const replaced = (await upload(browser, 'CERTIFICATE', pdf, 'cca-new.pdf')).body.data
    const names = (view) => view.documents.map((d) => `${d.entryKey}:${d.originalName}`).sort()
    assert.deepEqual(names(replaced), ['cca:cca-new.pdf', 'soil-1:soil.pdf'])
    assert.deepEqual(names(await get(browser)), names(replaced))

    const before = (await readdir(uploads)).length
    const without = (await save(browser, 'certifications', certifications)).body.data
    assert.deepEqual(names(without), ['cca:cca-new.pdf'], 'a removed entry takes its certificate with it')
    assert.equal((await readdir(uploads)).length, before - 1)

    const removed = (await browser.call('DELETE', `/supervisor/documents/${without.documents[0].id}`)).body.data
    assert.deepEqual([removed.documents.length, removed.steps.certifications], [0, false])
    const named = (await upload(browser, 'OTHER', pdf, 'aadhaar 2345 6789 0124.pdf')).body.data
    assert.ok(!JSON.stringify(named).includes('6789'))
  })

  test('collects the application, validating each part', async () => {
    const registered = await register(api, 'Supervisor', 20)
    applicant = registered.browser
    applicantId = registered.user.id
    const empty = await get(applicant)
    assert.deepEqual([empty.status, empty.editable], ['DRAFT', true])
    assert.ok(empty.missing.length >= 8)
    assert.equal((await applicant.call('POST', '/supervisor/application/submit', consent)).status, 400)

    const bad = async (path, body) => assert.equal((await applicant.call('PUT', path, body)).status, 400, JSON.stringify(body))
    await bad('/supervisor/application/qualifications', {...qualifications, personal: {dob: '2015-01-01'}})
    await bad('/supervisor/application/qualifications', {...qualifications, education: {...qualifications.education, degreeLevel: 'PG'}})
    await bad('/supervisor/application/qualifications', {...qualifications, experience: {years: 30, employer: 'X', startDate: '2018-01-01'}})
    await bad('/supervisor/application/certifications', {certifications: [{id: 'a1', type: 'AGRONOMY', issuer: 'ICAR', issueDate: '2020-01-01'}]})
    await bad('/supervisor/application/certifications', {certifications: [{...certifications.certifications[0], expiryDate: '2025-01-01'}]})
    await bad('/supervisor/application/identity', {governmentIdType: 'PAN', governmentIdNumber: '12345'})
    await fill(applicant)
    const full = await get(applicant)
    assert.deepEqual(full.missing, [])
    assert.equal(full.draft.identity.masked, 'XXXX XXXX 0124')
    const rows = await testSql(DB, 'SELECT draft::text AS draft, id_fingerprint FROM supervisor_applications')
    assert.ok(!rows[0].draft.includes(AADHAAR))
    assert.notEqual(rows[0].id_fingerprint, AADHAAR)
  })

  test('refuses unsafe files and keeps stored ones private and clean', async () => {
    assert.equal((await upload(applicant, 'OTHER', Buffer.from('<script>'), 'x.pdf')).status, 400)
    assert.equal((await upload(applicant, 'OTHER', pdf, 'x.exe', 'application/octet-stream')).status, 400)
    assert.equal((await upload(applicant, 'OTHER', pdf, 'x.png', 'image/png')).status, 400)
    assert.equal((await upload(applicant, 'LIVE_SELFIE')).status, 400)
    assert.equal((await upload(applicant, 'PASSPORT_PHOTO', png(100, 100), 'p.png', 'image/png')).status, 400)
    assert.equal((await upload(applicant, 'OTHER', Buffer.concat([pdf, Buffer.alloc(6 * 1024 * 1024)]))).status, 413)

    const before = (await readdir(uploads)).length
    const view = (await photo(applicant, 'PASSPORT_PHOTO')).body.data
    assert.equal((await readdir(uploads)).length, before, 'a replaced draft file is deleted')
    for (const name of await readdir(uploads)) assert.ok(!(await readFile(join(uploads, name))).includes('secret-position'))

    const mine = view.documents.find((d) => d.docType === 'GOVERNMENT_ID')
    const file = await applicant.call('GET', `/supervisor/documents/${mine.id}`)
    assert.equal(file.status, 200)
    assert.equal(file.headers.get('content-type'), 'application/pdf')
    assert.equal(file.headers.get('cache-control'), 'private, no-store')
    assert.equal(file.headers.get('x-content-type-options'), 'nosniff')

    const second = await register(api, 'Supervisor', 21)
    assert.equal((await second.browser.call('GET', `/supervisor/documents/${mine.id}`)).status, 404)
    assert.equal((await second.browser.call('DELETE', `/supervisor/documents/${mine.id}`)).status, 404)
    assert.equal((await client(api).call('GET', `/supervisor/documents/${mine.id}`)).status, 401)
    for (const [role, n] of [['Farmer', 22], ['Worker', 23]]) {
      const stranger = await register(api, role, n)
      assert.equal((await stranger.browser.call('GET', `/supervisor/documents/${mine.id}`)).status, 403, role)
      assert.equal((await stranger.browser.call('GET', '/verification/applications')).status, 403, role)
    }
  })

  test('only permitted staff review, one at a time', async () => {
    assert.equal((await applicant.call('POST', '/supervisor/application/submit', consent)).status, 200)
    assert.equal((await applicant.call('PUT', '/supervisor/application/certifications', certifications)).status, 409)
    assert.equal((await upload(applicant, 'OTHER')).status, 409)
    assert.equal((await applicant.call('GET', '/verification/applications')).status, 403)
    assert.equal((await (await staff(1, 'OperationsAdmin')).call('GET', '/verification/applications')).status, 403)

    reviewer = await staff(2)
    other = await staff(3)
    const queue = (await reviewer.call('GET', '/verification/applications')).body.data
    assert.equal(queue.length, 1, 'drafts are not listed')
    id = queue[0].id
    const path = `/verification/applications/${id}`
    assert.equal((await reviewer.call('POST', `${path}/approve`)).status, 409, 'claim first')

    const claims = await Promise.all([reviewer.call('POST', `${path}/claim`), other.call('POST', `${path}/claim`)])
    assert.deepEqual(claims.map((c) => c.status).sort(), [200, 409])
    if (claims[1].status === 200) [reviewer, other] = [other, reviewer]
    assert.equal((await other.call('POST', `${path}/reject`, {reason: 'Not good enough'})).status, 409)
    assert.equal((await other.call('POST', `${path}/release`)).status, 403)
  })

  test('requests corrections, then approves the resubmission', async () => {
    const path = `/verification/applications/${id}`
    const detail = (await reviewer.call('GET', path)).body.data
    const degree = detail.documents.find((d) => d.docType === 'DEGREE_CERTIFICATE')
    assert.equal((await reviewer.call('GET', `${path}/documents/${degree.id}`)).status, 200)
    assert.equal((await reviewer.call('PUT', `${path}/documents/${degree.id}/review`, {decision: 'REJECTED'})).status, 400)
    await reviewer.call('PUT', `${path}/documents/${degree.id}/review`, {decision: 'REJECTED', reason: 'Page is unreadable'})
    assert.equal((await reviewer.call('POST', `${path}/request-info`, {reason: 'Please upload a clearer degree.'})).status, 200)

    const returned = await get(applicant)
    assert.deepEqual([returned.status, returned.editable, returned.reason], ['INFO_REQUESTED', true, 'Please upload a clearer degree.'])
    assert.deepEqual(returned.corrections, [{docType: 'DEGREE_CERTIFICATE', reason: 'Page is unreadable'}])
    assert.equal((await applicant.call('POST', '/supervisor/application/submit', consent)).status, 400)
    await upload(applicant, 'DEGREE_CERTIFICATE')
    const again = await applicant.call('POST', '/supervisor/application/submit', consent)
    assert.equal(again.body.data?.version, 2)
    assert.equal((await reviewer.call('GET', `${path}/documents/${degree.id}`)).status, 200, 'earlier evidence is kept')

    await reviewer.call('POST', `${path}/claim`)
    const blocked = await reviewer.call('POST', `${path}/approve`)
    assert.equal(blocked.status, 400)
    assert.match(blocked.body.errors[0].message, /identity comparison/)
    await reviewer.call('PUT', `${path}/identity-check`, {photoMatchesId: true})
    const approved = (await reviewer.call('POST', `${path}/approve`)).body.data
    assert.equal(approved.status, 'VERIFIED')
    assert.ok(approved.history.some((e) => e.action === 'APPROVED' && e.actorName.startsWith('Reviewer')))
    assert.equal((await applicant.call('GET', '/auth/me')).body.data.verified, true)
    assert.equal((await applicant.call('PUT', '/supervisor/application/certifications', certifications)).status, 409)

    const actions = (await testSql(DB, `SELECT action FROM audit_logs WHERE action LIKE 'verification.%'`)).map((r) => r.action)
    for (const action of ['claimed', 'document_reviewed', 'document_viewed', 'info_requested', 'identity_checked', 'approved']) {
      assert.ok(actions.includes(`verification.${action}`), action)
    }
  })

  test('suspension, expiry and rejection remove operational access', async () => {
    const {AccessGuard} = require('../dist/rbac/access.guard')
    const operational = async () => {
      const [row] = await testSql(DB, 'SELECT status, verified_until FROM users WHERE id=$1', [applicantId])
      return new AccessGuard(
        {getAllAndOverride: (key) => (key === 'roles' ? ['Supervisor'] : undefined)},
        {resolve: async () => ({id: 's', user: {role: 'Supervisor', status: row.status, verifiedUntil: row.verified_until}})},
        {permissionsFor: async () => []}, {getOrThrow: () => ''}, {record: async () => {}}
      ).canActivate({getHandler() {}, getClass() {}, switchToHttp: () => ({getRequest: () => ({method: 'GET', headers: {}})})})
        .then(() => true, () => false)
    }
    const path = `/verification/applications/${id}`
    assert.equal(await operational(), true)
    await reviewer.call('POST', `${path}/suspend`, {reason: 'Complaint under review'})
    assert.equal(await operational(), false)
    assert.equal((await get(applicant)).status, 'SUSPENDED')
    await reviewer.call('POST', `${path}/reinstate`)
    assert.equal(await operational(), true)

    await testSql(DB, `UPDATE supervisor_applications SET expires_at = now() - interval '1 day'; `)
    await testSql(DB, `UPDATE users SET verified_until = now() - interval '1 day' WHERE id = ${applicantId}`)
    assert.equal(await operational(), false)
    assert.equal((await get(applicant)).status, 'EXPIRED')
    assert.equal((await applicant.call('POST', '/supervisor/application/submit', consent)).status, 200)
    await reviewer.call('POST', `${path}/claim`)
    assert.equal((await reviewer.call('POST', `${path}/reject`, {reason: 'Certificate does not match'})).body.data.status, 'REJECTED')
    assert.deepEqual([(await get(applicant)).editable, await operational()], [true, false])
  })

  test('flags a reused government ID until the reviewer notes it', async () => {
    const twin = await register(api, 'Supervisor', 24)
    await fill(twin.browser)
    await twin.browser.call('POST', '/supervisor/application/submit', consent)
    const queue = (await reviewer.call('GET', '/verification/applications')).body.data
    const path = `/verification/applications/${queue.find((a) => a.email === 'supervisor24@example.test').id}`
    await reviewer.call('POST', `${path}/claim`)
    await reviewer.call('PUT', `${path}/identity-check`, {photoMatchesId: true})
    const blocked = await reviewer.call('POST', `${path}/approve`)
    assert.match(blocked.body.errors[0].message, /duplicate/)
    await reviewer.call('PUT', `${path}/notes`, {notes: 'Checked: same person, old account.'})
    assert.equal((await reviewer.call('POST', `${path}/approve`)).status, 200)
  })
})
