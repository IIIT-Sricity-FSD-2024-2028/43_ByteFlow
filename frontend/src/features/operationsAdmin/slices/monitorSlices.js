// Overview counts and System Health are calculated by the server, not stored in
// tables: read-only slices that hold one object each.
import { createSlice } from '@reduxjs/toolkit';
import { monitorApi } from '../api';
import { addReadCases, createReadThunk } from '../../shared/thunkHelpers';
import { addClearCases } from '../lifecycle';

const readState = { data: null, status: 'idle', error: null, readId: null, refreshing: false, lastUpdated: null };

function createMonitorSlice(name, callApi, sections) {
  const actions = {};
  const fetch = createReadThunk(`ops_${name}/fetch`, (state) => state.operationsAdmin[name], callApi, (data) => [
    actions.read(data),
  ]);
  const slice = createSlice({
    name: `ops_${name}`,
    initialState: readState,
    reducers: {
      read(state, { payload }) {
        state.data = payload || {};
      },
    },
    extraReducers(builder) {
      addClearCases(builder, readState, sections);
      addReadCases(builder, fetch);
    },
  });
  Object.assign(actions, slice.actions);
  return { fetch, reducer: slice.reducer };
}

export const overview = createMonitorSlice('overview', monitorApi.overview, ['overview']);
export const health = createMonitorSlice('health', monitorApi.health, ['system-health']);
