// Actions that clear Super Admin state when the admin moves between pages.
import { createAction } from '@reduxjs/toolkit';
import { createLifecycle } from '../shared/lifecycle';

export { sessionEnded } from '../auth/slices/accountSlice';
export const { sectionCleared, dashboardCleared, addClearCases } = createLifecycle('superAdmin');
export const modalClosed = createAction('superAdmin/modalClosed');
