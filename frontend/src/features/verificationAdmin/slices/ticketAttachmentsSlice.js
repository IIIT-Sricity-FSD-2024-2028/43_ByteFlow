// Repository: SupportAttachment
// The list is read by fetchTicketDetail (ticketMessagesSlice).
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { ticketApi } from '../api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../../shared/crudReducers';
import { addClearCases, ticketClosed } from '../lifecycle';
import { saveBlob } from '../../../utils/download';

// A Blob cannot be serialised, so the file goes straight to the browser, not into the store.
export const downloadTicketAttachment = createAsyncThunk(
  'ticketAttachments/download',
  async ({ ticketId, attachmentId, fileName }, { rejectWithValue }) => {
    try {
      saveBlob(await ticketApi.download({ ticketId, attachmentId }), fileName);
      return undefined;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  },
);

const initialState = { items: [] };

const ticketAttachmentsSlice = createSlice({
  name: 'ticketAttachments',
  initialState,
  reducers: {
    createTicketAttachment: createRecord(),
    readTicketAttachments: readRecords(),
    updateTicketAttachment: updateRecord(),
    deleteTicketAttachment: deleteRecord(),
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['support']);
    builder.addCase(ticketClosed, () => initialState);
  },
});

export const { createTicketAttachment, readTicketAttachments, updateTicketAttachment, deleteTicketAttachment } =
  ticketAttachmentsSlice.actions;
export default ticketAttachmentsSlice.reducer;
