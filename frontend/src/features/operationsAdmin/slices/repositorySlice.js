// One factory for the three repository slices: list, open record, four CRUD reducers.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../../shared/crudReducers';
import { addReadCases, createReadThunk, listState } from '../../shared/thunkHelpers';
import { addClearCases, modalClosed } from '../lifecycle';

const items = (data) => (Array.isArray(data) ? data : data?.items || []);

export function createRepositorySlice({ name, key, getOne, sections, extraReducers }) {
  const actions = {};
  const select = (state) => state.operationsAdmin[key];

  const fetchList = createReadThunk(`${name}/fetchAll`, select, (arg = {}) => arg.call(arg.filters), (data) => [
    actions.read(items(data)),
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

  const initialState = { ...listState, totalPages: 1, current: null, detailId: null };
  const slice = createSlice({
    name,
    initialState,
    reducers: {
      create: createRecord(),
      read: readRecords(),
      update: updateRecord(),
      delete: deleteRecord(),
      readPaging(state, { payload }) {
        state.totalPages = payload.totalPages;
      },
      open(state, { payload }) {
        state.current = payload;
      },
    },
    extraReducers(builder) {
      addClearCases(builder, initialState, sections);
      addReadCases(builder, fetchList);
      builder
        .addCase(fetchOne.pending, (state, { meta }) => {
          state.detailId = meta.requestId;
        })
        .addCase(modalClosed, (state) => {
          state.current = null;
          state.detailId = null;
        });
      extraReducers?.(builder);
    },
  });
  Object.assign(actions, slice.actions);
  return { slice, actions, fetchList, fetchOne, reducer: slice.reducer };
}
