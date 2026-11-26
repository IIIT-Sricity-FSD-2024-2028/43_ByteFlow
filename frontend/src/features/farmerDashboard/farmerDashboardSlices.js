import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, request } from '../../services/apiClient';
import { createUser, deleteUser, getUsersByRole, unassignWorker as unassignWorkerService, updateUser } from '../../services/endpoints';
import { getSession } from '../../services/storage';
import { cropsSlice } from '../crops/slices';
import { sessionEnded } from '../auth/slices/accountSlice';
import {
  clearWorkerCredentials,
  createWorkerAccount,
  resetWorkerAccountPassword,
} from '../farmerWorkers/workerCredentials';
import { resetFarmerWorkerRepositories } from '../farmerWorkers/repositories';
import {
  respondToTaskAssignment as respondToTaskAssignmentRequest,
  setTaskStatus as setTaskStatusRequest,
  submitForReview as submitTaskForReviewRequest,
} from '../tasks/api';

export { cropsSlice };

const errorMessage = (error, fallback) => error?.message || fallback;

/** One entity slice per dashboard-backed repository, using its existing routes. */
function makeRepositorySlice({
  key,
  basePath,
  listPath = basePath,
  updatePath,
  readService,
  createService,
  updateService,
  deleteService,
  sanitize = (value) => value,
  extraCases,
}) {
  const fetchItems = createAsyncThunk(
    `${key}/read`,
    async (args, { rejectWithValue }) => {
      try {
        const path = typeof listPath === 'function' ? listPath(args) : listPath;
        const data = readService ? await readService(args) : await request(path);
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
    try { return sanitize(createService ? await createService(payload) : await request(basePath, { method: 'POST', body: payload })); }
    catch (error) { return rejectWithValue(errorMessage(error, `Failed to create ${key} item.`)); }
  });
  const updateItem = createAsyncThunk(`${key}/update`, async ({ id, changes }, { rejectWithValue }) => {
    try {
      const path = typeof updatePath === 'function' ? updatePath(id) : `${basePath}/${id}`;
      return sanitize(updateService ? await updateService(id, changes) : await request(path, { method: 'PUT', body: changes }));
    }
    catch (error) { return rejectWithValue(errorMessage(error, `Failed to update ${key} item.`)); }
  });
  const deleteItem = createAsyncThunk(`${key}/delete`, async (id, { rejectWithValue }) => {
    try {
      if (deleteService) await deleteService(id);
      else await request(`${basePath}/${id}`, { method: 'DELETE' });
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
      create(state, { payload }) {
        const index = state.items.findIndex((item) => String(item.id) === String(payload?.id));
        if (index >= 0) state.items[index] = { ...state.items[index], ...payload };
        else state.items.unshift(payload);
      },
      read(state, { payload }) {
        state.items = Array.isArray(payload) ? payload : payload?.items || payload?.data || [];
      },
      update(state, { payload }) {
        const index = state.items.findIndex((item) => String(item.id) === String(payload?.id));
        if (index >= 0) state.items[index] = { ...state.items[index], ...payload };
        else if (payload?.id != null) state.items.unshift(payload);
      },
      delete(state, { payload }) {
        state.items = state.items.filter((item) => String(item.id) !== String(payload));
      },
      mergeItems(state, { payload }) {
        (Array.isArray(payload) ? payload : []).forEach((item) => {
          if (item?.id == null) return;
          const index = state.items.findIndex((entry) => String(entry.id) === String(item.id));
          if (index >= 0) state.items[index] = { ...state.items[index], ...item };
          else state.items.unshift(item);
        });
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
      extraCases?.(builder);
    },
  });
  return {
    reducer: slice.reducer,
    reset: slice.actions.reset,
    clearMutationState: slice.actions.clearMutationState,
    actions: slice.actions,
    fetchItems,
    createItem,
    updateItem,
    deleteItem,
  };
}

const reviewFarmerTask = createAsyncThunk(
  'tasks/review',
  async ({ taskId, decision, reason }, { rejectWithValue }) => {
    try { return await api.reviewTask(taskId, decision, reason); }
    catch (error) { return rejectWithValue(errorMessage(error, 'Could not review the task.')); }
  },
);
const cancelFarmerTask = createAsyncThunk(
  'tasks/cancel',
  async ({ taskId, reason }, { rejectWithValue }) => {
    try { return await api.cancelTask(taskId, reason); }
    catch (error) { return rejectWithValue(errorMessage(error, 'Failed to cancel the task.')); }
  },
);
const updateWorkerTaskStatus = createAsyncThunk(
  'tasks/updateWorkerStatus',
  async ({ taskId, status, progress, startLocation }, { rejectWithValue }) => {
    try {
      return await setTaskStatusRequest(taskId, status, progress, startLocation);
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Could not update the task.'));
    }
  },
);
const respondToWorkerTaskAssignment = createAsyncThunk(
  'tasks/respondToWorkerAssignment',
  async ({ taskId, accepted }, { rejectWithValue }) => {
    try {
      return await respondToTaskAssignmentRequest(taskId, accepted);
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Could not respond to this assignment.'));
    }
  },
);
const submitWorkerTaskForReview = createAsyncThunk(
  'tasks/submitWorkerForReview',
  async ({ taskId, note }, { rejectWithValue }) => {
    try {
      return await submitTaskForReviewRequest(taskId, { note });
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Could not request the inspection.'));
    }
  },
);
const unassignFarmerWorker = createAsyncThunk(
  'farmerUsers/unassignWorker',
  async (workerId, { rejectWithValue }) => {
    try { return await unassignWorkerService(workerId); }
    catch (error) { return rejectWithValue(errorMessage(error, 'Could not unassign this worker.')); }
  },
);

export const tasksSlice = makeRepositorySlice({
  key: 'tasks',
  basePath: '/tasks',
  readService: ({ workerId } = {}) => (
    workerId ? api.getWorkerTasks(workerId) : api.getTasks()
  ),
  createService: (payload) => api.createTask(payload),
  updateService: (id, changes) => api.updateTask(id, changes),
  deleteService: (id) => api.deleteTask(id),
  extraCases: (builder) => {
    const pending = (state) => {
      state.mutationStatus = 'saving';
      state.mutationError = null;
    };
    const fulfilled = (state, action) => {
      state.mutationStatus = 'idle';
      const task = action.payload;
      if (!task?.id) return;
      const index = state.items.findIndex((item) => String(item.id) === String(task.id));
      if (index >= 0) state.items[index] = { ...state.items[index], ...task };
    };
    const rejected = (state, action) => {
      state.mutationStatus = 'error';
      state.mutationError = action.payload || action.error.message;
    };
    const updatedTask = (state, action) => {
      state.mutationStatus = 'idle';
      const task = action.payload;
      if (!task?.id) return;
      const index = state.items.findIndex((item) => String(item.id) === String(task.id));
      if (index >= 0) state.items[index] = { ...state.items[index], ...task };
      else state.items.unshift(task);
    };
    builder
      .addCase(reviewFarmerTask.pending, pending)
      .addCase(reviewFarmerTask.fulfilled, fulfilled)
      .addCase(reviewFarmerTask.rejected, rejected)
      .addCase(cancelFarmerTask.pending, pending)
      .addCase(cancelFarmerTask.fulfilled, fulfilled)
      .addCase(cancelFarmerTask.rejected, rejected)
      .addCase(updateWorkerTaskStatus.pending, pending)
      .addCase(updateWorkerTaskStatus.fulfilled, updatedTask)
      .addCase(updateWorkerTaskStatus.rejected, rejected)
      .addCase(respondToWorkerTaskAssignment.pending, pending)
      .addCase(respondToWorkerTaskAssignment.fulfilled, updatedTask)
      .addCase(respondToWorkerTaskAssignment.rejected, rejected)
      .addCase(submitWorkerTaskForReview.pending, pending)
      .addCase(submitWorkerTaskForReview.fulfilled, updatedTask)
      .addCase(submitWorkerTaskForReview.rejected, rejected);
  },
});
tasksSlice.reviewTask = reviewFarmerTask;
tasksSlice.cancelTask = cancelFarmerTask;
tasksSlice.setWorkerTaskStatus = updateWorkerTaskStatus;
tasksSlice.respondToWorkerAssignment = respondToWorkerTaskAssignment;
tasksSlice.submitWorkerForReview = submitWorkerTaskForReview;
export const usersSlice = makeRepositorySlice({
  key: 'farmerUsers',
  basePath: '/users',
  listPath: '/users/role/Worker',
  readService: () => getUsersByRole('Worker'),
  createService: (payload) => createUser(payload),
  updateService: (id, changes) => updateUser(id, changes),
  deleteService: (id) => deleteUser(id),
  sanitize: (user) => {
    if (!user || typeof user !== 'object') return user;
    const { password, generatedPassword, ...safeUser } = user;
    return safeUser;
  },
  extraCases: (builder) => {
    const upsertWorker = (state, worker) => {
      if (!worker?.id) return;
      const index = state.items.findIndex((item) => String(item.id) === String(worker.id));
      if (index < 0) state.items.unshift(worker);
      else state.items[index] = { ...state.items[index], ...worker };
    };
    builder
      .addCase(createWorkerAccount.pending, (state) => {
        state.mutationStatus = 'saving';
        state.mutationError = null;
      })
      .addCase(createWorkerAccount.fulfilled, (state, action) => {
        state.mutationStatus = 'idle';
        upsertWorker(state, action.payload);
      })
      .addCase(createWorkerAccount.rejected, (state, action) => {
        state.mutationStatus = 'error';
        state.mutationError = action.payload || action.error.message;
      })
      .addCase(resetWorkerAccountPassword.pending, (state) => {
        state.mutationStatus = 'saving';
        state.mutationError = null;
      })
      .addCase(resetWorkerAccountPassword.fulfilled, (state, action) => {
        state.mutationStatus = 'idle';
        upsertWorker(state, action.payload);
      })
      .addCase(resetWorkerAccountPassword.rejected, (state, action) => {
        state.mutationStatus = 'error';
        state.mutationError = action.payload || action.error.message;
      })
      .addCase(unassignFarmerWorker.pending, (state) => {
        state.mutationStatus = 'saving';
        state.mutationError = null;
      })
      .addCase(unassignFarmerWorker.fulfilled, (state, action) => {
        state.mutationStatus = 'idle';
        const updated = action.payload;
        if (!updated?.id) return;
        const index = state.items.findIndex((item) => String(item.id) === String(updated.id));
        if (index >= 0) state.items[index] = { ...state.items[index], ...updated };
      })
      .addCase(unassignFarmerWorker.rejected, (state, action) => {
        state.mutationStatus = 'error';
        state.mutationError = action.payload || action.error.message;
      })
      .addCase(sessionEnded, () => {
        clearWorkerCredentials();
        return { items: [], status: 'idle', error: null, mutationStatus: 'idle', mutationError: null };
      });
  },
});
usersSlice.unassignWorker = unassignFarmerWorker;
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

/** How many farm visits the farmer's plan allows this month and what is left. */
export const fetchVisitQuota = createAsyncThunk(
  'farmerVisitQuota/read',
  async (_, { rejectWithValue }) => {
    try { return await request('/inspections/requests/quota'); }
    catch (error) { return rejectWithValue(errorMessage(error, 'Failed to load your plan visits.')); }
  },
);

const visitQuotaSliceInternal = createSlice({
  name: 'farmerVisitQuota',
  initialState: { quota: null, status: 'idle', error: null },
  reducers: {
    reset(state) {
      state.quota = null;
      state.status = 'idle';
      state.error = null;
    },
  },
  extraReducers: (builder) => builder
    .addCase(fetchVisitQuota.pending, (state) => {
      state.status = 'loading';
      state.error = null;
    })
    .addCase(fetchVisitQuota.fulfilled, (state, action) => {
      state.quota = action.payload || null;
      state.status = 'ready';
    })
    .addCase(fetchVisitQuota.rejected, (state, action) => {
      state.status = 'error';
      state.error = action.payload || action.error.message;
    }),
});

export const visitQuotaSlice = {
  reducer: visitQuotaSliceInternal.reducer,
  reset: visitQuotaSliceInternal.actions.reset,
  fetch: fetchVisitQuota,
};

export const fetchSupervisionStatus = createAsyncThunk(
  'farmerSupervision/read',
  async (_, { rejectWithValue }) => {
    try { return await request('/supervisions/my-status'); }
    catch (error) { return rejectWithValue(errorMessage(error, 'Failed to load supervision status.')); }
  },
  {
    condition: (_, { getState }) => getState().farmerSupervision?.requestStatus !== 'loading',
  },
);

export const fetchMyFarmerSupervisions = createAsyncThunk(
  'farmerSupervision/readMyRequests',
  async (_, { rejectWithValue }) => {
    try { return await request('/supervisions/my-requests'); }
    catch (error) { return rejectWithValue(errorMessage(error, 'Failed to load supervision details.')); }
  },
  {
    condition: (_, { getState }) => getState().farmerSupervision?.myRequestsStatus !== 'loading',
  },
);

const supervisionSlice = createSlice({
  name: 'farmerSupervision',
  initialState: {
    status: null,
    requestStatus: 'idle',
    error: null,
    myRequests: [],
    myRequestsStatus: 'idle',
    myRequestsError: null,
    myRequestsRequestId: null,
    requestId: null,
  },
  reducers: {
    reset(state) {
      state.status = null;
      state.requestStatus = 'idle';
      state.error = null;
      state.myRequests = [];
      state.myRequestsStatus = 'idle';
      state.myRequestsError = null;
      state.myRequestsRequestId = null;
      state.requestId = null;
    },
  },
  extraReducers: (builder) => builder
    .addCase(fetchSupervisionStatus.pending, (state, action) => {
      state.requestStatus = 'loading';
      state.error = null;
      state.requestId = action.meta.requestId;
    })
    .addCase(fetchSupervisionStatus.fulfilled, (state, action) => {
      if (state.requestId !== action.meta.requestId) return;
      state.status = action.payload;
      state.requestStatus = 'ready';
      state.requestId = null;
    })
    .addCase(fetchSupervisionStatus.rejected, (state, action) => {
      if (state.requestId !== action.meta.requestId) return;
      state.status = { state: 'no_supervisor', locked: false, message: 'Choose a verified supervisor and plan to activate FarmOps features.' };
      state.requestStatus = 'error';
      state.error = action.payload || action.error.message;
      state.requestId = null;
    })
    .addCase(fetchMyFarmerSupervisions.pending, (state, action) => {
      state.myRequestsStatus = 'loading';
      state.myRequestsError = null;
      state.myRequestsRequestId = action.meta.requestId;
    })
    .addCase(fetchMyFarmerSupervisions.fulfilled, (state, action) => {
      if (state.myRequestsRequestId !== action.meta.requestId) return;
      state.myRequests = Array.isArray(action.payload) ? action.payload : [];
      state.myRequestsStatus = 'ready';
      state.myRequestsRequestId = null;
    })
    .addCase(fetchMyFarmerSupervisions.rejected, (state, action) => {
      if (state.myRequestsRequestId !== action.meta.requestId) return;
      state.myRequestsStatus = 'error';
      state.myRequestsError = action.payload || action.error.message;
      state.myRequestsRequestId = null;
    }),
});

export const supervisionStatusSlice = {
  reducer: supervisionSlice.reducer,
  reset: supervisionSlice.actions.reset,
};

export const fetchCurrentUser = createAsyncThunk(
  'currentUser/read',
  async (_, { rejectWithValue }) => {
    const expectedUserId = getSession().userId;
    try {
      const user = await request('/auth/me');
      const currentUserId = getSession().userId;
      if (
        (expectedUserId && Number(user?.id) !== Number(expectedUserId)) ||
        (expectedUserId && Number(currentUserId) !== Number(expectedUserId))
      ) {
        return rejectWithValue('The signed-in account changed while loading its profile.');
      }
      return user;
    }
    catch (error) { return rejectWithValue(errorMessage(error, 'Failed to load current user.')); }
  },
  {
    condition: (_, { getState }) => getState().currentUser?.status !== 'loading',
  },
);

export const updateCurrentUserFarmerProfile = createAsyncThunk(
  'currentUser/updateFarmerProfile',
  async ({ id, profile }, { rejectWithValue }) => {
    try {
      return await request(`/users/${id}/farmer-profile`, { method: 'PUT', body: profile });
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to update farmer profile.'));
    }
  },
);

export const updateCurrentUserProfile = createAsyncThunk(
  'currentUser/updateProfile',
  async ({ id, changes }, { getState, rejectWithValue }) => {
    try {
      const role = getState().currentUser?.user?.role;
      if (role === 'Worker') return await api.updateMyProfile(changes);
      if (role === 'Supervisor') return await updateUser(id, changes);
      return rejectWithValue('This account cannot update its profile here.');
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to update your profile.'));
    }
  },
);

export const fetchFarmerAttendanceLocation = createAsyncThunk(
  'farmerAttendanceLocation/read',
  async (_, { rejectWithValue }) => {
    try { return await request('/attendance/farm-location'); }
    catch (error) { return rejectWithValue(errorMessage(error, 'Failed to load attendance location.')); }
  },
  {
    condition: (_, { getState }) =>
      getState().farmerAttendanceLocation?.status !== 'loading',
  },
);

export const updateFarmerAttendanceLocation = createAsyncThunk(
  'farmerAttendanceLocation/update',
  async (location, { rejectWithValue }) => {
    try {
      return await request('/attendance/farm-location', { method: 'PATCH', body: location });
    } catch (error) {
      return rejectWithValue(errorMessage(error, 'Failed to save attendance location.'));
    }
  },
);

const farmerAttendanceLocationInternal = createSlice({
  name: 'farmerAttendanceLocation',
  initialState: {
    location: null,
    status: 'idle',
    error: null,
    readRequestId: null,
    mutationStatus: 'idle',
    mutationError: null,
    mutationRequestId: null,
  },
  reducers: {
    reset() {
      return {
        location: null,
        status: 'idle',
        error: null,
        readRequestId: null,
        mutationStatus: 'idle',
        mutationError: null,
        mutationRequestId: null,
      };
    },
    clearMutationState(state) {
      if (state.mutationStatus !== 'saving') {
        state.mutationStatus = 'idle';
        state.mutationError = null;
      }
    },
  },
  extraReducers: (builder) => builder
    .addCase(fetchFarmerAttendanceLocation.pending, (state, action) => {
      state.status = 'loading';
      state.error = null;
      state.readRequestId = action.meta.requestId;
    })
    .addCase(fetchFarmerAttendanceLocation.fulfilled, (state, action) => {
      if (state.readRequestId !== action.meta.requestId) return;
      state.location = action.payload;
      state.status = 'ready';
      state.readRequestId = null;
    })
    .addCase(fetchFarmerAttendanceLocation.rejected, (state, action) => {
      if (state.readRequestId !== action.meta.requestId) return;
      state.status = 'error';
      state.error = action.payload || action.error.message;
      state.readRequestId = null;
    })
    .addCase(updateFarmerAttendanceLocation.pending, (state, action) => {
      state.mutationStatus = 'saving';
      state.mutationError = null;
      state.mutationRequestId = action.meta.requestId;
    })
    .addCase(updateFarmerAttendanceLocation.fulfilled, (state, action) => {
      if (state.mutationRequestId !== action.meta.requestId) return;
      state.location = action.payload;
      state.mutationStatus = 'idle';
      state.mutationRequestId = null;
    })
    .addCase(updateFarmerAttendanceLocation.rejected, (state, action) => {
      if (state.mutationRequestId !== action.meta.requestId) return;
      state.mutationStatus = 'error';
      state.mutationError = action.payload || action.error.message;
      state.mutationRequestId = null;
    }),
});

export const farmerAttendanceLocationSlice = {
  reducer: farmerAttendanceLocationInternal.reducer,
  reset: farmerAttendanceLocationInternal.actions.reset,
  clearMutationState: farmerAttendanceLocationInternal.actions.clearMutationState,
};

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
  name: 'currentUser',
  initialState: {
    user: null,
    status: 'idle',
    error: null,
    requestId: null,
    mutationStatus: 'idle',
    mutationError: null,
  },
  reducers: {
    reset(state) {
      state.user = null;
      state.status = 'idle';
      state.error = null;
      state.requestId = null;
      state.mutationStatus = 'idle';
      state.mutationError = null;
    },
    clearMutationState(state) {
      if (state.mutationStatus !== 'saving') {
        state.mutationStatus = 'idle';
        state.mutationError = null;
      }
    },
    setUser(state, action) {
      state.user = action.payload;
      state.status = 'ready';
      state.error = null;
      state.requestId = null;
    },
    create(state, { payload }) {
      state.user = payload;
      state.status = 'ready';
      state.error = null;
    },
    read(state, { payload }) {
      if (payload) {
        state.user = payload;
        state.status = 'ready';
        state.error = null;
      }
    },
    update(state, { payload }) {
      state.user = state.user ? { ...state.user, ...payload } : payload;
      state.status = 'ready';
    },
    delete(state) {
      state.user = null;
      state.status = 'idle';
    },
  },
  extraReducers: (builder) => builder
    .addCase(fetchCurrentUser.pending, (state, action) => {
      state.status = 'loading';
      state.error = null;
      state.requestId = action.meta.requestId;
    })
    .addCase(fetchCurrentUser.fulfilled, (state, action) => {
      if (state.requestId !== action.meta.requestId) return;
      state.status = 'ready';
      state.user = action.payload;
      state.requestId = null;
    })
    .addCase(fetchCurrentUser.rejected, (state, action) => {
      if (state.requestId !== action.meta.requestId) return;
      state.status = 'error';
      state.error = action.payload || action.error.message;
      state.requestId = null;
    })
    .addCase(updateCurrentUserFarmerProfile.pending, (state) => {
      state.mutationStatus = 'saving';
      state.mutationError = null;
    })
    .addCase(updateCurrentUserFarmerProfile.fulfilled, (state, action) => {
      if (Number(state.user?.id) !== Number(action.meta.arg.id)) return;
      state.user = action.payload;
      state.status = 'ready';
      state.mutationStatus = 'idle';
    })
    .addCase(updateCurrentUserFarmerProfile.rejected, (state, action) => {
      if (Number(state.user?.id) !== Number(action.meta.arg.id)) return;
      state.mutationStatus = 'error';
      state.mutationError = action.payload || action.error.message;
    })
    .addCase(updateCurrentUserProfile.pending, (state) => {
      state.mutationStatus = 'saving';
      state.mutationError = null;
    })
    .addCase(updateCurrentUserProfile.fulfilled, (state, action) => {
      if (Number(state.user?.id) !== Number(action.meta.arg.id)) return;
      state.user = { ...state.user, ...action.payload };
      state.status = 'ready';
      state.mutationStatus = 'idle';
    })
    .addCase(updateCurrentUserProfile.rejected, (state, action) => {
      if (Number(state.user?.id) !== Number(action.meta.arg.id)) return;
      state.mutationStatus = 'error';
      state.mutationError = action.payload || action.error.message;
    }),
});

