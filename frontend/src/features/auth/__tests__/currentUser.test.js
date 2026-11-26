// The signed-in user and the /auth/me hydration contract.
//
// state.currentUser holds the hydrated profile; state.auth.account.user mirrors
// it for the session. These tests pin the guarantees the app relies on across
// both, plus the rule that the access token never enters Redux.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../../../app/createStore';
import { readAccount, sessionEnded, updateAccount } from '../slices/accountSlice';
import { fetchCurrentUser, updateCurrentUserFarmerProfile } from '../../farmerDashboard/farmerDashboardSlices';
import {
  selectIsAuthenticated,
  selectRoleFacts,
  selectSessionUser,
  selectUser,
  selectUserId,
} from '../selectors';

const USER = { id: 42, role: 'Farmer', name: 'Test Farmer', email: 'f@example.test' };

// apiClient.request is the only I/O these thunks do.
vi.mock('../../../services/apiClient', () => ({
  request: vi.fn(),
  login: vi.fn(),
  upload: vi.fn(),
  fetchBlob: vi.fn(),
  API_BASE: '/api',
  api: { updateMyProfile: vi.fn() },
}));
// Spread the real module rather than enumerating it: upstream keeps adding
// endpoints, and a hand-written mock breaks on every addition.
vi.mock('../../../services/endpoints', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    updateUser: vi.fn(async () => ({})),
    createUser: vi.fn(async () => ({})),
    deleteUser: vi.fn(async () => ({})),
    getUsersByRole: vi.fn(async () => []),
    unassignWorker: vi.fn(async () => ({})),
  };
});
vi.mock('../../../services/storage', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, getSession: () => ({ userId: 42, token: 'token-a', role: 'Farmer' }) };
});

const { request } = await import('../../../services/apiClient');

describe('the signed-in user', () => {
  let store;
  beforeEach(() => {
    store = createAppStore();
    store.dispatch(readAccount({ user: USER }));
    request.mockReset();
  });

  it('is readable from the session copy immediately after login', () => {
    expect(selectSessionUser(store.getState())).toEqual(USER);
    expect(selectUserId(store.getState())).toBe(42);
  });

  it('falls back to the session copy before hydration lands', () => {
    // No /auth/me yet: the account copy must still answer.
    expect(selectUser(store.getState())).toEqual(USER);
  });

  it('never exposes the access token through Redux', () => {
    // storage.js owns the token (memoryToken); Redux must not carry a secret.
    expect(JSON.stringify(store.getState())).not.toMatch(/accessToken/);
  });

  it('exposes auth status from user presence', () => {
    expect(selectIsAuthenticated(store.getState())).toBe(true);
    store.dispatch(sessionEnded());
    expect(selectIsAuthenticated(store.getState())).toBe(false);
    expect(selectUser(store.getState())).toBeNull();
  });

  it('merges /auth/me into the hydrated profile', async () => {
    const fresh = { ...USER, name: 'Hydrated Name', farmerProfile: { villageTown: 'Kolar' } };
    request.mockResolvedValueOnce(fresh);

    await store.dispatch(fetchCurrentUser());

    expect(selectUser(store.getState())).toMatchObject({ name: 'Hydrated Name' });
    expect(store.getState().currentUser.status).toBe('ready');
  });

  it('drops a /auth/me answer for a different account', async () => {
    // The tab switched users while the request was in flight.
    request.mockResolvedValueOnce({ ...USER, id: 99, name: 'Another User' });
    const result = await store.dispatch(fetchCurrentUser());

    expect(result.type).toMatch(/rejected$/);
    expect(store.getState().currentUser.user).toBeNull();
  });

  it('runs only one profile hydration at a time', async () => {
    request.mockResolvedValue({ ...USER, name: 'Hydrated' });
    await Promise.all([store.dispatch(fetchCurrentUser()), store.dispatch(fetchCurrentUser())]);
    // The condition guard makes the second call a no-op.
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('records a farmer-profile save as idle after it succeeds', async () => {
    // The fulfilled handler only applies to the already-hydrated user, which is
    // the real order: the settings page waits for status === 'ready' first.
    request.mockResolvedValueOnce(USER);
    await store.dispatch(fetchCurrentUser());
    expect(store.getState().currentUser.status).toBe('ready');

    request.mockResolvedValueOnce({ ...USER, farmerProfile: { villageTown: 'Kolar' } });
    await store.dispatch(updateCurrentUserFarmerProfile({ id: 42, profile: { villageTown: 'Kolar' } }));

    expect(store.getState().currentUser.mutationStatus).toBe('idle');
    expect(store.getState().currentUser.user.farmerProfile).toEqual({ villageTown: 'Kolar' });
  });

  it('ignores a profile save that lands before hydration for that user', async () => {
    // Pins the guard: no hydrated user means the fulfilled result is dropped,
    // so a stale save cannot overwrite another account's profile.
    request.mockResolvedValueOnce({ ...USER, name: 'Wrong' });
    await store.dispatch(updateCurrentUserFarmerProfile({ id: 42, profile: {} }));
    expect(store.getState().currentUser.user).toBeNull();
  });

  it('a profile update on the account does not disturb the role', () => {
    store.dispatch(updateAccount({ name: 'Renamed' }));
    expect(selectSessionUser(store.getState())).toMatchObject({ name: 'Renamed', role: 'Farmer' });
  });
});

describe('role-derived selector', () => {
  it('returns stable output for the same role', () => {
    const store = createAppStore();
    store.dispatch(readAccount({ user: USER }));
    const first = selectRoleFacts(store.getState());
    store.dispatch(updateAccount({ name: 'Renamed' }));
    // Same role -> memoised object, so consumers do not re-render for a name change.
    expect(selectRoleFacts(store.getState())).toBe(first);
  });

  it('flags the farmer role', () => {
    const store = createAppStore();
    store.dispatch(readAccount({ user: USER }));
    expect(selectRoleFacts(store.getState())).toMatchObject({ isFarmer: true, isWorker: false });
  });
});
