// The farmer's worker management: join requests, wage payments, today's attendance,
// pending leaves, unassigning a worker, and inspecting or cancelling tasks.
// Rewritten from how the pages use it, because the original file was never committed.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { request } from '../../services/apiClient';

// Pages read `err.message` after `.unwrap()`, so a failure is rejected as { message }.
const fail = (error, fallback) => ({ message: error?.message || fallback });

function thunk(type, call, fallback) {
  return createAsyncThunk(type, async (arg, { rejectWithValue }) => {
    try {
      return await call(arg);
    } catch (error) {
      return rejectWithValue(fail(error, fallback));
    }
  });
}

const list = (data) => (Array.isArray(data) ? data : data?.items || data?.data || []);

// ---- worker join requests (WorkerFarmerRequestsController)
export const fetchFarmerWorkerRequests = thunk(
  'farmerWorkers/fetchRequests',
  async () => list(await request('/worker-farmer-requests/farmer/pending-requests')),
  'Failed to load worker requests.',
);
export const respondToFarmerWorkerRequest = thunk(
  'farmerWorkers/respondToRequest',
  ({ requestId, status, rejectionReason }) =>
    request(`/worker-farmer-requests/farmer/requests/${requestId}/respond`, {
      method: 'PATCH',
      body: { status, rejectionReason },
    }),
  'Failed to respond to the request.',
);

// ---- wage payments (WorkerPaymentsController)
export const fetchFarmerWorkerPayments = thunk(
  'farmerWorkers/fetchPayments',
  async () => list(await request('/worker-payments')),
  'Failed to load wage payments.',
);
export const calculateFarmerWorkerPayment = thunk(
  'farmerWorkers/calculatePayment',
  (workerId) => request('/worker-payments/calculate', { method: 'POST', body: { workerId: Number(workerId) } }),
  'Failed to calculate the payment.',
);
export const createFarmerWorkerPayment = thunk(
  'farmerWorkers/createPayment',
  (payload) => request('/worker-payments', { method: 'POST', body: payload }),
  'Failed to create the wage record.',
);
export const confirmFarmerWorkerPayment = thunk(
  'farmerWorkers/confirmPayment',
  ({ paymentId, payload }) => request(`/worker-payments/${paymentId}/confirm`, { method: 'POST', body: payload || {} }),
  'Failed to record the payment.',
);
export const cancelFarmerWorkerPayment = thunk(
  'farmerWorkers/cancelPayment',
  async (paymentId) => {
    await request(`/worker-payments/${paymentId}`, { method: 'DELETE' });
    return paymentId;
  },
  'Failed to cancel the wage record.',
);

// ---- attendance and leaves (AttendanceController, LeavesController)
export const fetchFarmerAttendance = thunk(
  'farmerWorkers/fetchAttendance',
  async (date) => list(await request(`/attendance/by-date/${date}`)),
  'Failed to load attendance.',
);
export const approveFarmerAttendance = thunk(
  'farmerWorkers/approveAttendance',
  (attendanceId) => request('/attendance/approve', { method: 'PATCH', body: { attendanceId } }),
  'Failed to approve attendance.',
);
export const rejectFarmerAttendance = thunk(
  'farmerWorkers/rejectAttendance',
  (attendanceId) => request('/attendance/reject', { method: 'PATCH', body: { attendanceId } }),
  'Failed to reject attendance.',
);
export const fetchFarmerPendingLeaves = thunk(
  'farmerWorkers/fetchPendingLeaves',
  async () => list(await request('/leaves/pending/all')),
  'Failed to load leave requests.',
);
export const approveFarmerLeave = thunk(
  'farmerWorkers/approveLeave',
  async (id) => {
    await request(`/leaves/${id}/approve`, { method: 'PATCH' });
    return id;
  },
  'Failed to approve leave.',
);
export const rejectFarmerLeave = thunk(
  'farmerWorkers/rejectLeave',
  async (id) => {
    await request(`/leaves/${id}/reject`, { method: 'PATCH' });
    return id;
  },
  'Failed to reject leave.',
);

