// Forgot password: request a code, then set a new password with it.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { authApi } from '../api';
import { withSecrets } from '../secrets';
import { normalizeIdentifier } from '../validation';

export const requestResetCode = createAsyncThunk('auth/requestResetCode', async (identifier, { rejectWithValue }) => {
  try {
    const { delivery } = await authApi.forgotPassword(normalizeIdentifier(identifier));
    return delivery;
  } catch (error) {
    return rejectWithValue(error.message || 'Could not request a reset code. Please try again.');
  }
});

const resetThunk = createAsyncThunk('auth/resetPassword', async (arg, { rejectWithValue }) => {
  try {
    await authApi.resetPassword({ identifier: arg.identifier, code: arg.code, password: arg.password });
    return undefined;
  } catch (error) {
    return rejectWithValue(error.message || 'Could not reset the password. Please try again.');
  }
});
export const submitNewPassword = (identifier, code, password) => (dispatch) =>
  dispatch(resetThunk(withSecrets({ identifier: normalizeIdentifier(identifier) }, { code, password })));

const initialState = {
  step: 'request', // request -> reset -> done
  identifier: '',
  delivery: '',
  errors: {},
  status: 'idle',
  error: '',
  requestId: null,
};

const started = (state, { meta }) => {
  state.status = 'loading';
  state.error = '';
  state.requestId = meta.requestId;
};
const failed = (state, { meta, payload }) => {
  if (state.requestId !== meta.requestId) return;
  state.status = 'error';
  state.error = payload;
};

const passwordResetSlice = createSlice({
  name: 'passwordReset',
  initialState,
  reducers: {
    setResetIdentifier(state, { payload }) {
      state.identifier = payload;
    },
    setResetFieldError(state, { payload: { field, message } }) {
      state.errors[field] = message;
    },
    setResetErrors(state, { payload }) {
      state.errors = payload;
    },
    startAgain: (state) => ({ ...initialState, identifier: state.identifier }),
    clearPasswordReset: () => initialState,
  },
  extraReducers(builder) {
    builder
      .addCase(requestResetCode.pending, started)
      .addCase(requestResetCode.rejected, failed)
      .addCase(requestResetCode.fulfilled, (state, { meta, payload }) => {
        if (state.requestId !== meta.requestId) return;
        state.status = 'ready';
        state.delivery = payload;
        if (payload !== 'unconfigured') state.step = 'reset';
      })
      .addCase(resetThunk.pending, started)
      .addCase(resetThunk.rejected, failed)
      .addCase(resetThunk.fulfilled, (state, { meta }) => {
        if (state.requestId !== meta.requestId) return;
        state.status = 'ready';
        state.step = 'done';
      });
  },
});

export const { setResetIdentifier, setResetFieldError, setResetErrors, startAgain, clearPasswordReset } =
  passwordResetSlice.actions;
export default passwordResetSlice.reducer;
