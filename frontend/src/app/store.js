// The application's single store instance.
// Composition lives in rootReducer.js and the factory in createStore.js, so a
// test can build an isolated store with exactly the app's reducers.
import { createAppStore } from './createStore';
import { readAccount, sessionEnded, updateAccount } from '../features/auth/slices/accountSlice';
import { connectMemorySession } from '../services/storage';

export const store = createAppStore();

// The session of Farmer, Worker, Supervisor and the converted admin roles is
// kept in this store (memory), not in localStorage.
connectMemorySession({
  read: () => store.getState().auth.account,
  testDate: () => store.getState().auth.clock.testDate,
  subscribe: (listener) => store.subscribe(listener),
  // storage.js holds the token itself (memoryToken), so only the user is
  // restored into the account here.
  start: (session) => store.dispatch(readAccount({ user: session.user })),
  update: (user) => store.dispatch(updateAccount(user)),
  end: () => store.dispatch(sessionEnded()),
});
