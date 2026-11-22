import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { request } from '../../services/apiClient';

const errorMessage = (error, fallback) => error?.message || fallback;

/** One entity slice per dashboard-backed repository, using its existing routes. */
function makeRepositorySlice({ key, basePath, listPath = basePath, updatePath }) {
  const fetchItems = createAsyncThunk(
    `${key}/read`,
    async (args, { rejectWithValue }) => {
      try {
        const path = typeof listPath === 'function' ? listPath(args) : listPath;
        const data = await request(path);
        return Array.isArray(data) ? data : data?.items || data?.data || [];
      } catch (error) {
        return rejectWithValue(errorMessage(error, `Failed to load ${key}.`));
      }
    },
    {
      condition: (_, { getState }) => getState()[key]?.status !== 'loading',
    },
  );
  const createItem = createAsyncThunk(`${key}/create`, async (payload, { rejectWithValue }) => {
    try { return await request(basePath, { method: 'POST', body: payload }); }
    catch (error) { return rejectWithValue(errorMessage(error, `Failed to create ${key} item.`)); }
  });
  const updateItem = createAsyncThunk(`${key}/update`, async ({ id, changes }, { rejectWithValue }) => {
    try {
      const path = typeof updatePath === 'function' ? updatePath(id) : `${basePath}/${id}`;
      return await request(path, { method: 'PUT', body: changes });
    }
    catch (error) { return rejectWithValue(errorMessage(error, `Failed to update ${key} item.`)); }
  });
  const deleteItem = createAsyncThunk(`${key}/delete`, async (id, { rejectWithValue }) => {
    try {
      await request(`${basePath}/${id}`, { method: 'DELETE' });
      return id;
    } catch (error) { return rejectWithValue(errorMessage(error, `Failed to delete ${key} item.`)); }
  });

  const initialState = { items: [], status: 'idle', error: null, mutationStatus: 'idle', mutationError: null };
  const slice = createSlice({
    name: key,
    initialState,
    reducers: {
      reset(state) { Object.assign(state, initialState); },
      clearMutationState(state) {
        if (state.mutationStatus !== 'saving') {
          state.mutationStatus = 'idle';
          state.mutationError = null;
        }
      },
    },
    extraReducers: (builder) => {
      builder
        .addCase(fetchItems.pending, (state) => { state.status = 'loading'; state.error = null; })
        .addCase(fetchItems.fulfilled, (state, action) => { state.status = 'ready'; state.items = action.payload; })
        .addCase(fetchItems.rejected, (state, action) => { state.status = 'error'; state.error = action.payload || action.error.message; })
        .addCase(createItem.pending, (state) => { state.mutationStatus = 'saving'; state.mutationError = null; })
        .addCase(createItem.fulfilled, (state, action) => {
          state.mutationStatus = 'idle';
          if (action.payload && typeof action.payload === 'object') state.items.unshift(action.payload);
        })
        .addCase(createItem.rejected, (state, action) => { state.mutationStatus = 'error'; state.mutationError = action.payload || action.error.message; })
        .addCase(updateItem.pending, (state) => { state.mutationStatus = 'saving'; state.mutationError = null; })
        .addCase(updateItem.fulfilled, (state, action) => {
          state.mutationStatus = 'idle';
          const updated = action.payload;
          const id = updated?.id ?? action.meta.arg.id;
          const index = state.items.findIndex((item) => String(item.id) === String(id));
          if (index >= 0) state.items[index] = { ...state.items[index], ...action.meta.arg.changes, ...(updated || {}) };
        })
        .addCase(updateItem.rejected, (state, action) => { state.mutationStatus = 'error'; state.mutationError = action.payload || action.error.message; })
        .addCase(deleteItem.pending, (state) => { state.mutationStatus = 'saving'; state.mutationError = null; })
        .addCase(deleteItem.fulfilled, (state, action) => {
          state.mutationStatus = 'idle';
          state.items = state.items.filter((item) => String(item.id) !== String(action.payload));
        })
        .addCase(deleteItem.rejected, (state, action) => { state.mutationStatus = 'error'; state.mutationError = action.payload || action.error.message; });
    },
  });
  return {
    reducer: slice.reducer,
    reset: slice.actions.reset,
    clearMutationState: slice.actions.clearMutationState,
    fetchItems,
    createItem,
    updateItem,
    deleteItem,
  };
}

export const cropsSlice = makeRepositorySlice({ key: 'farmerCrops', basePath: '/crops' });
export const tasksSlice = makeRepositorySlice({ key: 'farmerTasks', basePath: '/tasks' });
export const usersSlice = makeRepositorySlice({ key: 'farmerUsers', basePath: '/users' });
export const issuesSlice = makeRepositorySlice({ key: 'farmerIssues', basePath: '/issues' });
export const resourcesSlice = makeRepositorySlice({ key: 'farmerResources', basePath: '/resources' });
export const suggestionsSlice = makeRepositorySlice({
  key: 'farmerSuggestions',
  basePath: '/suggestions',
  listPath: ({ farmerId }) => `/suggestions/farmer/${farmerId}`,
});
export const inspectionRequestsSlice = makeRepositorySlice({
  key: 'farmerInspectionRequests',
  basePath: '/inspections/requests',
  listPath: '/inspections/requests/all',
  // Request responses are supervisor-only; the backend enforces that role.
  updatePath: (id) => `/inspections/requests/${id}/respond`,
});

