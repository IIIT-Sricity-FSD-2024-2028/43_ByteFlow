// Authentication state: login, session restore, logout cleanup, role change.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../../../app/createStore';
import {
  createAccount,
  deleteAccount,
  readAccount,
  sessionEnded,
  updateAccount,
} from '../slices/accountSlice';
import { selectAccount } from '../selectors';
import { isAccountChange } from '../sessionMiddleware';

const FARMER = { id: 42, role: 'Farmer', name: 'Test Farmer', email: 'f@example.test', status: 'active' };
const SUPERVISOR = { id: 77, role: 'Supervisor', name: 'Test Supervisor', email: 's@example.test', status: 'active' };

// The token is deliberately NOT part of the store (storage.js holds it), so
// signing in here only concerns the user record.
const signIn = (store, user) => store.dispatch(readAccount({ user }));

describe('auth account slice', () => {
  let store;
  beforeEach(() => {
    store = createAppStore();
  });

  it('starts signed out with no user', () => {
    expect(selectAccount(store.getState()).user).toBeNull();
  });

  it('stores the user on login', () => {
    signIn(store, FARMER);
    expect(selectAccount(store.getState()).user).toMatchObject({ id: 42, role: 'Farmer' });
  });

  it('never puts the access token in Redux state', () => {
    // Regression guard: the token used to live in account.token and therefore
    // in DevTools. storage.js owns it now.
    signIn(store, FARMER);
    expect(selectAccount(store.getState())).not.toHaveProperty('token');
    const serialised = JSON.stringify(store.getState().auth);
    expect(serialised).not.toMatch(/accessToken|"token"/);
  });

  it('replaces the whole session when a different role signs in', () => {
    signIn(store, FARMER);
    signIn(store, SUPERVISOR);
    const account = selectAccount(store.getState());
    expect(account.user.role).toBe('Supervisor');
    expect(account.user.id).toBe(77);
  });

  it('merges a profile update without disturbing the role', () => {
    signIn(store, FARMER);
    store.dispatch(updateAccount({ name: 'Renamed Farmer' }));
    const account = selectAccount(store.getState());
    expect(account.user.name).toBe('Renamed Farmer');
    expect(account.user.role).toBe('Farmer');
  });

  it('ignores a profile update when signed out', () => {
    expect(() => store.dispatch(updateAccount({ name: 'Ghost' }))).not.toThrow();
    expect(selectAccount(store.getState()).user).toBeNull();
  });

  it('clears the user on logout', () => {
    signIn(store, FARMER);
    store.dispatch(sessionEnded());
    expect(selectAccount(store.getState()).user).toBeNull();
  });

  it('clears the user on account deletion', () => {
    signIn(store, FARMER);
    store.dispatch(deleteAccount());
    expect(selectAccount(store.getState()).user).toBeNull();
  });

  it('never stores a password field with a value', () => {
    signIn(store, FARMER);
    const secrets = [];
    const walk = (node, path) => {
      if (!node || typeof node !== 'object') return;
      Object.entries(node).forEach(([key, value]) => {
        if (/pass(word|code)?$/i.test(key) && value !== '' && value !== null && value !== undefined) {
          secrets.push(`${path}.${key}`);
        }
        walk(value, `${path}.${key}`);
      });
    };
    walk(store.getState().auth, 'auth');
    // Slice *names* like passwordReset are fine; a populated credential field is not.
    expect(secrets).toEqual([]);
  });
});

describe('account-change detection', () => {
  it('treats login, register, delete and logout as account changes', () => {
    expect(isAccountChange(readAccount({ user: FARMER }))).toBe(true);
    expect(isAccountChange(createAccount({ user: FARMER }))).toBe(true);
    expect(isAccountChange(deleteAccount())).toBe(true);
    expect(isAccountChange(sessionEnded())).toBe(true);
  });

  it('does not treat a profile update or a page action as an account change', () => {
    expect(isAccountChange(updateAccount({ name: 'x' }))).toBe(false);
    expect(isAccountChange({ type: 'farmerTasks/read' })).toBe(false);
  });
});

describe('stale results after logout', () => {
  it('drops a thunk that started under the previous session', async () => {
    const store = createAppStore();
    signIn(store, FARMER);

    // Simulate a read that started, then a logout before it resolved.
    const started = { type: 'farmerTasks/read/pending', meta: { requestId: 'req-1', requestStatus: 'pending' } };
    store.dispatch(started);
    store.dispatch(sessionEnded());

    const fulfilled = {
      type: 'farmerTasks/read/fulfilled',
      meta: { requestId: 'req-1', requestStatus: 'fulfilled' },
      payload: [{ id: 1 }],
    };
    const seen = [];
    store.subscribe(() => seen.push(store.getState().tasks));
    store.dispatch(fulfilled);

    // The session middleware swallowed it: no state change at all.
    expect(seen).toHaveLength(0);
    expect(store.getState().tasks.items).toEqual([]);
  });

  it('lets a result through when the session did not change', () => {
    const store = createAppStore();
    signIn(store, FARMER);
    store.dispatch({ type: 'x/pending', meta: { requestId: 'req-2', requestStatus: 'pending' } });

    const seen = [];
    store.subscribe(() => seen.push(1));
    store.dispatch({ type: 'x/fulfilled', meta: { requestId: 'req-2', requestStatus: 'fulfilled' } });
    expect(seen).toHaveLength(1);
  });
});

describe('session middleware socket teardown', () => {
  it('disconnects the socket on logout without throwing', async () => {
    const socket = await import('../../../services/socket');
    const spy = vi.spyOn(socket, 'disconnectSocket').mockImplementation(() => {});
    const store = createAppStore();
    signIn(store, FARMER);
    store.dispatch(sessionEnded());
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