export const currentUserSlice = {
  reducer: currentUserSliceInternal.reducer,
  actions: currentUserSliceInternal.actions,
  reset: currentUserSliceInternal.actions.reset,
  clearMutationState: currentUserSliceInternal.actions.clearMutationState,
  setUser: currentUserSliceInternal.actions.setUser,
  create: currentUserSliceInternal.actions.create,
  read: currentUserSliceInternal.actions.read,
  update: currentUserSliceInternal.actions.update,
  delete: currentUserSliceInternal.actions.delete,
  fetchCurrentUser,
  updateFarmerProfile: updateCurrentUserFarmerProfile,
  updateProfile: updateCurrentUserProfile,
};

export const selectCurrentUserState = (state) => state.currentUser;
export const selectCurrentUser = (state) => state.currentUser?.user;
export const selectCurrentUserStatus = (state) => state.currentUser?.status;
export const selectCurrentUserError = (state) => state.currentUser?.error;
export const selectCurrentUserMutationStatus = (state) => state.currentUser?.mutationStatus;
export const selectCurrentUserMutationError = (state) => state.currentUser?.mutationError;

export const resetFarmerSession = () => (dispatch) => {
  [
    cropsSlice,
    tasksSlice,
    usersSlice,
    issuesSlice,
    resourcesSlice,
    suggestionsSlice,
    inspectionRequestsSlice,
    visitQuotaSlice,
  ].forEach((slice) => dispatch(slice.reset()));
  dispatch(currentUserSlice.reset());
  dispatch(supervisionStatusSlice.reset());
  dispatch(farmerOnboardingSlice.reset());
  dispatch(farmerAttendanceLocationSlice.reset());
  dispatch(resetFarmerWorkerRepositories());
  dispatch(warningsPageSlice.reset());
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
  // Keep the shared resource cache available when navigating between farmer views.
  [cropsSlice, tasksSlice, usersSlice, issuesSlice, suggestionsSlice, inspectionRequestsSlice]
    .forEach((slice) => dispatch(slice.reset()));
  dispatch(resetFarmerWorkerRepositories());
  dispatch(warningsPageSlice.reset());
};
