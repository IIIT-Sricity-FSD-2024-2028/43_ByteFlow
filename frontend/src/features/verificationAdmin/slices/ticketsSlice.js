// Repository: SupportTicket
import { createSlice } from '@reduxjs/toolkit';
import { ticketApi } from '../api';
import { createRecord, deleteRecord, readRecords, updateRecord } from '../crudReducers';
import { addClearCases, ticketClosed } from '../lifecycle';
import { addReadCases, createReadThunk, listState } from '../thunkHelpers';

export const fetchTickets = createReadThunk(
  'tickets/fetchAll',
  'tickets',
  ticketApi.list,
  (data) => [readTickets(data)],
);

const initialState = { ...listState, current: null };

const ticketsSlice = createSlice({
  name: 'tickets',
  initialState,
  reducers: {
    createTicket: createRecord(),
    readTickets: readRecords(),
    updateTicket: updateRecord(),
    deleteTicket: deleteRecord(),

    openTicket(state, { payload }) {
      state.current = payload;
    },
  },
  extraReducers(builder) {
    addClearCases(builder, initialState, ['support']);
    addReadCases(builder, fetchTickets);
    builder.addCase(ticketClosed, (state) => {
      state.current = null;
    });
  },
});

export const { createTicket, readTickets, updateTicket, deleteTicket, openTicket } = ticketsSlice.actions;
export default ticketsSlice.reducer;
