// Repository: Notification (the bell in the header). Used by every role whose session is in Redux.
// The bell is outside the dashboard, so it clears when the bell unmounts or on logout.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { notificationApi } from './api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../shared/crudReducers';
import { sessionEnded } from '../auth/slices/accountSlice';
import { addReadCases, createReadThunk, createWriteThunk, listState } from '../shared/thunkHelpers';

export const fetchAdminNotifications = createReadThunk(
  'adminNotifications/fetchAll',
  (state) => state.notifications,
  notificationApi.list,
  (data) => [readNotifications(data)],
);

export const fetchUnreadCount = createAsyncThunk(
  'adminNotifications/fetchUnreadCount',
  async (_, { dispatch, getState, requestId }) => {
    const count = await notificationApi.unreadCount();
    if (getState().notifications.countId === requestId) dispatch(readUnreadCount(count));
  },
);

export const readNotification = createWriteThunk(
  'adminNotifications/markRead',
  notificationApi.markRead, // notification id
  (_, id) => [updateNotification({ id, read: true }), unreadDecreased()],
);

export const readAllNotifications = createWriteThunk(
  'adminNotifications/markAllRead',
  notificationApi.markAllRead,
  // createWriteThunk passes getState() itself, so this is the state object.
  (_, __, state) => [
    ...state.notifications.items.map(({ id }) => updateNotification({ id, read: true })),
    readUnreadCount(0),
  ],
);

/**
 * One socket push. Idempotent by notification id, so a poll, a socket delivery
 * and a reconnect cannot render the same row twice or inflate the badge.
 */
export const notificationReceived = createAsyncThunk(
  'adminNotifications/received',
  async (notification, { dispatch, getState, rejectWithValue }) => {
    if (!notification || notification.id === undefined || notification.id === null) {
      return rejectWithValue('A pushed notification must carry an id.');
    }
    const exists = getState().notifications.items.some(
      (item) => String(item.id) === String(notification.id),
    );
    if (exists) return undefined; // re-delivery of a row already held: no change
    dispatch(createNotification(notification));
    if (!notification.read) dispatch(unreadIncreased());
    return undefined;
  },
);

const initialState = { ...listState, unread: 0, countId: null, open: false };

const notificationsSlice = createSlice({
  name: 'adminNotifications',
  initialState,
  reducers: {
    createNotification: createRecord(),
    readNotifications: readRecords(),
    updateNotification: updateRecord(),
    deleteNotification: deleteRecord(),

    readUnreadCount(state, { payload }) {
      state.unread = Math.max(0, Number(payload) || 0);
    },
    unreadDecreased(state) {
      state.unread = Math.max(0, state.unread - 1);
    },
    unreadIncreased(state) {
      state.unread += 1;
    },
    setBellOpen(state, { payload }) {
      state.open = payload;
    },
    clearNotifications: () => initialState,
  },
  extraReducers(builder) {
    addReadCases(builder, fetchAdminNotifications);
    builder
      .addCase(sessionEnded, () => initialState)
      .addCase(fetchUnreadCount.pending, (state, { meta }) => {
        state.countId = meta.requestId;
      });
  },
});

export const {
  createNotification,
  readNotifications,
  updateNotification,
  deleteNotification,
  readUnreadCount,
  unreadDecreased,
  unreadIncreased,
  setBellOpen,
  clearNotifications,
} = notificationsSlice.actions;
export default notificationsSlice.reducer;
