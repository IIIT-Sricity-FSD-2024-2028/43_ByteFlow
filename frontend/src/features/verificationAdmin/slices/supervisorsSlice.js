// Repository: User (only users whose role is Supervisor)
import { createSlice } from '@reduxjs/toolkit';
import { verificationApi } from '../api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../../shared/crudReducers';
import { addClearCases } from '../lifecycle';
import { addReadCases, createReadThunk, createWriteThunk, listState } from '../../shared/thunkHelpers';

export const fetchSupervisors = createReadThunk(
  'supervisors/fetchAll',
  (state) => state.verificationAdmin.supervisors,
  verificationApi.supervisors,
  (data) => [readSupervisors(data)],
);

export const approveSupervisor = createWriteThunk(
  'supervisors/approve',
  verificationApi.approveSupervisor, // userId
  (data) => [updateSupervisor(data)],
);

export const rejectSupervisor = createWriteThunk(
  'supervisors/reject',
  verificationApi.rejectSupervisor, // { userId, rejectionReason }
  (data) => [updateSupervisor(data)],
);

const initialState = { ...listState };

const supervisorsSlice = createSlice({
  name: 'supervisors',
  initialState,
  reducers: {
    createSupervisor: createRecord('userId'),
    readSupervisors: readRecords(),
    updateSupervisor: updateRecord('userId'),
    deleteSupervisor: deleteRecord('userId'),
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['supervisors']);
    addReadCases(builder, fetchSupervisors);
  },
});

export const { createSupervisor, readSupervisors, updateSupervisor, deleteSupervisor } = supervisorsSlice.actions;
export default supervisorsSlice.reducer;
