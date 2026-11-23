// Repository: TechnicalError
// The server records errors itself; the admin reads them, resolves or reopens them and adds notes.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { errorApi } from '../api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../../shared/crudReducers';
import { addReadCases, createReadThunk, createWriteThunk, listState } from '../../shared/thunkHelpers';
import { addClearCases, errorClosed } from '../lifecycle';

export const fetchErrors = createReadThunk(
  'technicalErrors/fetchAll',
  (state) => state.technicalAdmin.errors,
  errorApi.list,
  (data) => [readErrors(data)],
);

export const fetchError = createAsyncThunk(
  'technicalErrors/fetchOne',
  async (id, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const data = await errorApi.get(id);
      if (getState().technicalAdmin.errors.detailId === requestId) dispatch(openError(data));
      return undefined;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
);

export const setErrorStatus = createWriteThunk(
  'technicalErrors/setStatus',
  errorApi.setStatus, // { id, status: 'OPEN' | 'RESOLVED' }
  (data) => [updateError(data)],
);

export const addErrorNote = createWriteThunk(
  'technicalErrors/addNote',
  errorApi.addNote, // { id, note, addedBy }
  (data) => [updateError(data)],
);

const initialState = { ...listState, current: null, detailId: null };

const errorsSlice = createSlice({
  name: 'technicalErrors',
  initialState,
  reducers: {
    createError: createRecord(),
    readErrors: readRecords(),
    updateError: updateRecord(),
    deleteError: deleteRecord(),

    openError(state, { payload }) {
      state.current = payload;
    },
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['dashboard', 'errors']);
    addReadCases(builder, fetchErrors);
    builder
      .addCase(fetchError.pending, (state, { meta }) => {
        state.detailId = meta.requestId;
      })
      .addCase(errorClosed, (state) => {
        state.current = null;
        state.detailId = null;
      });
  },
});

export const { createError, readErrors, updateError, deleteError, openError } = errorsSlice.actions;
export default errorsSlice.reducer;
