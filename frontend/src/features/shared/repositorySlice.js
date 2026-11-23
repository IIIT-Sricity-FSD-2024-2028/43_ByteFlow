// One factory for repository slices: list, open record, and the four CRUD reducers.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { createRecord, deleteRecord, readRecords, updateRecord } from './crudReducers';
import { addReadCases, createReadThunk, listState } from './thunkHelpers';

const items = (data) => (Array.isArray(data) ? data : data?.items || []);

/**
 * name      action prefix (unique in the whole store)
 * select    (state) => this slice
 * lifecycle { addClearCases, closeAction } of the dashboard that owns the slice
 * sections  sections whose closing clears this slice
 * key       field that identifies a record (default "id")
 */
export function createRepositorySlice({ name, select, getOne, lifecycle, sections, key = 'id', toList = items, reducers = {} }) {
  const actions = {};

  const fetchList = createReadThunk(`${name}/fetchAll`, select, (arg = {}) => arg.call(arg.filters), (data) => [
    actions.read(toList(data)),
    actions.readPaging({ totalPages: data?.totalPages || 1 }),
  ]);

  const fetchOne = createAsyncThunk(`${name}/fetchOne`, async (id, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const data = await getOne(id);
      if (select(getState()).detailId === requestId) dispatch(actions.open(data));
      return undefined;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  });

  const initialState = { ...listState, totalPages: 1, current: null, detailId: null, detailError: null };
  const slice = createSlice({
    name,
    initialState,
    reducers: {
      create: createRecord(key),
      read: readRecords(),
      update: updateRecord(key),
      delete: deleteRecord(key),
      readPaging(state, { payload }) {
        state.totalPages = payload.totalPages;
      },
      open(state, { payload }) {
        state.current = payload;
      },
      ...reducers,
    },
    extraReducers(builder) {
      lifecycle.addClearCases(builder, initialState, sections);
      addReadCases(builder, fetchList);
      builder
        .addCase(fetchOne.pending, (state, { meta }) => {
          state.detailId = meta.requestId;
          state.detailError = null;
        })
        .addCase(fetchOne.rejected, (state, { meta, payload }) => {
          if (state.detailId === meta.requestId) state.detailError = payload || 'Could not load the record.';
        });
      if (lifecycle.closeAction) {
        builder.addCase(lifecycle.closeAction, (state) => {
          state.current = null;
          state.detailId = null;
          state.detailError = null;
        });
      }
    },
  });
  Object.assign(actions, slice.actions);
  return { slice, actions, fetchList, fetchOne, reducer: slice.reducer };
}
