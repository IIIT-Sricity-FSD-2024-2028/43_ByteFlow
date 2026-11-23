import { combineReducers } from '@reduxjs/toolkit';
import { cropPlanningReducers } from './slices';

// state.cropPlanning.{refCrops, plots, soilTests, plans, versions, events, progress, history, planUi, wizard, report}
export default combineReducers(cropPlanningReducers);
