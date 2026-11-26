/*
 * Login and logout no longer reload the page, so a request started by the previous
 * account could finish after logout and put that account's data back in the store.
 * Results of thunks that started in an earlier session are dropped here, and the
 * socket of the previous account is closed.
 */
import { disconnectSocket } from '../../services/socket';
import { createAccount, deleteAccount, readAccount, sessionEnded } from './slices/accountSlice';
import { clearWorkerCredentials } from '../farmerWorkers/workerCredentials';

/** True for every action that changes who is signed in. */
export const isAccountChange = (action) =>
  [createAccount, readAccount, deleteAccount, sessionEnded].some((creator) => creator.match(action));

export const createSessionMiddleware = () => () => {
  let session = 0;
  const startedIn = new Map();

  return (next) => (action) => {
    if (isAccountChange(action)) {
      session += 1;
      disconnectSocket();
      clearWorkerCredentials();
    }

    const { requestId, requestStatus } = action.meta || {};
    // Login and register themselves end the old session part-way through.
    const isLogin = /^(auth|verificationSession)\//.test(action.type || '');
    if (requestId && !isLogin) {
      if (requestStatus === 'pending') {
        startedIn.set(requestId, session);
      } else if (startedIn.has(requestId)) {
        const startedSession = startedIn.get(requestId);
        startedIn.delete(requestId);
        if (startedSession !== session) return action;
      }
    }
    return next(action);
  };
};
