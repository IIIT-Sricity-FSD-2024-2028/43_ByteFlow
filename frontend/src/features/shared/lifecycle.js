// Actions that clear a dashboard's state when the admin moves between components.
import { createAction } from '@reduxjs/toolkit';
import { sessionEnded } from '../auth/slices/accountSlice';

/** One set per dashboard, so clearing one dashboard never touches another. */
export function createLifecycle(dashboard) {
  const sectionCleared = createAction(`${dashboard}/sectionCleared`); // payload: section id
  const dashboardCleared = createAction(`${dashboard}/dashboardCleared`);

  /** Return a slice to its initial state when one of its sections, or the whole dashboard, closes. */
  function addClearCases(builder, initialState, sections = []) {
    builder
      .addCase(sectionCleared, (state, { payload }) => (sections.includes(payload) ? initialState : state))
      .addCase(dashboardCleared, () => initialState)
      .addCase(sessionEnded, () => initialState);
  }

  return { sectionCleared, dashboardCleared, addClearCases };
}
