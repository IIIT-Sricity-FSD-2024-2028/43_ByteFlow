// state.superAdmin: five repository slices, the overview counts, and ui.
import { combineReducers } from '@reduxjs/toolkit';
import users from './slices/usersSlice';
import auditLogs from './slices/auditLogsSlice';
import escalations from './slices/escalationsSlice';
import permissions from './slices/permissionsSlice';
import transactions from './slices/transactionsSlice';
import overview from './slices/overviewSlice';
import ui from './slices/uiSlice';

export default combineReducers({ users, auditLogs, escalations, permissions, transactions, overview, ui });
