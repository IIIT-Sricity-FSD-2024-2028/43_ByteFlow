// The Verification Admin's login form. The session itself is features/auth/slices/accountSlice.js.
import { createSlice } from '@reduxjs/toolkit';
import { authApi } from '../api';
import { sessionEnded } from '../lifecycle';
import { createWriteThunk } from '../thunkHelpers';

// The password is only an argument of this thunk; it is never saved in state.
// adminLogin() -> saveSession() -> readAccount() (connected in app/store.js).
const login = createWriteThunk('verificationSession/login', authApi.login);
export const loginVerificationAdmin = (email, password) => (dispatch) => {
  // A non-enumerable field keeps the password out of the action log that Redux DevTools shows.
  const credentials = Object.defineProperty({ email }, 'password', { value: password });
  return dispatch(login(credentials));
};

const initialState = { email: '', loginStatus: 'idle', loginError: null };

const loginSlice = createSlice({
  name: 'verificationSession',
  initialState,
  reducers: {
    setLoginEmail(state, { payload }) {
      state.email = payload;
    },
    clearLoginForm(state) {
      state.email = '';
      state.loginStatus = 'idle';
      state.loginError = null;
    },
  },
  extraReducers(builder) {
    builder
      .addCase(sessionEnded, () => initialState)
      .addCase(login.pending, (state) => {
        state.loginStatus = 'loading';
        state.loginError = null;
      })
      .addCase(login.fulfilled, (state) => {
        state.loginStatus = 'ready';
      })
      .addCase(login.rejected, (state, { payload }) => {
        state.loginStatus = 'error';
        state.loginError = payload;
      });
  },
});

export const { setLoginEmail, clearLoginForm } = loginSlice.actions;
export default loginSlice.reducer;
