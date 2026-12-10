import {createAsyncThunk,createSlice} from '@reduxjs/toolkit'
import {getHealth} from '../../services/healthApi'

export const checkHealth = createAsyncThunk('system/checkHealth', getHealth)

const system = createSlice({
  name: 'system', initialState: {api: 'unknown', error: null},
  reducers: {},
  extraReducers: builder => builder
    .addCase(checkHealth.fulfilled, state => { state.api = 'up'; state.error = null })
    .addCase(checkHealth.rejected, (state, {error}) => { state.api = 'down'; state.error = error.message })
})
export default system.reducer
