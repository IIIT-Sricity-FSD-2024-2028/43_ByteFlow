import { combineReducers, configureStore } from '@reduxjs/toolkit';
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
import { readAccount, sessionEnded, updateAccount } from '../features/auth/slices/accountSlice';
import { createSessionMiddleware, isAccountChange } from '../features/auth/sessionMiddleware';
import { connectMemorySession } from '../services/storage';

const appReducer = combineReducers({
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

// Changing account empties every slice. Only the developer test date is kept.
function rootReducer(state, action) {
  const next = state && isAccountChange(action) ? { auth: { clock: state.auth.clock } } : state;
  return appReducer(next, action);
}

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefault) => getDefault().concat(createSessionMiddleware()),
});

// The session of Farmer, Worker, Supervisor and Verification Admin is kept in
// this store (memory), not in localStorage.
connectMemorySession({
  read: () => store.getState().auth.account,
  testDate: () => store.getState().auth.clock.testDate,
  subscribe: (listener) => store.subscribe(listener),
  start: (session) => store.dispatch(readAccount({ user: session.user })),
  update: (user) => store.dispatch(updateAccount(user)),
  end: () => store.dispatch(sessionEnded()),
});
