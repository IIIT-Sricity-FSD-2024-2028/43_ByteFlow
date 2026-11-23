// Repository: SupportMessage
import { createSlice } from '@reduxjs/toolkit';
import { ticketApi } from '../api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../../shared/crudReducers';
import { addClearCases, ticketClosed } from '../lifecycle';
import { addReadCases, createReadThunk, createWriteThunk, listState } from '../../shared/thunkHelpers';
import { updateTicket } from './ticketsSlice';
import { readTicketAttachments } from './ticketAttachmentsSlice';

// One GET returns the ticket, its messages and its attachments: three repositories, three slices.
export const fetchTicketDetail = createReadThunk(
  'ticketMessages/fetchTicketDetail',
  (state) => state.verificationAdmin.ticketMessages,
  ticketApi.get, // ticket id
  ({ messages, attachments, history, ...ticket }) => [
    updateTicket(ticket),
    readTicketMessages(messages),
    readTicketAttachments(attachments),
  ],
);

export const sendTicketResponse = createWriteThunk(
  'ticketMessages/send',
  ticketApi.respond, // { id, action, text }
  (data, { id, action }, state) => {
    const ticket = action === 'REOPEN' ? data : data.ticket;
    const actions = ticket ? [updateTicket(ticket)] : [];
    // Only reply and note return a full message; the others are re-read with the ticket.
    const message = action === 'NOTE' ? data : action === 'REPLY' ? data.message : null;
    if (message && state.verificationAdmin.tickets.current?.id === id) actions.push(createTicketMessage(message));
    return actions;
  },
);

const initialState = { ...listState };

const ticketMessagesSlice = createSlice({
  name: 'ticketMessages',
  initialState,
  reducers: {
    createTicketMessage: createRecord(),
    readTicketMessages: readRecords(),
    updateTicketMessage: updateRecord(),
    deleteTicketMessage: deleteRecord(),
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['support']);
    addReadCases(builder, fetchTicketDetail);
    builder.addCase(ticketClosed, () => initialState);
  },
});

export const { createTicketMessage, readTicketMessages, updateTicketMessage, deleteTicketMessage } =
  ticketMessagesSlice.actions;
export default ticketMessagesSlice.reducer;
