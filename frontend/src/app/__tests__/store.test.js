// Store foundation: composition, isolation, and account-change semantics.
import { describe, expect, it } from 'vitest';
import { createAppStore } from '../createStore';
import { appReducer } from '../rootReducer';
import rootReducer from '../rootReducer';
import { readAccount, sessionEnded } from '../../features/auth/slices/accountSlice';
import { setClockDate } from '../../features/auth/slices/clockSlice';

// The slice keys the app registers. Listed explicitly so adding or removing one
// is a deliberate act rather than an accident.
const EXPECTED_SLICES = [
  'agriCatalog',
  'auth',
  'chat',
  'cropPlanning',
  'currentUser',
  'farmWeather',
  'farmerAttendance',
  'farmerAttendanceLocation',
  'farmerCrops',
  'farmerInspectionRequests',
  'farmerIssues',
  'farmerLeaves',
  'farmerOnboarding',
  'farmerResources',
  'farmerSuggestions',
  'farmerSupervision',
  'farmerUsers',
  'farmerVisitQuota',
  'farmerWarningsPage',
  'farmerWorkerPayments',
  'farmerWorkerRequests',
  'farmerWorkersUi',
  'messages',
  'notifications',
  'operationsAdmin',
  'superAdmin',
  'taskBoard',
  'tasks',
  'technicalAdmin',
  'verificationAdmin',
  'workerWages',
];

const USER = { id: 42, role: 'Farmer', name: 'Test Farmer', email: 'f@example.test' };

describe('store foundation', () => {
  it('initialises every feature slice exactly once', () => {
    const store = createAppStore();
    expect(Object.keys(store.getState()).sort()).toEqual(EXPECTED_SLICES);
  });

  it('builds the store from the shared combined reducer', () => {
    const store = createAppStore();
    expect(appReducer(undefined, { type: '@@INIT' })).toEqual(store.getState());
  });

  it('isolates state between two stores', () => {
    const a = createAppStore();
    const b = createAppStore();
    a.dispatch(setClockDate('2026-01-05'));
    expect(a.getState().auth.clock.testDate).toBe('2026-01-05');
    expect(b.getState().auth.clock.testDate).toBe('');
  });

  it('accepts a preloaded state without dropping other initial state', () => {
    const store = createAppStore({ preloadedState: { auth: { clock: { testDate: '2026-02-02' } } } });
    expect(store.getState().auth.clock.testDate).toBe('2026-02-02');
    expect(store.getState().notifications.items).toEqual([]);
  });

  it('holds serialisable plain data only', () => {
    // Guards against storing sockets, promises, class instances or Dates.
    const state = createAppStore().getState();
    const walk = (node, path) => {
      if (node === null || node === undefined) return;
      const type = typeof node;
      if (type === 'function' || type === 'symbol') throw new Error(`non-serialisable ${type} at ${path}`);
      if (type === 'object') {
        if (node instanceof Promise) throw new Error(`Promise at ${path}`);
        if (node instanceof Date) throw new Error(`Date at ${path}`);
        if (node.constructor && node.constructor !== Object && !Array.isArray(node)) {
          throw new Error(`class instance at ${path}`);
        }
        Object.entries(node).forEach(([key, value]) => walk(value, `${path}.${key}`));
      }
    };
    expect(() => walk(state, '$')).not.toThrow();
  });

  it('keeps the access token out of the store', () => {
    // storage.js owns the token (memoryToken); Redux must never carry a secret.
    const store = createAppStore();
    store.dispatch(readAccount({ user: USER }));
    expect(JSON.stringify(store.getState())).not.toMatch(/accessToken/);
  });
});

describe('account change clears user-specific state', () => {
  it('drops feature data but keeps the developer test date', () => {
    const store = createAppStore();
    store.dispatch(setClockDate('2026-03-09'));
    store.dispatch(readAccount({ user: USER }));

    // Seed a slice the way a completed fetch would.
    const seeded = { ...store.getState(), tasks: { ...store.getState().tasks, items: [{ id: 1 }] } };
    const next = rootReducer(seeded, readAccount({ user: { ...USER, id: 43 } }));

    expect(next.tasks.items).toEqual([]);
    expect(next.auth.account.user.id).toBe(43);
    expect(next.auth.clock.testDate).toBe('2026-03-09');
  });

  it('empties the account on logout and keeps the test date', () => {
    const store = createAppStore();
    store.dispatch(setClockDate('2026-03-10'));
    store.dispatch(readAccount({ user: USER }));

    const seeded = { ...store.getState(), farmerIssues: { ...store.getState().farmerIssues, items: [{ id: 9 }] } };
    const next = rootReducer(seeded, sessionEnded());

    expect(next.auth.account.user).toBeNull();
    expect(next.farmerIssues.items).toEqual([]);
    expect(next.auth.clock.testDate).toBe('2026-03-10');
  });

  it('leaves feature slices untouched for a non-account action', () => {
    const store = createAppStore();
    store.dispatch(readAccount({ user: USER }));
    const before = store.getState().farmerCrops;
    store.dispatch({ type: 'notifications/readUnreadCount', payload: 5 });
    expect(store.getState().farmerCrops).toBe(before);
  });
});
