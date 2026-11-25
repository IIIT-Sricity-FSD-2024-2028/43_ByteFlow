import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { cropsApi } from './api';

const initialState = {
  items: [],
  status: 'idle',
  error: null,
  readRequestId: null,
  // Late writes after a session reset must not repopulate the previous farmer's crops.
  activeMutationIds: [],
  mutationStatus: 'idle',
  mutationError: null,
};

const errorMessage = (error, fallback) => error?.message || fallback;
const records = (data) => (Array.isArray(data) ? data : data?.items || data?.data || []);
const idOf = (record) => String(record?.id);

let actions;

export const fetchCrops = createAsyncThunk(
  'farmerCrops/read',
  async (_, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const crops = records(await cropsApi.list());
      if (getState().farmerCrops.readRequestId === requestId) dispatch(actions.read(crops));
      return crops;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to load crops.'));
    }
  },
);

export const createCrop = createAsyncThunk(
  'farmerCrops/create',
  async (body, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const crop = await cropsApi.create(body);
      if (getState().farmerCrops.activeMutationIds.includes(requestId) && crop && typeof crop === 'object') {
        dispatch(actions.create(crop));
      }
      return crop;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to create crop.'));
    }
  },
);

export const updateCrop = createAsyncThunk(
  'farmerCrops/update',
  async ({ id, changes }, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const crop = await cropsApi.update({ id, changes });
      if (getState().farmerCrops.activeMutationIds.includes(requestId)) {
        dispatch(actions.update({ ...changes, ...(crop || {}), id: crop?.id ?? id }));
      }
      return crop;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to update crop.'));
    }
  },
);

export const deleteCrop = createAsyncThunk(
  'farmerCrops/delete',
  async (id, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      await cropsApi.remove(id);
      if (getState().farmerCrops.activeMutationIds.includes(requestId)) dispatch(actions.delete(id));
      return id;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to delete crop.'));
    }
  },
);

const slice = createSlice({
  name: 'farmerCrops',
  initialState,
  reducers: {
    create(state, { payload }) {
      const index = state.items.findIndex((item) => idOf(item) === idOf(payload));
      if (index === -1) state.items.unshift(payload);
      else state.items[index] = payload;
    },
    read(state, { payload }) {
      state.items = records(payload);
    },
    update(state, { payload }) {
      const item = state.items.find((record) => idOf(record) === idOf(payload));
      if (item) Object.assign(item, payload);
    },
    delete(state, { payload: id }) {
      state.items = state.items.filter((item) => idOf(item) !== String(id));
    },
    reset() {
      return initialState;
    },
    clearMutationState(state) {
      if (state.mutationStatus !== 'saving') {
        state.mutationStatus = 'idle';
        state.mutationError = null;
      }
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchCrops.pending, (state, { meta }) => {
        state.readRequestId = meta.requestId;
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchCrops.fulfilled, (state, { meta }) => {
        if (state.readRequestId !== meta.requestId) return;
        state.status = 'ready';
        state.error = null;
      })
      .addCase(fetchCrops.rejected, (state, { meta, payload, error }) => {
        if (state.readRequestId !== meta.requestId) return;
        state.status = 'error';
        state.error = payload || error.message;
      })
      .addCase(createCrop.pending, (state, { meta }) => {
        state.activeMutationIds.push(meta.requestId);
        state.mutationStatus = 'saving';
        state.mutationError = null;
      })
      .addCase(createCrop.fulfilled, (state, { meta }) => {
        if (!state.activeMutationIds.includes(meta.requestId)) return;
        state.activeMutationIds = state.activeMutationIds.filter((id) => id !== meta.requestId);
        state.mutationStatus = 'idle';
      })
      .addCase(createCrop.rejected, (state, { meta, payload, error }) => {
        if (!state.activeMutationIds.includes(meta.requestId)) return;
        state.activeMutationIds = state.activeMutationIds.filter((id) => id !== meta.requestId);
        state.mutationStatus = 'error';
        state.mutationError = payload || error.message;
      })
      .addCase(updateCrop.pending, (state, { meta }) => {
        state.activeMutationIds.push(meta.requestId);
        state.mutationStatus = 'saving';
        state.mutationError = null;
      })
      .addCase(updateCrop.fulfilled, (state, { meta }) => {
        if (!state.activeMutationIds.includes(meta.requestId)) return;
        state.activeMutationIds = state.activeMutationIds.filter((id) => id !== meta.requestId);
        state.mutationStatus = 'idle';
      })
      .addCase(updateCrop.rejected, (state, { meta, payload, error }) => {
        if (!state.activeMutationIds.includes(meta.requestId)) return;
        state.activeMutationIds = state.activeMutationIds.filter((id) => id !== meta.requestId);
        state.mutationStatus = 'error';
        state.mutationError = payload || error.message;
      })
      .addCase(deleteCrop.pending, (state, { meta }) => {
        state.activeMutationIds.push(meta.requestId);
        state.mutationStatus = 'saving';
        state.mutationError = null;
      })
      .addCase(deleteCrop.fulfilled, (state, { meta }) => {
        if (!state.activeMutationIds.includes(meta.requestId)) return;
        state.activeMutationIds = state.activeMutationIds.filter((id) => id !== meta.requestId);
        state.mutationStatus = 'idle';
      })
      .addCase(deleteCrop.rejected, (state, { meta, payload, error }) => {
        if (!state.activeMutationIds.includes(meta.requestId)) return;
        state.activeMutationIds = state.activeMutationIds.filter((id) => id !== meta.requestId);
        state.mutationStatus = 'error';
        state.mutationError = payload || error.message;
      });
  },
});

actions = slice.actions;

export const cropsSlice = {
  ...slice.actions,
  reducer: slice.reducer,
  fetchItems: fetchCrops,
  createItem: createCrop,
  updateItem: updateCrop,
  deleteItem: deleteCrop,
};

export const selectCrops = (state) => state.farmerCrops;
