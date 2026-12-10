import {createAsyncThunk, createSlice, isFulfilled, isPending, isRejected} from '@reduxjs/toolkit'

// One server record: load it and change it. Only the newest request may write.
export function resource(name, calls) {
  const thunks = Object.fromEntries(Object.entries(calls).map(([key, run]) => [key,
    createAsyncThunk(name + '/' + key, async (arg, {rejectWithValue}) => {
      try { return await run(arg) }
      catch ({message, status, errors}) { return rejectWithValue({message, status, errors}) }
    })]))
  const all = Object.values(thunks)
  const loading = type => type.startsWith(name + '/load/')
  const slice = createSlice({
    name, initialState: {data: null, latest: null, saving: false, loadError: ''},
    reducers: {},
    extraReducers: builder => builder
      .addMatcher(isPending(...all), (state, {meta, type}) => {
        // A different record is on the way: do not show the old one.
        if (loading(type)) { if (meta.arg !== state.arg) state.data = null; state.arg = meta.arg }
        state.latest = meta.requestId
        state.saving = !loading(type)
        state.loadError = ''
      })
      .addMatcher(isFulfilled(...all), (state, {meta, payload}) => {
        if (state.latest === meta.requestId) Object.assign(state, {data: payload, saving: false})
      })
      .addMatcher(isRejected(...all), (state, {meta, payload, type}) => {
        if (state.latest !== meta.requestId) return
        state.saving = false
        if (loading(type)) state.loadError = payload?.message ?? 'Could not load this page.'
      })
  })
  return {reducer: slice.reducer, ...thunks}
}
