// Actions that clear Verification Admin state when the admin moves between components.
import { createAction } from '@reduxjs/toolkit';
import { createLifecycle } from '../shared/lifecycle';

export { sessionEnded } from '../auth/slices/accountSlice';
export const { sectionCleared, dashboardCleared, addClearCases } = createLifecycle('verificationAdmin');
export const ticketClosed = createAction('verificationAdmin/ticketClosed');
