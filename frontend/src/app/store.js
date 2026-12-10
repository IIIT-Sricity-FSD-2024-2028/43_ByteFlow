import {combineReducers, configureStore} from '@reduxjs/toolkit'
import auth from '../features/auth/authSlice'
import onboarding from '../features/onboarding/onboardingSlice'
import {application, candidate, discovery, inbox, queue, review, supervision, worker} from '../features/portal/slices'
import system from '../features/system/systemSlice'
import records from '../features/staff/records'

const reducers = combineReducers({auth, onboarding, system, worker: worker.reducer, application: application.reducer, queue: queue.reducer, review: review.reducer, supervision: supervision.reducer, discovery: discovery.reducer, candidate: candidate.reducer, inbox: inbox.reducer, records})

// Signing out or changing account discards everything that belonged to the previous one.
function root(state, action) {
  const next = reducers(state, action)
  const previous = state?.auth.user?.id
  if (previous && next.auth.user?.id !== previous) {
    // Replaying the account's own action lets fresh slices pick up the new owner.
    return reducers({auth: next.auth, system: next.system}, action)
  }
  return next
}

export const store = configureStore({reducer: root})