export const fetchSupervisionStatus = createAsyncThunk(
  'farmerSupervision/read',
  async (_, { rejectWithValue }) => {
    try { return await request('/supervisions/my-status'); }
    catch (error) { return rejectWithValue(errorMessage(error, 'Failed to load supervision status.')); }
  },
);

const supervisionSlice = createSlice({
  name: 'farmerSupervision',
  initialState: { status: null, requestStatus: 'idle', error: null },
  reducers: { reset(state) { state.status = null; state.requestStatus = 'idle'; state.error = null; } },
  extraReducers: (builder) => builder
    .addCase(fetchSupervisionStatus.pending, (state) => { state.requestStatus = 'loading'; state.error = null; })
    .addCase(fetchSupervisionStatus.fulfilled, (state, action) => { state.status = action.payload; state.requestStatus = 'ready'; })
    .addCase(fetchSupervisionStatus.rejected, (state, action) => {
      state.status = { state: 'no_supervisor', locked: false, message: 'Choose a verified supervisor and plan to activate FarmOps features.' };
      state.requestStatus = 'error';
      state.error = action.payload || action.error.message;
    }),
});

export const supervisionStatusSlice = {
  reducer: supervisionSlice.reducer,
  reset: supervisionSlice.actions.reset,
};

export const fetchCurrentUser = createAsyncThunk(
  'farmerCurrentUser/read',
  async (_, { rejectWithValue }) => {
    try { return await request('/auth/me'); }
    catch (error) { return rejectWithValue(errorMessage(error, 'Failed to load current user.')); }
  },
);

export const fetchFarmerProfileStatus = createAsyncThunk(
  'farmerOnboarding/read',
  async (_, { rejectWithValue }) => {
    try { return await request('/onboarding/status'); }
    catch (error) { return rejectWithValue(errorMessage(error, 'Failed to load farmer onboarding status.')); }
  },
  {
    condition: (_, { getState }) => getState().farmerOnboarding?.requestStatus !== 'loading',
  },
);

const farmerOnboardingInternal = createSlice({
  name: 'farmerOnboarding',
  initialState: { status: null, requestStatus: 'idle', error: null },
  reducers: {
    reset(state) {
      state.status = null;
      state.requestStatus = 'idle';
      state.error = null;
    },
  },
  extraReducers: (builder) => builder
    .addCase(fetchFarmerProfileStatus.pending, (state) => {
      state.requestStatus = 'loading';
      state.error = null;
    })
    .addCase(fetchFarmerProfileStatus.fulfilled, (state, action) => {
      state.status = action.payload;
      state.requestStatus = 'ready';
    })
    .addCase(fetchFarmerProfileStatus.rejected, (state, action) => {
      state.requestStatus = 'error';
      state.error = action.payload || action.error.message;
    }),
});

export const farmerOnboardingSlice = {
  reducer: farmerOnboardingInternal.reducer,
  reset: farmerOnboardingInternal.actions.reset,
};

const currentUserSliceInternal = createSlice({
  name: 'farmerCurrentUser',
  initialState: { user: null, status: 'idle', error: null },
  reducers: {
    reset(state) { state.user = null; state.status = 'idle'; state.error = null; },
    setUser(state, action) { state.user = action.payload; state.status = 'ready'; },
  },
  extraReducers: (builder) => builder
    .addCase(fetchCurrentUser.pending, (state) => { state.status = 'loading'; state.error = null; })
    .addCase(fetchCurrentUser.fulfilled, (state, action) => { state.status = 'ready'; state.user = action.payload; })
    .addCase(fetchCurrentUser.rejected, (state, action) => { state.status = 'error'; state.error = action.payload || action.error.message; }),
});

export const currentUserSlice = {
  reducer: currentUserSliceInternal.reducer,
  reset: currentUserSliceInternal.actions.reset,
  fetchCurrentUser,
};

export const warningsPageSliceInternal = createSlice({
  name: 'farmerWarningsPage',
  initialState: {
    completedWarningIds: [],
    activeFilter: null,
  },
  reducers: {
    reset(state) {
      state.completedWarningIds = [];
      state.activeFilter = null;
    },
    resetView(state) {
      state.activeFilter = null;
    },
    toggleCompletedWarning(state, action) {
      const id = action.payload;
      if (state.completedWarningIds.includes(id)) {
        state.completedWarningIds = state.completedWarningIds.filter((x) => x !== id);
      } else {
        state.completedWarningIds.push(id);
      }
    },
    setActiveFilter(state, action) {
      state.activeFilter = action.payload;
    },
  },
});

export const warningsPageSlice = {
  reducer: warningsPageSliceInternal.reducer,
  reset: warningsPageSliceInternal.actions.reset,
  resetView: warningsPageSliceInternal.actions.resetView,
  toggleCompletedWarning: warningsPageSliceInternal.actions.toggleCompletedWarning,
  setActiveFilter: warningsPageSliceInternal.actions.setActiveFilter,
};

export const resetFarmerWarnings = () => (dispatch) => {
  dispatch(warningsPageSlice.reset());
};

export const resetFarmerDashboard = () => (dispatch) => {
  [cropsSlice, tasksSlice, usersSlice, issuesSlice, resourcesSlice, suggestionsSlice, inspectionRequestsSlice, currentUserSlice]
    .forEach((slice) => dispatch(slice.reset()));
  dispatch(supervisionStatusSlice.reset());
  dispatch(farmerOnboardingSlice.reset());
  dispatch(warningsPageSlice.reset());
};
