import { createSelector } from '@reduxjs/toolkit';

export const selectErrors = (state) => state.technicalAdmin.errors;
export const selectSecurityEvents = (state) => state.technicalAdmin.securityEvents;
export const selectHealth = (state) => state.technicalAdmin.health;
export const selectApiMetrics = (state) => state.technicalAdmin.apiMetrics;
export const selectConfiguration = (state) => state.technicalAdmin.configuration;
export const selectUi = (state) => state.technicalAdmin.ui;

const time = (item) => new Date(item.timestamp || item.createdAt || 0).getTime();
const newestFirst = (items) => [...items].sort((a, b) => time(b) - time(a));

// Sorted here instead of trusting the response order: the old page reversed the
// newest-first list, so "Latest Error" showed the oldest one.
export const selectErrorsNewestFirst = createSelector([(state) => selectErrors(state).items], newestFirst);
export const selectSecurityNewestFirst = createSelector(
  [(state) => selectSecurityEvents(state).items],
  newestFirst,
);
