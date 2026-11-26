// The guarantee that makes logout safe: after an account change, every slice is
// back at its initial state, so no page can render the previous user's data.
//
// This is asserted for the WHOLE store, not one slice, because the protection
// comes from the root reducer reset rather than from per-slice handlers.
import { describe, expect, it } from 'vitest';
import { createAppStore } from '../createStore';
import { appReducer } from '../rootReducer';
import rootReducer from '../rootReducer';
import { readAccount, sessionEnded } from '../../features/auth/slices/accountSlice';

const USER = { id: 42, role: 'Farmer', name: 'Test Farmer', email: 'f@example.test' };

const initialOf = (key) => appReducer(undefined, { type: '@@INIT' })[key];

/** Seed every slice with a distinguishable marker so a leak is visible. */
function seedDirtyState(store) {
  const dirty = {};
  Object.keys(store.getState()).forEach((key) => {
    if (key === 'auth') return; // handled separately: it holds the session itself
    dirty[key] = { ...store.getState()[key], __leak: 'previous-user-data' };
  });
  return dirty;
}

describe('logout cannot leak the previous account', () => {
  it('returns every slice to its initial state after sessionEnded', () => {
    const store = createAppStore();
    store.dispatch(readAccount({ user: USER }));

    const dirty = seedDirtyState(store);
    const seeded = { ...store.getState(), ...dirty };
    const next = rootReducer(seeded, sessionEnded());
    const initial = appReducer(undefined, { type: '@@INIT' });

    const leaks = Object.keys(initial).filter(
      (key) => JSON.stringify(next[key]) !== JSON.stringify(initial[key]),
    );
    expect(leaks).toEqual([]);
  });

  it('returns every slice to its initial state on an account switch', () => {
    const store = createAppStore();
    store.dispatch(readAccount({ user: USER }));

    const dirty = seedDirtyState(store);
    const seeded = { ...store.getState(), ...dirty };
    const next = rootReducer(seeded, readAccount({ user: { ...USER, id: 43 } }));
    const initial = appReducer(undefined, { type: '@@INIT' });

    const leaks = Object.keys(initial)
      .filter((key) => key !== 'auth') // auth carries the new session on purpose
      .filter((key) => JSON.stringify(next[key]) !== JSON.stringify(initial[key]));
    expect(leaks).toEqual([]);
  });

  it('keeps the developer test date across a logout', () => {
    const store = createAppStore();
    const seeded = {
      ...store.getState(),
      auth: { ...store.getState().auth, clock: { testDate: '2026-05-05' } },
    };
    const next = rootReducer(seeded, sessionEnded());
    expect(next.auth.clock.testDate).toBe('2026-05-05');
  });

  it('does NOT clear the store for an unrelated action', () => {
    // The reset must be triggered by account changes only, otherwise every
    // navigation would wipe loaded data.
    const store = createAppStore();
    const seeded = { ...store.getState(), tasks: { ...store.getState().tasks, items: [{ id: 1 }] } };
    const next = rootReducer(seeded, { type: 'tasks/read', payload: [{ id: 1 }] });
    expect(next.tasks.items).toEqual([{ id: 1 }]);
  });
});
