// A newly registered farmer's screens hold their own record and nothing invented.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'
import {Provider} from 'react-redux'
import {StaticRouter} from 'react-router-dom/server.js'

let vite
before(async () => { vite = await createServer({server: {middlewareMode: true, hmr: false, ws: false}, appType: 'custom', logLevel: 'silent'}) })
after(() => vite.close())

const SAMPLE = /Green Valley|Arjun|Meera|Ravi Kumar|Asha Patil|Wheat|Tomato|Maize|Urea|86,500|Partly cloudy|checked in/

test('dashboard, header and account page show only the account’s own data', async () => {
  const load = path => vite.ssrLoadModule(path)
  const {store} = await load('/src/app/store.js')
  const auth = await load('/src/features/auth/authSlice.js')
  const onboarding = await load('/src/features/onboarding/onboardingSlice.js')
  const {default: Dashboard} = await load('/src/features/dashboard/Dashboard.jsx')
  const {default: Header} = await load('/src/layout/Header.jsx')
  const {default: AccountPage} = await load('/src/features/portal/AccountPage.jsx')

  store.dispatch(auth.login.fulfilled({id: 9, name: 'Nila Roy', email: 'nila@example.test', phone: '9000000009', role: 'Farmer'}, 'r'))
  store.dispatch(onboarding.loadOnboarding.pending('x'))
  store.dispatch(onboarding.loadOnboarding.fulfilled({profile: {farmName: 'Roy Fields', farmArea: 2, farmAreaUnit: 'Acres'},
    location: {villageTown: 'Ozar', district: 'Nashik', state: 'Maharashtra'}}, 'x'))

  const render = (element, location = '/farmer') => renderToStaticMarkup(
    React.createElement(Provider, {store}, React.createElement(StaticRouter, {location}, element)))

  const home = render(React.createElement(Dashboard)) + render(React.createElement(Header, {open() {}, signOut() {}}))
  for (const own of ['Nila', 'Roy Fields', 'Ozar', '2 acres', '0 workers', 'No upcoming activities', 'No crops recorded']) assert.ok(home.includes(own), own)
  assert.doesNotMatch(home, SAMPLE)
  assert.doesNotMatch(render(React.createElement(AccountPage), '/account'), SAMPLE)
})
