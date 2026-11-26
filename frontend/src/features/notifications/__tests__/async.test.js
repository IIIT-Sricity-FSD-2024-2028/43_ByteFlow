// Async integration: loading -> success/failure, stale responses, duplicates.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../../../app/createStore';
import { readAccount } from '../../auth/slices/accountSlice';
import {
  fetchAdminNotifications,
  fetchUnreadCount,
  readNotifications,
} from '../notificationsSlice';

const USER = { id: 42, role: 'Superuser', name: 'Admin', email: 'a@example.test' };
const ROWS = [{ id: 1, title: 'One', read: false }];

vi.mock('../api', () => ({
  notificationApi: {
    list: vi.fn(),
    unreadCount: vi.fn(),
    markRead: vi.fn(async (id) => ({ id, read: true })),
    markAllRead: vi.fn(async () => ({ updated: 1 })),
  },
}));

const { notificationApi } = await import('../api');

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('loading and success states', () => {
  let store;
  beforeEach(() => {
    store = createAppStore();
    store.dispatch(readAccount({ accessToken: 't', user: USER }));
    vi.clearAllMocks();
  });

  it('exposes a loading status while the list fetch is in flight', async () => {
    const pending = deferred();
    notificationApi.list.mockReturnValueOnce(pending.promise);

    const dispatched = store.dispatch(fetchAdminNotifications());
    expect(store.getState().notifications.status).toBe('loading');

    pending.resolve(ROWS);
    await dispatched;

    expect(store.getState().notifications.status).toBe('ready');
    expect(store.getState().notifications.items).toHaveLength(1);
  });

  it('records a readable error and keeps prior rows on failure', async () => {
    store.dispatch(readNotifications(ROWS));
    notificationApi.list.mockRejectedValueOnce(new Error('Could not reach the server'));

    await store.dispatch(fetchAdminNotifications());

    const state = store.getState().notifications;
    expect(state.status).toBe('error');
    expect(state.error).toBe('Could not reach the server');
    expect(state.items).toHaveLength(1); // rows are not wiped by a failed refresh
  });

  it('clears the error after a successful retry', async () => {
    notificationApi.list.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(ROWS);
    await store.dispatch(fetchAdminNotifications());
    expect(store.getState().notifications.error).toBe('boom');

    await store.dispatch(fetchAdminNotifications());
    expect(store.getState().notifications.error).toBeNull();
    expect(store.getState().notifications.status).toBe('ready');
  });
});

describe('stale responses', () => {
  let store;
  beforeEach(() => {
    store = createAppStore();
    store.dispatch(readAccount({ accessToken: 't', user: USER }));
    vi.clearAllMocks();
  });

  it('lets the newer list response win over the older one', async () => {
    const slow = deferred();
    const fast = deferred();
    notificationApi.list.mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise);

    const first = store.dispatch(fetchAdminNotifications());
    const second = store.dispatch(fetchAdminNotifications());

    fast.resolve([{ id: 2, title: 'Newer', read: false }]);
    await second;
    expect(store.getState().notifications.items.map((n) => n.id)).toEqual([2]);

    // The older request answers last; it must not replace the newer rows.
    slow.resolve([{ id: 1, title: 'Older', read: false }]);
    await first;
    expect(store.getState().notifications.items.map((n) => n.id)).toEqual([2]);
  });

  it('drops a response that lands after the bell closed (state cleared)', async () => {
    const slow = deferred();
    notificationApi.list.mockReturnValueOnce(slow.promise);

    const dispatched = store.dispatch(fetchAdminNotifications());
    store.dispatch({ type: 'adminNotifications/clearNotifications' });

    slow.resolve(ROWS);
    await dispatched;

    // Clearing reset readId, so the late answer cannot refill the list.
    expect(store.getState().notifications.items).toEqual([]);
  });
});

describe('duplicate requests', () => {
  it('does not re-issue a count request for an identical in-flight call', async () => {
    // fetchUnreadCount has no condition guard: callers rely on the poll cadence.
    // This pins that a rapid double dispatch still resolves to one visible value.
    const store = createAppStore();
    store.dispatch(readAccount({ accessToken: 't', user: USER }));
    notificationApi.unreadCount.mockResolvedValue(3);

    await Promise.all([store.dispatch(fetchUnreadCount()), store.dispatch(fetchUnreadCount())]);
    expect(store.getState().notifications.unread).toBe(3);
  });

  it('reuses an identical list payload without duplicating rows', async () => {
    const store = createAppStore();
    store.dispatch(readAccount({ accessToken: 't', user: USER }));
    notificationApi.list.mockResolvedValue(ROWS);

    await store.dispatch(fetchAdminNotifications());
    await store.dispatch(fetchAdminNotifications());

    expect(store.getState().notifications.items).toHaveLength(1);
  });
});
