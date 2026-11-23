// THUNK pattern: call the backend, then dispatch the slice's CRUD reducer.
import { createAsyncThunk } from '@reduxjs/toolkit';

const MIN_REFRESH_MS = 600; // keeps the spinner visible on a manual refresh
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const listState = { items: [], status: 'idle', error: null, readId: null, refreshing: false, lastUpdated: null };

/**
 * GET thunk. A response is saved only if it belongs to the newest request of that
 * slice. Clearing a slice resets readId, so a late response cannot refill it.
 */
/** `selectSlice(state)` returns the slice that tracks this read (its readId). */
export function createReadThunk(type, selectSlice, callApi, toActions) {
  return createAsyncThunk(type, async (arg, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const [data] = await Promise.all([callApi(arg), arg?.manual ? wait(MIN_REFRESH_MS) : null]);
      if (selectSlice(getState()).readId === requestId) {
        toActions(data, arg).forEach((action) => dispatch(action));
      }
      return undefined;
    } catch (error) {
      return rejectWithValue(error?.message || 'Could not load data from the server.');
    }
  });
}

/** POST / PATCH thunk. The store changes only after the backend has succeeded. */
export function createWriteThunk(type, callApi, toActions = () => []) {
  return createAsyncThunk(type, async (arg, { dispatch, getState, rejectWithValue }) => {
    try {
      const data = await callApi(arg);
      toActions(data, arg, getState()).forEach((action) => dispatch(action));
      return undefined;
    } catch (error) {
      return rejectWithValue(error?.message || 'The server did not save the change.');
    }
  });
}

/** Loading, error and last-updated state for a GET thunk. */
export function addReadCases(builder, thunk) {
  builder
    .addCase(thunk.pending, (state, { meta }) => {
      state.readId = meta.requestId;
      if (state.status !== 'ready') state.status = 'loading';
      if (meta.arg?.manual) state.refreshing = true;
    })
    .addCase(thunk.fulfilled, (state, { meta }) => {
      if (state.readId !== meta.requestId) return;
      state.status = 'ready';
      state.error = null;
      state.refreshing = false;
      state.lastUpdated = Date.now();
    })
    .addCase(thunk.rejected, (state, { meta, payload, error }) => {
      if (state.readId !== meta.requestId) return;
      if (state.status !== 'ready') state.status = 'error';
      state.error = payload || error.message;
      state.refreshing = false;
    });
}
