// Repository: SecurityEvent
// Written by the server (failed logins, refused access); the admin only reads them.
import { createSlice } from '@reduxjs/toolkit';
import { securityApi } from '../api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../../shared/crudReducers';
import { addReadCases, createReadThunk, listState } from '../../shared/thunkHelpers';
import { addClearCases } from '../lifecycle';

export const fetchSecurityEvents = createReadThunk(
  'securityEvents/fetchAll',
  (state) => state.technicalAdmin.securityEvents,
  securityApi.list,
  (data) => [readSecurityEvents(data)],
);

const initialState = { ...listState };

const securityEventsSlice = createSlice({
  name: 'securityEvents',
  initialState,
  reducers: {
    createSecurityEvent: createRecord(),
    readSecurityEvents: readRecords(),
    updateSecurityEvent: updateRecord(),
    deleteSecurityEvent: deleteRecord(),
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['dashboard', 'security']);
    addReadCases(builder, fetchSecurityEvents);
  },
});

export const { createSecurityEvent, readSecurityEvents, updateSecurityEvent, deleteSecurityEvent } =
  securityEventsSlice.actions;
export default securityEventsSlice.reducer;
