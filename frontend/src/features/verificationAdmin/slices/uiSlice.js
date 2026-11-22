// What is on screen: tab, filters, modals, drafts. These are not database records.
import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import { dashboardCleared, sectionCleared, sessionEnded, ticketClosed } from '../lifecycle';
import { processVerification } from './verificationsSlice';
import { approveSupervisor, rejectSupervisor } from './supervisorsSlice';
import { sendTicketResponse } from './ticketMessagesSlice';

const RESPONSE_SENT = {
  REPLY: 'Response sent to customer successfully.',
  RESOLVE: 'Ticket marked as resolved and response sent to the customer.',
  REQUEST_INFO: 'Information requested from the customer.',
  NOTE: 'Internal note recorded (visible only to staff).',
  REOPEN: 'Ticket reopened successfully.',
};

const initialFilters = {
  queue: { search: '', type: '', status: '', sort: 'recent' },
  supervisors: { search: '', status: '', sort: 'recent' },
  history: { search: '', action: '', sort: 'recent' },
  support: { search: '', status: '', priority: '' },
};
const initialResponse = { action: 'REPLY', text: '', sending: false, feedback: '', error: '' };

const initialState = {
  isOpen: false,
  section: 'dashboard',
  filters: initialFilters,
  approvalTarget: null,
  rejectTarget: null,
  rejectReason: '',
  saving: false,
  successMessage: '',
  previewDoc: null,
  previewUrl: '',
  response: initialResponse,
};

const saveThunks = [processVerification, approveSupervisor, rejectSupervisor];

const uiSlice = createSlice({
  name: 'verificationUi',
  initialState,
  reducers: {
    dashboardOpened(state) {
      state.isOpen = true;
    },
    setSection(state, { payload }) {
      state.section = payload;
    },
    setFilter(state, { payload: { section, name, value } }) {
      state.filters[section][name] = value;
    },
    setApprovalTarget(state, { payload }) {
      state.approvalTarget = payload;
    },
    setRejectTarget(state, { payload }) {
      state.rejectTarget = payload;
      state.rejectReason = '';
    },
    setRejectReason(state, { payload }) {
      state.rejectReason = payload;
    },
    setSuccessMessage(state, { payload }) {
      state.successMessage = payload;
    },
    setPreviewDoc(state, { payload }) {
      state.previewDoc = payload;
      state.previewUrl = '';
    },
    setPreviewUrl(state, { payload }) {
      state.previewUrl = payload;
    },
    setResponseAction(state, { payload }) {
      state.response.action = payload;
    },
    setResponseText(state, { payload }) {
      state.response.text = payload;
    },
    setResponseError(state, { payload }) {
      state.response.error = payload;
    },
  },
  extraReducers(builder) {
    builder
      .addCase(dashboardCleared, () => initialState)
      .addCase(sessionEnded, () => initialState)
      .addCase(sectionCleared, (state, { payload }) => {
        if (initialFilters[payload]) state.filters[payload] = initialFilters[payload];
      })
      .addCase(ticketClosed, (state) => {
        state.response = initialResponse;
      })
      .addCase(sendTicketResponse.pending, (state) => {
        Object.assign(state.response, { sending: true, error: '', feedback: '' });
      })
      .addCase(sendTicketResponse.fulfilled, (state, { meta }) => {
        // After closing the modal `sending` is false, so a late answer is ignored.
        if (!state.response.sending) return;
        Object.assign(state.response, { sending: false, text: '', feedback: RESPONSE_SENT[meta.arg.action] });
      })
      .addCase(sendTicketResponse.rejected, (state, { payload }) => {
        if (!state.response.sending) return;
        Object.assign(state.response, { sending: false, error: payload || 'Failed to submit response.' });
      })
      .addMatcher(isAnyOf(...saveThunks.map((thunk) => thunk.pending)), (state) => {
        state.saving = true;
      })
      .addMatcher(
        isAnyOf(...saveThunks.flatMap((thunk) => [thunk.fulfilled, thunk.rejected])),
        (state) => {
          state.saving = false;
        },
      );
  },
});

export const {
  dashboardOpened,
  setSection,
  setFilter,
  setApprovalTarget,
  setRejectTarget,
  setRejectReason,
  setSuccessMessage,
  setPreviewDoc,
  setPreviewUrl,
  setResponseAction,
  setResponseText,
  setResponseError,
} = uiSlice.actions;
export default uiSlice.reducer;
