// Where a farmer is sent, coordinate parsing, location failures and stale replies.
import {after, before, describe, test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'

let vite, roles, geo, onboarding, auth, store
before(async () => {
  vite = await createServer({server: {middlewareMode: true, hmr: false, ws: false}, appType: 'custom', logLevel: 'silent'})
  roles = await vite.ssrLoadModule('/src/features/auth/roles.js')
  geo = await vite.ssrLoadModule('/src/features/onboarding/geolocation.js')
  onboarding = await vite.ssrLoadModule('/src/features/onboarding/onboardingSlice.js')
  auth = await vite.ssrLoadModule('/src/features/auth/authSlice.js')
  ;({store} = await vite.ssrLoadModule('/src/app/store.js'))
})
after(() => vite.close())

describe('farmer onboarding', () => {
  const farmer = {id: 1, role: 'Farmer', status: 'active', name: 'A', farmerProfileCompleted: false, farmAccessUnlocked: false}

  test('only a complete and unlocked farmer reaches the dashboard', () => {
    assert.equal(roles.homeFor(farmer), '/farmer/setup')
    assert.equal(roles.homeFor({...farmer, farmerProfileCompleted: true}), '/farmer/supervision')
    assert.equal(roles.homeFor({...farmer, farmAccessUnlocked: true}), '/farmer/setup')
    for (const flags of [{}, {farmerProfileCompleted: true}, {farmAccessUnlocked: true}]) assert.ok(!roles.isFarmerReady({...farmer, ...flags}))
    assert.ok(roles.isFarmerReady({...farmer, farmerProfileCompleted: true, farmAccessUnlocked: true}))
  })

  test('pasted coordinates are split', () => {
    assert.deepEqual(geo.parsePair(' 19.9975, 73.7898 '), ['19.9975', '73.7898'])
    assert.equal(geo.parsePair('19.9975'), null)
    assert.equal(geo.parsePair('Nashik'), null)
  })

  test('every location failure is reported, never thrown', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    const use = geolocation => Object.defineProperty(globalThis, 'navigator', {value: {geolocation}, configurable: true})
    for (const [code, error] of [[1, 'denied'], [2, 'unavailable'], [3, 'timeout']]) {
      use({getCurrentPosition: (_, fail) => fail({code})})
      assert.deepEqual(await geo.currentPosition(), {error})
      assert.ok(geo.LOCATION_ERRORS[error])
    }
    use(undefined)
    assert.deepEqual(await geo.currentPosition(), {error: 'unsupported'})
    Object.defineProperty(globalThis, 'navigator', original)
  })

  test('a reply meant for a previous account is dropped', () => {
    store.dispatch(auth.login.fulfilled(farmer, 'r'))
    store.dispatch(onboarding.loadOnboarding.pending('slow'))
    store.dispatch(auth.logout.fulfilled({}, 'r'))
    store.dispatch(onboarding.loadOnboarding.fulfilled({stage: 'no_supervisor'}, 'slow'))
    assert.equal(store.getState().onboarding.data, null)
  })
})

describe('farm location checks', () => {
  let location
  before(async () => { location = await vite.ssrLoadModule('/src/features/onboarding/location.js') })
  const entered = {state: 'Maharashtra', district: 'Nashik', pinCode: '422206'}

  test('a pin needs both coordinates inside India', () => {
    assert.deepEqual(location.toPoint('19.9', '73.7'), [19.9, 73.7])
    for (const [a, b] of [['', ''], ['19.9', ''], ['51.5', '-0.12'], ['abc', '73']]) assert.equal(location.toPoint(a, b), null)
  })

  test('matching or missing map data gives no warning', () => {
    assert.deepEqual(location.addressWarnings(entered, {state: 'Maharashtra', districts: ['Nashik District'], pinCode: '422007'}), [])
    assert.deepEqual(location.addressWarnings(entered, {state: null, districts: [], pinCode: null}), [])
  })

  test('a different state, district or PIN area is pointed out', () => {
    assert.match(location.addressWarnings(entered, {state: 'Gujarat', districts: ['Surat']})[0], /Gujarat/)
    assert.match(location.addressWarnings(entered, {state: 'Maharashtra', districts: ['Pune District']})[0], /Pune/)
    assert.match(location.addressWarnings(entered, {pinCode: '411001'})[0], /411001/)
  })
})

describe('portal routing', () => {
  test('workers and supervisors go where their records allow', () => {
    const worker = {role: 'Worker', status: 'active', profileCompleted: false}
    assert.equal(roles.homeFor(worker), '/worker/setup')
    assert.equal(roles.homeFor({...worker, profileCompleted: true}), '/worker')
    const supervisor = {role: 'Supervisor', status: 'PENDING_VERIFICATION', verified: false}
    assert.equal(roles.homeFor(supervisor), '/supervisor/verification')
    assert.equal(roles.homeFor({...supervisor, status: 'active'}), '/supervisor/verification')
    assert.equal(roles.homeFor({...supervisor, status: 'active', verified: true}), '/supervisor')
  })
})
