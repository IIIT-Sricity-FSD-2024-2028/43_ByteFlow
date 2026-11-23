// state.operationsAdmin: three repository slices, two read-only monitor slices, and ui.
import { combineReducers } from '@reduxjs/toolkit';
import systemErrors from './slices/systemErrorsSlice';
import incidents from './slices/incidentsSlice';
import alerts from './slices/alertsSlice';
import { health, overview } from './slices/monitorSlices';
import ui from './slices/uiSlice';

export default combineReducers({
  systemErrors,
  incidents,
  alerts,
  overview: overview.reducer,
  health: health.reducer,
  ui,
});
