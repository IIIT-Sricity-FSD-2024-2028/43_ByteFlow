// Repository: User (the signed-in account). Memory only: never localStorage.
// All four CRUD reducers are dispatched after a backend call.
import { createAction, createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { clearSession } from '../../../services/storage';
import { authApi } from '../api';
import { withSecrets } from '../secrets';

export const sessionEnded = createAction('account/sessionEnded'); // logout

const initialState = { token: null, user: null };

const accountSlice = createSlice({
  name: 'account',
  initialState,
  reducers: {
    // C: POST /auth/register
    createAccount(state, { payload }) {
      state.token = payload.accessToken;
      state.user = payload.user;
    },
    // R: POST /auth/login
    readAccount(state, { payload }) {
      state.token = payload.accessToken;
      state.user = payload.user;
    },
    // U: GET /auth/me and the profile updates
    updateAccount(state, { payload }) {
      if (state.user) Object.assign(state.user, payload);
    },
    // D: DELETE /users/me
    deleteAccount: () => initialState,
  },
  extraReducers(builder) {
    builder.addCase(sessionEnded, () => initialState);
  },
});

export const { createAccount, readAccount, updateAccount, deleteAccount } = accountSlice.actions;

const registerThunk = createAsyncThunk('auth/register', async (arg, { dispatch, rejectWithValue }) => {
  try {
    const result = await authApi.register({ ...arg, password: arg.password });
    clearSession(); // nothing of a previous account survives
    dispatch(createAccount(result));
    return undefined;
  } catch (error) {
    return rejectWithValue(error.message || 'Registration failed. Please try again.');
  }
});
export const registerAccount = ({ password, ...account }) => (dispatch) =>
  dispatch(registerThunk(withSecrets(account, { password })));

const deleteThunk = createAsyncThunk('auth/deleteAccount', async (arg, { rejectWithValue }) => {
  try {
    await authApi.deleteAccount(arg.password, arg.confirmText);
    return undefined;
  } catch (error) {
    return rejectWithValue(error.message || 'Could not delete the account.');
  }
});
// The card dispatches deleteAccount() once its "account deleted" message has been shown.
export const deleteMyAccount = (password, confirmText) => (dispatch) =>
  dispatch(deleteThunk(withSecrets({ confirmText }, { password })));

export default accountSlice.reducer;
