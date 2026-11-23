// Platform counts calculated by the server (not a table): one object, read only.
import { createSlice } from '@reduxjs/toolkit';
import { overviewApi } from '../api';
import { addReadCases, createReadThunk } from '../../shared/thunkHelpers';
import { addClearCases } from '../lifecycle';

export const fetchOverview = createReadThunk('superOverview/fetch', (state) => state.superAdmin.overview, overviewApi.get, (data) => [
  readOverview(data),
]);

const initialState = { data: null, status: 'idle', error: null, readId: null, refreshing: false, lastUpdated: null };

const overviewSlice = createSlice({
  name: 'superOverview',
  initialState,
  reducers: {
    readOverview(state, { payload }) {
      state.data = payload || {};
    },
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['dashboard', 'escalations']);
    addReadCases(builder, fetchOverview);
  },
});

export const { readOverview } = overviewSlice.actions;
export default overviewSlice.reducer;
