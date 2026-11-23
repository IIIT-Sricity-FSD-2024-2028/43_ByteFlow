// Repository: VerificationAuditLog
// The backend writes the log itself while approving or rejecting, so the only API is GET.
import { createSlice } from '@reduxjs/toolkit';
import { verificationApi } from '../api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../../shared/crudReducers';
import { addClearCases } from '../lifecycle';
import { addReadCases, createReadThunk, listState } from '../../shared/thunkHelpers';

export const fetchAuditLogs = createReadThunk(
  'auditLogs/fetchAll',
  (state) => state.verificationAdmin.auditLogs,
  verificationApi.history,
  (data) => [readAuditLogs(data)],
);

const initialState = { ...listState };

const auditLogsSlice = createSlice({
  name: 'auditLogs',
  initialState,
  reducers: {
    createAuditLog: createRecord(),
    readAuditLogs: readRecords(),
    updateAuditLog: updateRecord(),
    deleteAuditLog: deleteRecord(),
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['history']);
    addReadCases(builder, fetchAuditLogs);
  },
});

export const { createAuditLog, readAuditLogs, updateAuditLog, deleteAuditLog } = auditLogsSlice.actions;
export default auditLogsSlice.reducer;
