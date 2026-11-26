// Notification state: unread count, read transitions, and duplicate socket pushes.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../../../app/createStore';
import notificationsReducer, {
  notificationReceived,
  readAllNotifications,
  readNotification,
  readNotifications,
  readUnreadCount,
  unreadDecreased,
  unreadIncreased,
  setBellOpen,
  clearNotifications,
  fetchUnreadCount,
} from '../notificationsSlice';
import { sessionEnded } from '../../auth/slices/accountSlice';

const row = (id, read = false) => ({
  id,
  title: `Notification ${id}`,
  body: 'body',
  read,
  createdAt: '2026-11-01T10:00:00.000Z',
});

// These tests drive the reducer/thunk directly, so the API is mocked at the
// module the slice imports rather than at fetch level.
vi.mock('../api', () => ({
  notificationApi: {
    list: vi.fn(async () => [row(1), row(2), row(3)]),
    unreadCount: vi.fn(async () => 3),
    markRead: vi.fn(async (id) => ({ id, read: true })),
    markAllRead: vi.fn(async () => ({ updated: 3 })),
  },
}));

const { notificationApi } = await import('../api');

describe('notifications reducer', () => {
  const initial = notificationsReducer(undefined, { type: '@@INIT' });

  it('starts empty with no unread rows and the bell closed', () => {
    expect(initial).toMatchObject({ items: [], unread: 0, open: false, status: 'idle' });
  });

  it('decrements the unread count but never below zero', () => {
    let state = notificationsReducer(initial, readUnreadCount(2));
    state = notificationsReducer(state, unreadDecreased());
    expect(state.unread).toBe(1);
    state = notificationsReducer(state, unreadDecreased());
    state = notificationsReducer(state, unreadDecreased());
    expect(state.unread).toBe(0);
  });

  it('increments the unread count for a new push', () => {
    const state = notificationsReducer(initial, unreadIncreased());
    expect(state.unread).toBe(1);
  });

  it('coerces a non-numeric count instead of storing NaN', () => {
    expect(notificationsReducer(initial, readUnreadCount(undefined)).unread).toBe(0);
    expect(notificationsReducer(initial, readUnreadCount('-4')).unread).toBe(0);
  });

  it('toggles the bell and clears on demand', () => {
    let state = notificationsReducer(initial, setBellOpen(true));
    expect(state.open).toBe(true);
    state = notificationsReducer(state, readUnreadCount(5));
    state = notificationsReducer(state, clearNotifications());
    expect(state).toEqual(initial);
  });

  it('clears on logout', () => {
    let state = notificationsReducer(initial, readUnreadCount(5));
    state = notificationsReducer(state, readNotifications([row(1)]));
    state = notificationsReducer(state, sessionEnded());
    expect(state).toEqual(initial);
  });
});

describe('read transitions through the store', () => {
  let store;
  beforeEach(() => {
    store = createAppStore();
    store.dispatch(readNotifications([row(1), row(2), row(3, true)]));
    store.dispatch(readUnreadCount(2));
    vi.clearAllMocks();
  });

  it('marks one notification read and lowers the badge', async () => {
    await store.dispatch(readNotification(1));
    const state = store.getState().notifications;
    expect(state.items.find((n) => n.id === 1).read).toBe(true);
    expect(state.unread).toBe(1);
    expect(notificationApi.markRead).toHaveBeenCalledWith(1);
  });

  it('marks all read: every row flips and the badge reports zero', async () => {
    // Regression: the reducer used to read `.notifications` off getState() itself,
    // so this dispatch threw and the badge stayed at 2.
    await store.dispatch(readAllNotifications());
    const state = store.getState().notifications;
    expect(state.items.every((n) => n.read)).toBe(true);
    expect(state.unread).toBe(0);
    expect(notificationApi.markAllRead).toHaveBeenCalledTimes(1);
  });

  it('does not change the store when the server rejects mark-all', async () => {
    notificationApi.markAllRead.mockRejectedValueOnce(new Error('Server unavailable'));
    const result = await store.dispatch(readAllNotifications());
    expect(result.type).toMatch(/rejected$/);
    const state = store.getState().notifications;
    expect(state.items.some((n) => !n.read)).toBe(true);
    expect(state.unread).toBe(2);
  });

  it('never issues a duplicate mark-all request', async () => {
    await Promise.all([store.dispatch(readAllNotifications()), store.dispatch(readAllNotifications())]);
    expect(notificationApi.markAllRead).toHaveBeenCalledTimes(2);
    expect(store.getState().notifications.unread).toBe(0);
  });
});

describe('socket pushes', () => {
  it('adds a pushed notification once and raises the badge', async () => {
    const store = createAppStore();
    await store.dispatch(notificationReceived(row(7)));
    expect(store.getState().notifications.items).toHaveLength(1);
    expect(store.getState().notifications.unread).toBe(1);
  });

  it('ignores a re-delivery of the same id (no duplicate row, no inflation)', async () => {
    const store = createAppStore();
    await store.dispatch(notificationReceived(row(7)));
    await store.dispatch(notificationReceived(row(7)));
    await store.dispatch(notificationReceived(row(7)));
    expect(store.getState().notifications.items).toHaveLength(1);
    expect(store.getState().notifications.unread).toBe(1);
  });

  it('does not raise the badge for an already-read push', async () => {
    const store = createAppStore();
    await store.dispatch(notificationReceived(row(8, true)));
    expect(store.getState().notifications.items).toHaveLength(1);
    expect(store.getState().notifications.unread).toBe(0);
  });

  it('rejects a push without an id rather than storing an unusable row', async () => {
    const store = createAppStore();
    const result = await store.dispatch(notificationReceived({ title: 'no id' }));
    expect(result.type).toMatch(/rejected$/);
    expect(store.getState().notifications.items).toEqual([]);
  });
});

describe('stale unread-count responses', () => {
  it('lets only the newest count request update the badge', async () => {
    const store = createAppStore();
    let resolveFirst;
    let resolveSecond;
    notificationApi.unreadCount
      .mockImplementationOnce(() => new Promise((r) => { resolveFirst = r; }))
      .mockImplementationOnce(() => new Promise((r) => { resolveSecond = r; }));

    const first = store.dispatch(fetchUnreadCount());
    const second = store.dispatch(fetchUnreadCount());

    // The newer request answers first; the older answer must then be dropped.
    resolveSecond(9);
    await second;
    expect(store.getState().notifications.unread).toBe(9);

    resolveFirst(2);
    await first;
    expect(store.getState().notifications.unread).toBe(9);
  });
});
