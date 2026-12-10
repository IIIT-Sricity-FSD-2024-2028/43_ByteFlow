// What the staff portal has read, kept by address so a page never shows another page's data.
import {useEffect, useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {createAsyncThunk, createSlice} from '@reduxjs/toolkit'
import {request} from '../../services/apiClient'

export const fetchRecord = createAsyncThunk('records/fetch', async (path, {rejectWithValue}) => {
  try { return await request(path, {timeout: 30000}) }
  catch ({message, status}) { return rejectWithValue({message, status}) }
})

const slice = createSlice({
  name: 'records', initialState: {},
  reducers: {},
  extraReducers: builder => builder
    .addCase(fetchRecord.pending, (state, {meta}) => { state[meta.arg] = {...state[meta.arg], latest: meta.requestId, error: ''} })
    .addCase(fetchRecord.fulfilled, (state, {meta, payload}) => {
      if (state[meta.arg]?.latest === meta.requestId) state[meta.arg].data = payload
    })
    .addCase(fetchRecord.rejected, (state, {meta, payload}) => {
      if (state[meta.arg]?.latest === meta.requestId) state[meta.arg] = {error: payload?.message ?? 'Could not load this page.'}
    })
})
export default slice.reducer

export function useRecord(path) {
  const dispatch = useDispatch()
  const entry = useSelector(s => s.records[path])
  const reload = () => dispatch(fetchRecord(path))
  useEffect(() => { reload() }, [path])
  return {data: entry?.data ?? null, error: entry?.error ?? '', reload}
}

// A change to the server. The page reloads what it shows afterwards.
export function useAction(reload, timeout = 30000) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  async function run(path, method, body, message = 'Saved.') {
    setSaving(true); setError(''); setDone('')
    try {
      const result = await request(path, {method, body, timeout})
      setDone(message)
      reload?.()
      return result
    } catch (e) {
      setError(e.errors?.[0]?.message ?? e.message)
    } finally { setSaving(false) }
  }
  return {saving, error, done, run}
}
