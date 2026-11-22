import { configureStore } from '@reduxjs/toolkit';
import chatReducer from '../features/chat/chatSlice';
import {
  cropsSlice,
  tasksSlice,
  usersSlice,
  issuesSlice,
  resourcesSlice,
  suggestionsSlice,
  inspectionRequestsSlice,
  currentUserSlice,
  farmerOnboardingSlice,
  supervisionStatusSlice,
  farmerAttendanceLocationSlice,
  warningsPageSlice,
} from '../features/farmerDashboard/farmerDashboardSlices';
import { agriCatalogReducer } from '../features/resources/agriCatalogSlice';
import { farmerWorkersReducer } from '../features/farmerWorkers/farmerWorkersSlice';
import verificationAdminReducer from '../features/verificationAdmin/reducer';
import { sessionEnded } from '../features/verificationAdmin/lifecycle';
import { sessionStarted, sessionUserUpdated } from '../features/verificationAdmin/slices/sessionSlice';
import { connectMemorySession } from '../services/storage';

export const store = configureStore({
  reducer: {
    chat: chatReducer,
    farmerCrops: cropsSlice.reducer,
    farmerTasks: tasksSlice.reducer,
    farmerUsers: usersSlice.reducer,
    farmerIssues: issuesSlice.reducer,
    farmerResources: resourcesSlice.reducer,
    farmerSuggestions: suggestionsSlice.reducer,
    farmerInspectionRequests: inspectionRequestsSlice.reducer,
    farmerSupervision: supervisionStatusSlice.reducer,
    farmerCurrentUser: currentUserSlice.reducer,
    farmerAttendanceLocation: farmerAttendanceLocationSlice.reducer,
    farmerWorkers: farmerWorkersReducer,
    farmerOnboarding: farmerOnboardingSlice.reducer,
    farmerWarningsPage: warningsPageSlice.reducer,
    agriCatalog: agriCatalogReducer,
    verificationAdmin: verificationAdminReducer,
  },
});

// The Verification Admin's session is kept in this store (memory), not in localStorage.
connectMemorySession({
  read: () => store.getState().verificationAdmin.session,
  start: (session) => store.dispatch(sessionStarted(session)),
  update: (user) => store.dispatch(sessionUserUpdated(user)),
  end: () => store.dispatch(sessionEnded()),
});
