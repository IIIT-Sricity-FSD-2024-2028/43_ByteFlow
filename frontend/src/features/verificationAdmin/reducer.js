// state.verificationAdmin: one slice per repository, plus session and ui.
import { combineReducers } from '@reduxjs/toolkit';
import verifications from './slices/verificationsSlice';
import supervisors from './slices/supervisorsSlice';
import auditLogs from './slices/auditLogsSlice';
import tickets from './slices/ticketsSlice';
import ticketMessages from './slices/ticketMessagesSlice';
import ticketAttachments from './slices/ticketAttachmentsSlice';
import notifications from './slices/notificationsSlice';
import session from './slices/sessionSlice';
import ui from './slices/uiSlice';

export default combineReducers({
  verifications,
  supervisors,
  auditLogs,
  tickets,
  ticketMessages,
  ticketAttachments,
  notifications,
  session,
  ui,
});
