// Actions that clear Operations Admin state when the admin moves between components.
import { createAction } from '@reduxjs/toolkit';
import { createLifecycle } from '../shared/lifecycle';

export { sessionEnded } from '../auth/slices/accountSlice';
export const { sectionCleared, dashboardCleared, addClearCases } = createLifecycle('operationsAdmin');
export const modalClosed = createAction('operationsAdmin/modalClosed');
