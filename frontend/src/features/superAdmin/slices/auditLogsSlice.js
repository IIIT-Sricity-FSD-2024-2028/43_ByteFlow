// Repository: AdminAuditLog. Written by the server on every admin action; read only here.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { auditApi } from '../api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../../shared/crudReducers';
import { addClearCases } from '../lifecycle';

export const PAGE_SIZE = 50;

/** First page (replace) or next page (append). Only the newest request may write. */
export const fetchAuditLogs = createAsyncThunk('superAudit/fetch', async ({ more } = {}, { dispatch, getState, requestId, rejectWithValue }) => {
  const offset = more ? getState().superAdmin.auditLogs.items.length : 0;
  try {
    const { logs, total } = await auditApi.page(offset, PAGE_SIZE);
    if (getState().superAdmin.auditLogs.readId === requestId) {
      dispatch(more ? appendAuditLogs(logs) : readAuditLogs(logs));
      dispatch(setAuditTotal(total));
    }
    return undefined;
  } catch (error) {
    return rejectWithValue(error.message || 'Failed to load audit logs');
  }
});

const initialState = { items: [], total: 0, status: 'idle', error: null, readId: null, loadingMore: false };

const auditLogsSlice = createSlice({
  name: 'superAudit',
  initialState,
  reducers: {
    createAuditLog: createRecord(),
    readAuditLogs: readRecords(),
    updateAuditLog: updateRecord(),
    deleteAuditLog: deleteRecord(),

    appendAuditLogs(state, { payload }) {
      state.items.push(...payload);
    },
    setAuditTotal(state, { payload }) {
      state.total = payload;
    },
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['audit']);
    builder
      .addCase(fetchAuditLogs.pending, (state, { meta }) => {
        state.readId = meta.requestId;
        if (meta.arg?.more) state.loadingMore = true;
        else state.status = 'loading';
      })
      .addCase(fetchAuditLogs.fulfilled, (state, { meta }) => {
        if (state.readId !== meta.requestId) return;
        state.status = 'ready';
        state.error = null;
        state.loadingMore = false;
      })
      .addCase(fetchAuditLogs.rejected, (state, { meta, payload }) => {
        if (state.readId !== meta.requestId) return;
        if (!meta.arg?.more) state.status = 'error';
        state.error = payload;
        state.loadingMore = false;
      });
  },
});

export const { createAuditLog, readAuditLogs, updateAuditLog, deleteAuditLog, appendAuditLogs, setAuditTotal } =
  auditLogsSlice.actions;
export default auditLogsSlice.reducer;
