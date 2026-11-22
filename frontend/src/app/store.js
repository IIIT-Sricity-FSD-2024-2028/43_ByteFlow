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
  warningsPageSlice,
} from '../features/farmerDashboard/farmerDashboardSlices';
import { agriCatalogReducer } from '../features/resources/agriCatalogSlice';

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
    farmerOnboarding: farmerOnboardingSlice.reducer,
    farmerWarningsPage: warningsPageSlice.reducer,
    agriCatalog: agriCatalogReducer,
  },
});
