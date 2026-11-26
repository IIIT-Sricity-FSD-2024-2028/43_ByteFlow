// state.<name> for every feature, plus the rule that an account change empties
// the whole store. Kept apart from the store instance so tests can build an
// isolated store with the same composition the app runs.
import { combineReducers } from '@reduxjs/toolkit';
import chatReducer from '../features/chat/chatSlice';
import {
  cropsSlice,
  tasksSlice,
  usersSlice,
  issuesSlice,
  resourcesSlice,
  suggestionsSlice,
  inspectionRequestsSlice,
  visitQuotaSlice,
  currentUserSlice,
  farmerOnboardingSlice,
  supervisionStatusSlice,
  farmerAttendanceLocationSlice,
  warningsPageSlice,
} from '../features/farmerDashboard/farmerDashboardSlices';
import { agriCatalogReducer } from '../features/resources/agriCatalogSlice';
import farmWeatherReducer from '../features/farmWeather/weatherSlice';
import {
  farmerAttendanceRepository,
  farmerLeavesRepository,
  messagesRepository,
  workerManagementUiReducer,
  workerPaymentsRepository,
  workerRequestsRepository,
  workerWagesRepository,
} from '../features/farmerWorkers/repositories';
import verificationAdminReducer from '../features/verificationAdmin/reducer';
import technicalAdminReducer from '../features/technicalAdmin/reducer';
import operationsAdminReducer from '../features/operationsAdmin/reducer';
import superAdminReducer from '../features/superAdmin/reducer';
import notificationsReducer from '../features/notifications/notificationsSlice';
import cropPlanningReducer from '../features/cropPlanning/reducer';
import taskBoardReducer from '../features/taskBoard/reducer';
import authReducer from '../features/auth/reducer';
import { isAccountChange } from '../features/auth/sessionMiddleware';

/**
 * The combined feature reducers. Exported so a test can assert the shape of the
 * store without building one (see __tests__/store.test.js).
 */
export const appReducer = combineReducers({
  chat: chatReducer,
  farmerCrops: cropsSlice.reducer,
  tasks: tasksSlice.reducer,
  farmerUsers: usersSlice.reducer,
  farmerIssues: issuesSlice.reducer,
  farmerResources: resourcesSlice.reducer,
  farmerSuggestions: suggestionsSlice.reducer,
  farmerInspectionRequests: inspectionRequestsSlice.reducer,
  farmerVisitQuota: visitQuotaSlice.reducer,
  farmerSupervision: supervisionStatusSlice.reducer,
  // Status of the /auth/me hydration. The signed-in user itself lives only in
  // state.auth.account.user, so no page can read a stale second copy.
  currentUser: currentUserSlice.reducer,
  farmerAttendanceLocation: farmerAttendanceLocationSlice.reducer,
  farmerWorkerRequests: workerRequestsRepository.reducer,
  farmerWorkerPayments: workerPaymentsRepository.reducer,
  farmerAttendance: farmerAttendanceRepository.reducer,
  farmerLeaves: farmerLeavesRepository.reducer,
  workerWages: workerWagesRepository.reducer,
  messages: messagesRepository.reducer,
  farmerWorkersUi: workerManagementUiReducer,
  farmerOnboarding: farmerOnboardingSlice.reducer,
  farmerWarningsPage: warningsPageSlice.reducer,
  agriCatalog: agriCatalogReducer,
  farmWeather: farmWeatherReducer,
  verificationAdmin: verificationAdminReducer,
  technicalAdmin: technicalAdminReducer,
  operationsAdmin: operationsAdminReducer,
  superAdmin: superAdminReducer,
  notifications: notificationsReducer,
  cropPlanning: cropPlanningReducer,
  taskBoard: taskBoardReducer,
  auth: authReducer,
});

/**
 * Changing account empties every slice so no page can show the previous user's
 * data. Only the developer test date is kept — it belongs to the browser, not
 * to the account.
 */
export function rootReducer(state, action) {
  const next = state && isAccountChange(action) ? { auth: { clock: state.auth.clock } } : state;
  return appReducer(next, action);
}

export default rootReducer;
