// Admin login pages (Verification, Technical, Operations and Super Admin). The session itself is accountSlice.
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { adminLogin } from '../../../services/endpoints';
import { withSecrets } from '../secrets';
import { sessionEnded } from './accountSlice';

// adminLogin() -> saveSession() -> readAccount() (connected in app/store.js).
const loginThunk = createAsyncThunk('auth/adminLogin', async (arg, { rejectWithValue }) => {
  try {
    await adminLogin(arg.email, arg.password, arg.role);
    return undefined;
  } catch (error) {
    return rejectWithValue(error.message || 'Login failed. Please check your credentials.');
  }
});

/** The password is only an argument of this thunk; it is never saved in state. */
export const loginAdmin = (role, email, password) => (dispatch) =>
  dispatch(loginThunk(withSecrets({ role, email }, { password })));

const initialState = { email: '', loginStatus: 'idle', loginError: null };

const adminLoginSlice = createSlice({
  name: 'adminLogin',
  initialState,
  reducers: {
    setLoginEmail(state, { payload }) {
      state.email = payload;
    },
    clearLoginForm: () => initialState,
  },
  extraReducers(builder) {
    builder
      .addCase(sessionEnded, () => initialState)
      .addCase(loginThunk.pending, (state) => {
        state.loginStatus = 'loading';
        state.loginError = null;
      })
      .addCase(loginThunk.fulfilled, (state) => {
        state.loginStatus = 'ready';
      })
      .addCase(loginThunk.rejected, (state, { payload }) => {
        state.loginStatus = 'error';
        state.loginError = payload;
      });
  },
});

export const { setLoginEmail, clearLoginForm } = adminLoginSlice.actions;
export default adminLoginSlice.reducer;
