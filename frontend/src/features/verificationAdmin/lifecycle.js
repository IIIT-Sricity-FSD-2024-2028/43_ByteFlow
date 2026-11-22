// Actions that clear state when the admin moves between components.
import { createAction } from '@reduxjs/toolkit';
import { sessionEnded } from '../auth/slices/accountSlice';

export const sectionCleared = createAction('verificationAdmin/sectionCleared'); // payload: section id
export const dashboardCleared = createAction('verificationAdmin/dashboardCleared');
export const ticketClosed = createAction('verificationAdmin/ticketClosed');
export { sessionEnded } from '../auth/slices/accountSlice';

/** Return a slice to its initial state when one of its sections, or the whole dashboard, closes. */
export function addClearCases(builder, initialState, sections = []) {
  builder
    .addCase(sectionCleared, (state, { payload }) => (sections.includes(payload) ? initialState : state))
    .addCase(dashboardCleared, () => initialState)
    .addCase(sessionEnded, () => initialState);
}
