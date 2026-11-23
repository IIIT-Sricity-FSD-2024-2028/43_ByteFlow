// Repository: SupervisorVerification
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { verificationApi } from '../api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../../shared/crudReducers';
import { addClearCases } from '../lifecycle';
import { addReadCases, createReadThunk, createWriteThunk, listState } from '../../shared/thunkHelpers';

export const fetchVerifications = createReadThunk(
  'verifications/fetchAll',
  (state) => state.verificationAdmin.verifications,
  verificationApi.list,
  (data) => [readVerifications(data)],
);

export const fetchVerificationDashboard = createReadThunk(
  'verifications/fetchDashboard',
  (state) => state.verificationAdmin.verifications,
  () => Promise.all([verificationApi.stats(), verificationApi.list()]),
  ([stats, list]) => [readVerifications(list), readVerificationStats(stats)],
);

export const fetchVerification = createAsyncThunk(
  'verifications/fetchOne',
  async (id, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const data = await verificationApi.get(id);
      if (getState().verificationAdmin.verifications.detailId === requestId) dispatch(openVerification(data));
      return undefined;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
);

export const processVerification = createWriteThunk(
  'verifications/process',
  verificationApi.process, // { id, action, rejectionReason?, infoRequestReason? }
  (data) => [updateVerification(data), closeVerification()],
);

const initialState = { ...listState, stats: null, current: null, detailId: null };

const verificationsSlice = createSlice({
  name: 'verifications',
  initialState,
  reducers: {
    createVerification: createRecord(),
    readVerifications: readRecords(),
    updateVerification: updateRecord(),
    deleteVerification: deleteRecord(),

    readVerificationStats(state, { payload }) {
      state.stats = payload;
    },
    openVerification(state, { payload }) {
      state.current = payload;
    },
    closeVerification(state) {
      state.current = null;
      state.detailId = null;
    },
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['dashboard', 'queue']);
    addReadCases(builder, fetchVerifications);
    addReadCases(builder, fetchVerificationDashboard);
    builder.addCase(fetchVerification.pending, (state, { meta }) => {
      state.detailId = meta.requestId;
    });
  },
});

export const {
  createVerification,
  readVerifications,
  updateVerification,
  deleteVerification,
  readVerificationStats,
  openVerification,
  closeVerification,
} = verificationsSlice.actions;
export default verificationsSlice.reducer;
