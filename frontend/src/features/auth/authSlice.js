import {createAsyncThunk, createSlice, isAnyOf} from '@reduxjs/toolkit'
import {authApi} from '../../services/authApi'

// Keeps the status and field errors, which the default serializer would drop.
const call = (name, run) => createAsyncThunk('auth/' + name, async (arg, {rejectWithValue}) => {
  try { return await run(arg) }
  catch ({message, status, errors}) { return rejectWithValue({message, status, errors}) }
})
export const restore = call('restore', authApi.me)
export const login = call('login', authApi.login)
export const register = call('register', authApi.register)
export const logout = call('logout', authApi.logout)

const signedOut = {status: 'guest', user: null}
const slice = createSlice({
  // latest: the only session check whose answer still counts.
  name: 'auth', initialState: {status: 'restoring', user: null, latest: null, left: false},
  reducers: {
    sessionLost: state => ({...state, ...signedOut, latest: null})
  },
  extraReducers: builder => builder
    .addCase(restore.pending, (state, {meta}) => { state.latest = meta.requestId })
    .addCase(restore.fulfilled, (state, {meta, payload}) => {
      if (state.latest === meta.requestId) Object.assign(state, {status: 'signedIn', user: payload})
    })
    .addCase(restore.rejected, (state, {meta, payload}) => {
      if (state.latest !== meta.requestId) return
      if (payload?.status === 401) Object.assign(state, signedOut)
      else if (!state.user) state.status = 'unreachable'
    })
    .addCase(logout.fulfilled, state => ({...state, ...signedOut, latest: null, left: true}))
    .addMatcher(isAnyOf(login.fulfilled, register.fulfilled), (state, {payload}) => {
      Object.assign(state, {status: 'signedIn', user: payload, latest: null, left: false})
    })
})
export const {sessionLost} = slice.actions
export default slice.reducer
