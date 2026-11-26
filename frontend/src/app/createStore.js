// Store factory. The app builds one store from this and keeps it in app/store.js;
// tests build a fresh one per case so slice state cannot leak between them.
import { configureStore } from '@reduxjs/toolkit';
import rootReducer from './rootReducer';
import { createSessionMiddleware } from '../features/auth/sessionMiddleware';

/**
 * @param {object}  [options]
 * @param {object}  [options.preloadedState] start from a known state (tests)
 * @param {boolean} [options.devTools]        override the Redux DevTools default
 */
export function createAppStore({ preloadedState, devTools } = {}) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    devTools,
    middleware: (getDefault) => getDefault().concat(createSessionMiddleware()),
  });
}

export default createAppStore;
