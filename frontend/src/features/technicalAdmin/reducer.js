// state.technicalAdmin: two repository slices, three read-only monitor slices, and ui.
import { combineReducers } from '@reduxjs/toolkit';
import errors from './slices/errorsSlice';
import securityEvents from './slices/securityEventsSlice';
import { apiMetrics, configuration, health } from './slices/monitorSlices';
import ui from './slices/uiSlice';

export default combineReducers({
  errors,
  securityEvents,
  health: health.reducer,
  apiMetrics: apiMetrics.reducer,
  configuration: configuration.reducer,
  ui,
});
