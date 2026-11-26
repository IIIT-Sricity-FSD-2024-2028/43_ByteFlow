import { createAction, createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  approveAttendanceById,
  approveLeave,
  calculateWage,
  calculateWorkerPayment,
  cancelWorkerFarmerRequest,
  cancelWorkerPayment,
  confirmWorkerPayment,
  createWorkerPayment,
  deleteMessage,
  getAttendanceByFarmer,
  getConversation,
  getFarmerRequests,
  getMyWorkerPayments,
  getPendingLeaves,
  getWages,
  getWorkerPayments,
  inviteWorker,
  markWagePaid,
  rejectAttendance,
  rejectLeave,
  respondToWorkerRequest,
  sendMessage,
  updateMessage,
  downloadWageSlip,
} from '../../services/endpoints';
import { sessionEnded } from '../auth/slices/accountSlice';
import { fetchAttendance, sendCheckIn, sendCheckOut } from '../attendance/api';
import { createLeave, fetchLeaves } from '../leaves/api';
import { saveBlob } from '../../utils/download';

const errorMessage = (error, fallback) => error?.message || fallback;
const unwrapList = (value) => {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.data)) return value.data;
  return [];
};
const idOf = (item) => item?.id;
export const resetFarmerWorkerRepositories = createAction('farmerWorkers/repositoriesReset');

function upsert(state, item) {
  if (!item || idOf(item) == null) return;
  const index = state.items.findIndex((entry) => String(idOf(entry)) === String(idOf(item)));
  if (index < 0) state.items.unshift(item);
  else state.items[index] = { ...state.items[index], ...item };
}

function createEntityRepository(name, service, extra = {}) {
  const initialState = {
    items: [],
    status: 'idle',
    error: null,
    mutationStatus: 'idle',
    mutationError: null,
    requestId: null,
    ...extra.initialState,
  };
  const makeThunk = (verb, operation, fallback) => createAsyncThunk(
    `${name}/${verb}`,
    async (arg, thunkApi) => {
      try {
        return await operation(arg, thunkApi);
      } catch (error) {
        return thunkApi.rejectWithValue(errorMessage(error, fallback));
      }
    },
  );
  const readAll = makeThunk('readAll', service.read, `Failed to load ${name}.`);
  const createOne = service.create
    ? makeThunk('createOne', service.create, `Failed to create ${name} record.`)
    : null;
  const updateOne = service.update
    ? makeThunk('updateOne', service.update, `Failed to update ${name} record.`)
    : null;
  const deleteOne = service.delete
    ? makeThunk('deleteOne', service.delete, `Failed to delete ${name} record.`)
    : null;

  const slice = createSlice({
    name,
    initialState,
    reducers: {
      // C/R/U/D reducer actions are retained for optimistic or API-less operations.
      create: (state, { payload }) => upsert(state, payload),
      read(state, { payload }) {
        state.items = unwrapList(payload);
      },
      update(state, { payload }) {
        const index = state.items.findIndex((entry) => String(idOf(entry)) === String(idOf(payload)));
        if (index >= 0) state.items[index] = { ...state.items[index], ...payload };
      },
      merge(state, { payload }) {
        unwrapList(payload).forEach((item) => upsert(state, item));
      },
      delete(state, { payload }) {
        state.items = state.items.filter((entry) => String(idOf(entry)) !== String(payload));
      },
      reset: () => initialState,
      ...extra.reducers,
    },
    extraReducers(builder) {
      builder
        .addCase(sessionEnded, () => initialState)
        .addCase(resetFarmerWorkerRepositories, () => initialState)
        .addCase(readAll.pending, (state, action) => {
          state.status = 'loading';
          state.error = null;
          state.requestId = action.meta.requestId;
        })
        .addCase(readAll.fulfilled, (state, action) => {
          if (state.requestId !== action.meta.requestId) return;
          const records = extra.toItems ? extra.toItems(action.payload) : unwrapList(action.payload);
          state.items = records;
          state.status = 'ready';
          state.requestId = null;
        })
        .addCase(readAll.rejected, (state, action) => {
          if (state.requestId !== action.meta.requestId) return;
          state.status = 'error';
          state.error = action.payload || action.error.message;
          state.requestId = null;
        });

      for (const thunk of [createOne, updateOne, deleteOne].filter(Boolean)) {
        builder
          .addCase(thunk.pending, (state) => {
            state.mutationStatus = 'saving';
            state.mutationError = null;
          })
          .addCase(thunk.rejected, (state, action) => {
            state.mutationStatus = 'error';
            state.mutationError = action.payload || action.error.message;
          });
      }
      if (createOne) {
        builder.addCase(createOne.fulfilled, (state, action) => {
          state.mutationStatus = 'idle';
          upsert(state, extra.toRecord ? extra.toRecord(action.payload) : action.payload);
        });
      }
      if (updateOne) {
        builder.addCase(updateOne.fulfilled, (state, action) => {
          state.mutationStatus = 'idle';
          const record = extra.toRecord ? extra.toRecord(action.payload) : action.payload;
          upsert(state, record);
        });
      }
      if (deleteOne) {
        builder.addCase(deleteOne.fulfilled, (state, action) => {
          state.mutationStatus = 'idle';
          const id = extra.deletedId ? extra.deletedId(action.payload) : action.payload;
          state.items = state.items.filter((entry) => String(idOf(entry)) !== String(id));
        });
      }
      extra.addCases?.(builder, { initialState, readAll, createOne, updateOne, deleteOne });
    },
  });

  return {
    reducer: slice.reducer,
    actions: slice.actions,
    readAll,
    createOne,
    updateOne,
    deleteOne,
    initialState,
  };
}

