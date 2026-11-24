import { combineReducers } from '@reduxjs/toolkit';
import { taskBoardReducers } from './slices';

// state.taskBoard.{farmerTasks, openTasks, myClaims, ui}
export default combineReducers(taskBoardReducers);
