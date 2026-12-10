// Account data must not survive sign-out, expiry or an account switch.
import {after, before, beforeEach, describe, test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'

let vite, auth, onboarding

before(async () => {
  vite = await createServer({server: {middlewareMode: true, hmr: false, ws: false}, appType: 'custom', logLevel: 'silent'})
  auth = await vite.ssrLoadModule('/src/features/auth/authSlice.js')
  onboarding = await vite.ssrLoadModule('/src/features/onboarding/onboardingSlice.js')
})
after(() => vite.close())

describe('account state', () => {
  const alice = {id: 1, name: 'Alice Rao'}, bob = {id: 2, name: 'Bob Das'}
  let store

  const signIn = (user) => store.dispatch(auth.login.fulfilled(user, 'r'))
  const record = () => store.getState().onboarding.data
  const aliceFarm = {profile: {farmName: 'Alice farm'}}

  beforeEach(async () => {
    vite.moduleGraph.invalidateAll()
    ;({store} = await vite.ssrLoadModule('/src/app/store.js'))
    auth = await vite.ssrLoadModule('/src/features/auth/authSlice.js')
    onboarding = await vite.ssrLoadModule('/src/features/onboarding/onboardingSlice.js')
    signIn(alice)
    store.dispatch(onboarding.loadOnboarding.pending('farm'))
    store.dispatch(onboarding.loadOnboarding.fulfilled(aliceFarm, 'farm'))
    assert.deepEqual(record(), aliceFarm)
  })

  test('sign-out clears it', () => {
    store.dispatch(auth.logout.fulfilled({}, 'r'))
    assert.equal(record(), null)
    assert.equal(store.getState().auth.user, null)
  })

  test('a lost session clears it', () => {
    store.dispatch(auth.sessionLost())
    assert.equal(record(), null)
    assert.equal(store.getState().auth.status, 'guest')
  })

  test('another account never sees it, however it signs in', () => {
    store.dispatch(auth.restore.pending('check'))
    store.dispatch(auth.restore.fulfilled(bob, 'check'))
    assert.equal(record(), null)
    assert.equal(store.getState().auth.user.name, bob.name)
  })

  test('the same account keeps it', () => {
    store.dispatch(auth.restore.pending('check'))
    store.dispatch(auth.restore.fulfilled(alice, 'check'))
    assert.deepEqual(record(), aliceFarm)
  })

  test('a late session check cannot undo a sign-out', () => {
    store.dispatch(auth.restore.pending('slow'))
    store.dispatch(auth.logout.fulfilled({}, 'r'))
    store.dispatch(auth.restore.fulfilled(alice, 'slow'))
    assert.equal(store.getState().auth.user, null)
  })
})