let respondWorkerRequestThunk;
export const workerRequestsRepository = createEntityRepository(
  'farmerWorkerRequests',
  {
    read: getFarmerRequests,
    create: ({ identifier, dailyWageRate }) => inviteWorker(identifier, dailyWageRate),
    delete: async (id) => {
      await cancelWorkerFarmerRequest(id);
      return id;
    },
  },
  {
    addCases(builder) {
      respondWorkerRequestThunk = createAsyncThunk(
        'farmerWorkerRequests/respond',
        async ({ id, status, rejectionReason }, { rejectWithValue }) => {
          try {
            return await respondToWorkerRequest(id, status, rejectionReason);
          } catch (error) {
            return rejectWithValue(errorMessage(error, 'Failed to respond to worker request.'));
          }
        },
      );
      builder
        .addCase(respondWorkerRequestThunk.pending, (state) => {
          state.mutationStatus = 'saving';
          state.mutationError = null;
        })
        .addCase(respondWorkerRequestThunk.fulfilled, (state, action) => {
          state.mutationStatus = 'idle';
          upsert(state, action.payload);
        })
        .addCase(respondWorkerRequestThunk.rejected, (state, action) => {
          state.mutationStatus = 'error';
          state.mutationError = action.payload || action.error.message;
        });
      // Expose from the repository after its slice is constructed below.
    },
  },
);
workerRequestsRepository.respond = (...args) => respondWorkerRequestThunk(...args);

