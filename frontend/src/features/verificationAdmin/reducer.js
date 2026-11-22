// state.verificationAdmin: one slice per repository, plus login and ui.
import { combineReducers } from '@reduxjs/toolkit';
import verifications from './slices/verificationsSlice';
import supervisors from './slices/supervisorsSlice';
import auditLogs from './slices/auditLogsSlice';
import tickets from './slices/ticketsSlice';
import ticketMessages from './slices/ticketMessagesSlice';
import ticketAttachments from './slices/ticketAttachmentsSlice';
import notifications from './slices/notificationsSlice';
import login from './slices/loginSlice';
import ui from './slices/uiSlice';

export default combineReducers({
  verifications,
  supervisors,
  auditLogs,
  tickets,
  ticketMessages,
  ticketAttachments,
  notifications,
  login,
  ui,
});
