// Health, API metrics and configuration are computed by the server, not stored in
// tables, so they are not repositories: each slice holds one object and can only be read.
import { createSlice } from '@reduxjs/toolkit';
import { monitorApi } from '../api';
import { addReadCases, createReadThunk } from '../../shared/thunkHelpers';
import { addClearCases } from '../lifecycle';

const readState = { data: null, status: 'idle', error: null, readId: null, refreshing: false, lastUpdated: null };

function createMonitorSlice(name, callApi, sections) {
  let readData;
  const fetch = createReadThunk(
    `${name}/fetch`,
    (state) => state.technicalAdmin[name],
    callApi,
    (data) => [readData(data)],
  );
  const slice = createSlice({
    name,
    initialState: readState,
    reducers: {
      [`read${name[0].toUpperCase()}${name.slice(1)}`](state, { payload }) {
        state.data = payload || {};
      },
    },
    extraReducers(builder) {
      addClearCases(builder, readState, sections);
      addReadCases(builder, fetch);
    },
  });
  [readData] = Object.values(slice.actions);
  return { fetch, reducer: slice.reducer };
}

export const health = createMonitorSlice('health', monitorApi.health, ['dashboard', 'health']);
export const apiMetrics = createMonitorSlice('apiMetrics', monitorApi.apiMetrics, ['dashboard', 'api']);
export const configuration = createMonitorSlice('configuration', monitorApi.configuration, ['config']);