let calculateWorkerPaymentThunk;
let downloadPaymentSlipThunk;
export const workerPaymentsRepository = createEntityRepository(
  'farmerWorkerPayments',
  {
    read: (_, { getState }) => (
      getState().auth.account.user?.role === 'Worker'
        ? getMyWorkerPayments()
        : getWorkerPayments()
    ),
    create: createWorkerPayment,
    update: ({ id, changes }) => confirmWorkerPayment(id, changes),
    delete: async (id) => {
      await cancelWorkerPayment(id);
      return id;
    },
  },
  {
    initialState: {
      calculation: null,
      calculationStatus: 'idle',
      calculationError: null,
      calculationRequestId: null,
      downloadStatus: 'idle',
      downloadError: null,
      downloadingId: null,
    },
    reducers: {
      clearCalculation(state) {
        state.calculation = null;
        state.calculationStatus = 'idle';
        state.calculationError = null;
        state.calculationRequestId = null;
      },
    },
    addCases(builder) {
      downloadPaymentSlipThunk = createAsyncThunk(
        'farmerWorkerPayments/downloadSlip',
        async (paymentId, { rejectWithValue }) => {
          try {
            const blob = await downloadWageSlip(paymentId);
            saveBlob(blob, `ByteFlow-wage-slip-${paymentId}.pdf`);
            return paymentId;
          } catch (error) {
            return rejectWithValue(errorMessage(error, 'Could not download the wage slip.'));
          }
        },
      );
      calculateWorkerPaymentThunk = createAsyncThunk(
        'farmerWorkerPayments/calculate',
        async (workerId, { rejectWithValue }) => {
          try {
            return await calculateWorkerPayment({ workerId: Number(workerId) });
          } catch (error) {
            return rejectWithValue(errorMessage(error, 'Failed to calculate worker payment.'));
          }
        },
      );
      builder
        .addCase(downloadPaymentSlipThunk.pending, (state, action) => {
          state.downloadStatus = 'loading';
          state.downloadError = null;
          state.downloadingId = action.meta.arg;
        })
        .addCase(downloadPaymentSlipThunk.fulfilled, (state) => {
          state.downloadStatus = 'idle';
          state.downloadingId = null;
        })
        .addCase(downloadPaymentSlipThunk.rejected, (state, action) => {
          state.downloadStatus = 'error';
          state.downloadError = action.payload || action.error.message;
          state.downloadingId = null;
        })
        .addCase(calculateWorkerPaymentThunk.pending, (state, action) => {
          state.calculationRequestId = action.meta.requestId;
          state.calculationStatus = 'loading';
          state.calculationError = null;
        })
        .addCase(calculateWorkerPaymentThunk.fulfilled, (state, action) => {
          if (state.calculationRequestId !== action.meta.requestId) return;
          state.calculation = action.payload;
          state.calculationStatus = 'ready';
          state.calculationRequestId = null;
        })
        .addCase(calculateWorkerPaymentThunk.rejected, (state, action) => {
          if (state.calculationRequestId !== action.meta.requestId) return;
          state.calculationStatus = 'error';
          state.calculationError = action.payload || action.error.message;
          state.calculationRequestId = null;
        });
    },
  },
);
workerPaymentsRepository.calculate = (...args) => calculateWorkerPaymentThunk(...args);
workerPaymentsRepository.downloadSlip = (...args) => downloadPaymentSlipThunk(...args);

let approveAttendanceThunk;
let rejectAttendanceThunk;
export const farmerAttendanceRepository = createEntityRepository(
  'farmerAttendanceRecords',
  {
    read: async (args = {}, { getState }) => {
      const currentUser = getState().auth.account.user;
      const userId = args.userId || currentUser?.id;
      const farmerId = args.farmerId || (
        currentUser?.role === 'Farmer' || currentUser?.role === 'Supervisor'
          ? userId
          : null
      );
      if (currentUser?.role === 'Worker') {
        if (!userId) throw new Error('Sign in as a worker to load attendance.');
        return fetchAttendance(userId);
      }
      if (!farmerId) throw new Error('Sign in to load attendance.');
      return getAttendanceByFarmer(farmerId);
    },
    create: ({ userId, payload }) => sendCheckIn(userId, payload),
    update: () => sendCheckOut(),
  },
  {
    addCases(builder) {
      const makeAttendanceAction = (type, operation) => createAsyncThunk(
        `farmerAttendanceRecords/${type}`,
        async (attendanceId, { rejectWithValue }) => {
          try {
            return await operation(attendanceId);
          } catch (error) {
            return rejectWithValue(errorMessage(error, `Failed to ${type} attendance.`));
          }
        },
      );
      approveAttendanceThunk = makeAttendanceAction('approve', approveAttendanceById);
      rejectAttendanceThunk = makeAttendanceAction('reject', rejectAttendance);
      for (const thunk of [approveAttendanceThunk, rejectAttendanceThunk]) {
        builder
          .addCase(thunk.pending, (state) => {
            state.mutationStatus = 'saving';
            state.mutationError = null;
          })
          .addCase(thunk.fulfilled, (state, action) => {
            state.mutationStatus = 'idle';
            upsert(state, action.payload);
          })
          .addCase(thunk.rejected, (state, action) => {
            state.mutationStatus = 'error';
            state.mutationError = action.payload || action.error.message;
          });
      }
    },
  },
);
farmerAttendanceRepository.approve = (...args) => approveAttendanceThunk(...args);
farmerAttendanceRepository.reject = (...args) => rejectAttendanceThunk(...args);

