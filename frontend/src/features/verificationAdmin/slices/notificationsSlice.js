// Repository: Notification (the bell in the admin's header)
// The bell is outside the dashboard, so it clears when the bell unmounts or on logout.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { notificationApi } from '../api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../crudReducers';
import { sessionEnded } from '../lifecycle';
import { addReadCases, createReadThunk, createWriteThunk, listState } from '../thunkHelpers';

export const fetchAdminNotifications = createReadThunk(
  'adminNotifications/fetchAll',
  'notifications',
  notificationApi.list,
  (data) => [readNotifications(data)],
);

export const fetchUnreadCount = createAsyncThunk(
  'adminNotifications/fetchUnreadCount',
  async (_, { dispatch, getState, requestId }) => {
    const count = await notificationApi.unreadCount();
    if (getState().verificationAdmin.notifications.countId === requestId) dispatch(readUnreadCount(count));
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
  (_, __, state) => [
    ...state.notifications.items.map(({ id }) => updateNotification({ id, read: true })),
    readUnreadCount(0),
  ],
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
      state.unread = payload;
    },
    unreadDecreased(state) {
      state.unread = Math.max(0, state.unread - 1);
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
  setBellOpen,
  clearNotifications,
} = notificationsSlice.actions;
export default notificationsSlice.reducer;
