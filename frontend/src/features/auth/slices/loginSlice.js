// The one login form for Farmer, Worker and Supervisor.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { saveSession } from '../../../services/storage';
import { authApi } from '../api';
import { canUseSharedLogin } from '../destinations';
import { withSecrets } from '../secrets';
import { normalizeIdentifier } from '../validation';

const loginThunk = createAsyncThunk('auth/login', async (arg, { rejectWithValue }) => {
  try {
    const result = await authApi.login({ identifier: arg.identifier, password: arg.password });
    // Check the role before anything is saved.
    if (!canUseSharedLogin(result.user.role)) {
      return rejectWithValue('Admin accounts sign in through Admin login (the shield button).');
    }
    saveSession(result); // -> readAccount(), connected in app/store.js
    return { role: result.user.role };
  } catch (error) {
    return rejectWithValue(error.message || 'Login failed. Please check your details.');
  }
});
export const login = (identifier, password) => (dispatch) =>
  dispatch(loginThunk(withSecrets({ identifier: normalizeIdentifier(identifier) }, { password })));

const initialState = { identifier: '', errors: {}, status: 'idle', error: '' };

const loginSlice = createSlice({
  name: 'login',
  initialState,
  reducers: {
    setIdentifier(state, { payload }) {
      state.identifier = payload;
    },
    setFieldError(state, { payload: { field, message } }) {
      state.errors[field] = message;
    },
    setErrors(state, { payload }) {
      state.errors = payload;
    },
    clearLogin: () => initialState,
  },
  extraReducers(builder) {
    builder
      .addCase(loginThunk.pending, (state) => {
        state.status = 'loading';
        state.error = '';
      })
      .addCase(loginThunk.fulfilled, (state) => {
        state.status = 'ready';
      })
      .addCase(loginThunk.rejected, (state, { payload }) => {
        state.status = 'error';
        state.error = payload;
      });
  },
});

export const { setIdentifier, setFieldError, setErrors, clearLogin } = loginSlice.actions;
export default loginSlice.reducer;