let approveLeaveThunk;
let rejectLeaveThunk;
export const farmerLeavesRepository = createEntityRepository(
  'farmerLeaveRequests',
  {
    read: (args = {}) => (
      args.userId ? fetchLeaves(args.userId) : getPendingLeaves()
    ),
    create: createLeave,
  },
  {
    addCases(builder) {
      const makeLeaveAction = (type, operation) => createAsyncThunk(
        `farmerLeaveRequests/${type}`,
        async (id, { rejectWithValue }) => {
          try {
            await operation(id);
            return id;
          } catch (error) {
            return rejectWithValue(errorMessage(error, `Failed to ${type} leave request.`));
          }
        },
      );
      approveLeaveThunk = makeLeaveAction('approve', approveLeave);
      rejectLeaveThunk = makeLeaveAction('reject', rejectLeave);
      for (const thunk of [approveLeaveThunk, rejectLeaveThunk]) {
        builder
          .addCase(thunk.pending, (state) => {
            state.mutationStatus = 'saving';
            state.mutationError = null;
          })
          .addCase(thunk.fulfilled, (state, action) => {
            state.mutationStatus = 'idle';
            state.items = state.items.filter((item) => String(item.id) !== String(action.payload));
          })
          .addCase(thunk.rejected, (state, action) => {
            state.mutationStatus = 'error';
            state.mutationError = action.payload || action.error.message;
          });
      }
    },
  },
);
farmerLeavesRepository.approve = (...args) => approveLeaveThunk(...args);
farmerLeavesRepository.reject = (...args) => rejectLeaveThunk(...args);

export const workerWagesRepository = createEntityRepository(
  'workerWageRecords',
  {
    read: getWages,
    create: calculateWage,
    update: ({ id }) => markWagePaid(id),
  },
);

export const messagesRepository = createEntityRepository(
  'messages',
  {
    read: ({ farmerId, workerId }) => getConversation(farmerId, workerId),
    create: sendMessage,
    update: ({ id, changes }) => updateMessage(id, changes),
    delete: async (id) => {
      await deleteMessage(id);
      return id;
    },
  },
  {
    reducers: {
      markConversationRead(state, { payload: { userId, peerId } }) {
        state.items = state.items.map((message) => (
          Number(message.senderId) === Number(peerId)
          && Number(message.receiverId) === Number(userId)
            ? { ...message, isRead: true }
            : message
        ));
      },
    },
  },
);

export const workerManagementUiReset = createAction('farmerWorkersUi/reset');
const workerManagementUiInitial = {
  selectedPaymentWorkerId: null,
  confirmPaymentOpen: false,
  pendingPayment: null,
};
const workerManagementUiSlice = createSlice({
  name: 'farmerWorkersUi',
  initialState: workerManagementUiInitial,
  reducers: {
    selectPaymentWorker(state, { payload }) {
      state.selectedPaymentWorkerId = payload == null ? null : Number(payload);
    },
    setPendingPayment(state, { payload }) {
      state.pendingPayment = payload;
      state.confirmPaymentOpen = Boolean(payload);
    },
    closePaymentConfirmation(state) {
      state.pendingPayment = null;
      state.confirmPaymentOpen = false;
    },
    resetPaymentSelection(state) {
      state.selectedPaymentWorkerId = null;
      state.pendingPayment = null;
      state.confirmPaymentOpen = false;
    },
  },
  extraReducers(builder) {
    builder
      .addCase(sessionEnded, () => workerManagementUiInitial)
      .addCase(resetFarmerWorkerRepositories, () => workerManagementUiInitial)
      .addCase(workerManagementUiReset, () => workerManagementUiInitial);
  },
});

export const workerManagementUiActions = workerManagementUiSlice.actions;
export const workerManagementUiReducer = workerManagementUiSlice.reducer;
