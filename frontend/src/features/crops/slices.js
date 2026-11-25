import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { cropsApi } from './api';

const initialState = {
  items: [],
  status: 'idle',
  error: null,
  readRequestId: null,
  current: null,
  detailRequestId: null,
  detailStatus: 'idle',
  detailError: null,
  timelinePreview: null,
  timelineRequestId: null,
  timelineStatus: 'idle',
  timelineError: null,
  // Late writes after a session reset must not repopulate the previous farmer's crops.
  activeMutationIds: [],
  requestingTimelineId: null,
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

export const fetchCropById = createAsyncThunk(
  'farmerCrops/readOne',
  async (id, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const crop = await cropsApi.getOne(id);
      if (getState().farmerCrops.detailRequestId === requestId && crop && typeof crop === 'object') {
        dispatch(actions.open(crop));
        dispatch(actions.update(crop));
      }
      return crop;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Could not load crop.'));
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

export const fetchCropTimeline = createAsyncThunk(
  'farmerCrops/readTimeline',
  async (id, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const timeline = await cropsApi.getTimeline(id);
      if (getState().farmerCrops.timelineRequestId === requestId) {
        dispatch(actions.readTimeline(timeline));
      }
      return timeline;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to load timeline.'));
    }
  },
);

export const requestCropTimeline = createAsyncThunk(
  'farmerCrops/requestTimeline',
  async (id, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const crop = await cropsApi.requestTimeline(id);
      if (getState().farmerCrops.activeMutationIds.includes(requestId)) {
        dispatch(actions.update({ ...(crop || {}), id: crop?.id ?? id, timelineStatus: crop?.timelineStatus || 'requested' }));
      }
      return crop;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to send timeline request.'));
    }
  },
);

export const saveCropTimeline = createAsyncThunk(
  'farmerCrops/saveTimeline',
  async ({ id, timeline }, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const crop = await cropsApi.saveTimeline({ id, timeline });
      if (getState().farmerCrops.activeMutationIds.includes(requestId) && crop && typeof crop === 'object') {
        dispatch(actions.update(crop));
      }
      return crop;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to save timeline. Please try again.'));
    }
  },
);

export const confirmCropTimeline = createAsyncThunk(
  'farmerCrops/confirmTimeline',
  async ({ id, timeline }, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const crop = await cropsApi.confirmTimeline({ id, timeline });
      if (getState().farmerCrops.activeMutationIds.includes(requestId) && crop && typeof crop === 'object') {
        dispatch(actions.update(crop));
      }
      return crop;
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to confirm timeline. Please try again.'));
    }
  },
);

const isMutationThunk = (type, status) =>
  [
    'farmerCrops/create',
    'farmerCrops/update',
    'farmerCrops/delete',
    'farmerCrops/requestTimeline',
    'farmerCrops/saveTimeline',
    'farmerCrops/confirmTimeline',
  ].some((prefix) => type === `${prefix}/${status}`);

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
      if (state.current && idOf(state.current) === idOf(payload)) {
        Object.assign(state.current, payload);
      }
    },
    delete(state, { payload: id }) {
      state.items = state.items.filter((item) => idOf(item) !== String(id));
      if (state.current && idOf(state.current) === String(id)) state.current = null;
      if (state.timelinePreview && String(state.timelinePreview.cropId) === String(id)) state.timelinePreview = null;
    },
    open(state, { payload }) {
      state.current = payload;
    },
    readTimeline(state, { payload }) {
      state.timelinePreview = payload || null;
    },
    clearDetail(state) {
      state.current = null;
      state.detailRequestId = null;
      state.detailStatus = 'idle';
      state.detailError = null;
    },
    clearTimeline(state) {
      state.timelinePreview = null;
      state.timelineRequestId = null;
      state.timelineStatus = 'idle';
      state.timelineError = null;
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
      .addCase(fetchCropById.pending, (state, { meta }) => {
        state.detailRequestId = meta.requestId;
        state.detailStatus = 'loading';
        state.detailError = null;
      })
      .addCase(fetchCropById.fulfilled, (state, { meta }) => {
        if (state.detailRequestId !== meta.requestId) return;
        state.detailStatus = 'ready';
        state.detailError = null;
      })
      .addCase(fetchCropById.rejected, (state, { meta, payload, error }) => {
        if (state.detailRequestId !== meta.requestId) return;
        state.detailStatus = 'error';
        state.detailError = payload || error.message;
      })
      .addCase(fetchCropTimeline.pending, (state, { meta }) => {
        state.timelineRequestId = meta.requestId;
        state.timelineStatus = 'loading';
        state.timelineError = null;
      })
      .addCase(fetchCropTimeline.fulfilled, (state, { meta }) => {
        if (state.timelineRequestId !== meta.requestId) return;
        state.timelineStatus = 'ready';
        state.timelineError = null;
      })
      .addCase(fetchCropTimeline.rejected, (state, { meta, payload, error }) => {
        if (state.timelineRequestId !== meta.requestId) return;
        state.timelineStatus = 'error';
        state.timelineError = payload || error.message;
      })
      .addCase(requestCropTimeline.pending, (state, { meta }) => {
        state.requestingTimelineId = meta.arg;
      })
      .addCase(requestCropTimeline.fulfilled, (state) => {
        state.requestingTimelineId = null;
      })
      .addCase(requestCropTimeline.rejected, (state) => {
        state.requestingTimelineId = null;
      })
      .addMatcher(
        (action) => isMutationThunk(action.type, 'pending'),
        (state, { meta }) => {
          state.activeMutationIds.push(meta.requestId);
          state.mutationStatus = 'saving';
          state.mutationError = null;
        },
      )
      .addMatcher(
        (action) => isMutationThunk(action.type, 'fulfilled'),
        (state, { meta }) => {
          if (!state.activeMutationIds.includes(meta.requestId)) return;
          state.activeMutationIds = state.activeMutationIds.filter((id) => id !== meta.requestId);
          state.mutationStatus = 'idle';
        },
      )
      .addMatcher(
        (action) => isMutationThunk(action.type, 'rejected'),
        (state, { meta, payload, error }) => {
          if (!state.activeMutationIds.includes(meta.requestId)) return;
          state.activeMutationIds = state.activeMutationIds.filter((id) => id !== meta.requestId);
          state.mutationStatus = 'error';
          state.mutationError = payload || error.message;
        },
      );
  },
});

actions = slice.actions;

export const cropsSlice = {
  ...slice.actions,
  reducer: slice.reducer,
  fetchItems: fetchCrops,
  fetchOne: fetchCropById,
  createItem: createCrop,
  updateItem: updateCrop,
  deleteItem: deleteCrop,
  fetchTimeline: fetchCropTimeline,
  requestTimeline: requestCropTimeline,
  saveTimeline: saveCropTimeline,
  confirmTimeline: confirmCropTimeline,
};

export const selectCrops = (state) => state.farmerCrops;
