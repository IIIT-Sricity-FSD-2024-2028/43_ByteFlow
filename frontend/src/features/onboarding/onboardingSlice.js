import {createAsyncThunk, createSlice, isFulfilled, isPending, isRejected} from '@reduxjs/toolkit'
import {farmerApi} from '../../services/farmerApi'

const call = (name, run) => createAsyncThunk('onboarding/' + name, async (arg, {rejectWithValue}) => {
  try { return await run(arg) }
  catch ({message, status, errors}) { return rejectWithValue({message, status, errors}) }
})
export const loadOnboarding = call('load', farmerApi.onboarding)
export const saveAbout = call('about', farmerApi.saveAbout)
export const saveFarm = call('farm', farmerApi.saveFarm)
export const saveLocation = call('location', farmerApi.saveLocation)
const thunks = [loadOnboarding, saveAbout, saveFarm, saveLocation]

// latest: only the newest request may write, so a reply for a previous account is dropped.
const slice = createSlice({
  name: 'onboarding', initialState: {data: null, latest: null, saving: false, loadError: ''},
  reducers: {},
  extraReducers: builder => builder
    .addMatcher(isPending(...thunks), (state, {meta, type}) => {
      state.latest = meta.requestId
      state.saving = !type.startsWith(loadOnboarding.typePrefix)
      state.loadError = ''
    })
    .addMatcher(isFulfilled(...thunks), (state, {meta, payload}) => {
      if (state.latest === meta.requestId) Object.assign(state, {data: payload, saving: false})
    })
    .addMatcher(isRejected(...thunks), (state, {meta, payload, type}) => {
      if (state.latest !== meta.requestId) return
      state.saving = false
      if (type.startsWith(loadOnboarding.typePrefix)) state.loadError = payload?.message ?? 'Could not load your profile.'
    })
})
export default slice.reducer
