// Actions that clear Technical Admin state when the admin moves between components.
import { createAction } from '@reduxjs/toolkit';
import { createLifecycle } from '../shared/lifecycle';

export { sessionEnded } from '../auth/slices/accountSlice';
export const { sectionCleared, dashboardCleared, addClearCases } = createLifecycle('technicalAdmin');
export const errorClosed = createAction('technicalAdmin/errorClosed');