// ---- workers and tasks (UsersController, TasksController)
export const unassignFarmerWorker = thunk(
  'farmerWorkers/unassignWorker',
  (workerId) => request(`/users/${workerId}/unassign-worker`, { method: 'PATCH' }),
  'Could not unassign this worker.',
);
export const reviewFarmerTask = thunk(
  'farmerWorkers/reviewTask',
  ({ taskId, decision, reason }) => request(`/tasks/${taskId}/review`, { method: 'POST', body: { decision, reason } }),
  'Could not review the task.',
);
export const cancelFarmerTask = thunk(
  'farmerWorkers/cancelTask',
  ({ taskId, reason }) => request(`/tasks/${taskId}/cancel`, { method: 'PATCH', body: { reason } }),
  'Failed to cancel task.',
);

const listState = { items: [], status: 'idle', error: null, requestId: null };
const initialState = {
  requests: listState,
  payments: { ...listState, calculation: null, calculationStatus: 'idle', calculationError: null, calculationId: null },
  attendance: listState,
  leaves: listState,
  unassign: { status: 'idle', error: null },
};

/** Loading/ready/error for one list; an older response never overwrites a newer one. */
function addListCases(builder, key, fetchThunk) {
  builder
    .addCase(fetchThunk.pending, (state, { meta }) => {
      state[key].requestId = meta.requestId;
      if (state[key].status !== 'ready') state[key].status = 'loading';
      state[key].error = null;
    })
    .addCase(fetchThunk.fulfilled, (state, { meta, payload }) => {
      if (state[key].requestId !== meta.requestId) return;
      state[key].items = payload;
      state[key].status = 'ready';
    })
    .addCase(fetchThunk.rejected, (state, { meta, payload }) => {
      if (state[key].requestId !== meta.requestId) return;
      state[key].status = 'error';
      state[key].error = payload?.message || 'Failed to load.';
    });
}

const farmerWorkersSlice = createSlice({
  name: 'farmerWorkers',
  initialState,
  reducers: {
    reset: () => initialState,
    clearPaymentCalculation(state) {
      Object.assign(state.payments, { calculation: null, calculationStatus: 'idle', calculationError: null, calculationId: null });
    },
  },
  extraReducers(builder) {
    addListCases(builder, 'requests', fetchFarmerWorkerRequests);
    addListCases(builder, 'payments', fetchFarmerWorkerPayments);
    addListCases(builder, 'attendance', fetchFarmerAttendance);
    addListCases(builder, 'leaves', fetchFarmerPendingLeaves);
    builder
      .addCase(calculateFarmerWorkerPayment.pending, (state, { meta }) => {
        Object.assign(state.payments, { calculationStatus: 'loading', calculationError: null, calculationId: meta.requestId });
      })
      .addCase(calculateFarmerWorkerPayment.fulfilled, (state, { meta, payload }) => {
        if (state.payments.calculationId !== meta.requestId) return;
        Object.assign(state.payments, { calculation: payload, calculationStatus: 'ready' });
      })
      .addCase(calculateFarmerWorkerPayment.rejected, (state, { meta, payload }) => {
        if (state.payments.calculationId !== meta.requestId) return;
        Object.assign(state.payments, { calculation: null, calculationStatus: 'error', calculationError: payload?.message });
      })
      .addCase(cancelFarmerWorkerPayment.fulfilled, (state, { payload: id }) => {
        state.payments.items = state.payments.items.filter((p) => String(p.id) !== String(id));
      })
      .addCase(approveFarmerLeave.fulfilled, (state, { payload: id }) => {
        state.leaves.items = state.leaves.items.filter((l) => String(l.id) !== String(id));
      })
      .addCase(rejectFarmerLeave.fulfilled, (state, { payload: id }) => {
        state.leaves.items = state.leaves.items.filter((l) => String(l.id) !== String(id));
      })
      .addCase(unassignFarmerWorker.pending, (state) => {
        state.unassign = { status: 'loading', error: null };
      })
      .addCase(unassignFarmerWorker.fulfilled, (state) => {
        state.unassign = { status: 'ready', error: null };
      })
      .addCase(unassignFarmerWorker.rejected, (state, { payload }) => {
        state.unassign = { status: 'error', error: payload?.message };
      });
  },
});

export const farmerWorkersActions = farmerWorkersSlice.actions;
export const farmerWorkersReducer = farmerWorkersSlice.reducer;
export default farmerWorkersSlice.reducer;
