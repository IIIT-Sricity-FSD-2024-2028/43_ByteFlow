# Crop Planning & Crop Timelines: Redux Architecture

This guide explains how Redux Toolkit manages all state, server calls, and workflows across **Crop Planning**, **Farmer Crop Timelines**, **Supervisor Crop Timelines**, **Plots & Soil Tests**, and **Crop History**.

---

## 1. Top-Level Store Keys

Configured in [`frontend/src/app/store.js`](frontend/src/app/store.js):

| Store Key | Feature Folder | Purpose |
|---|---|---|
| `farmerCrops` | `frontend/src/features/crops/` | Legacy and plan-linked crop records (`CropsRepository`), single-crop detail (`current`), and legacy crop timeline preview (`timelinePreview`). |
| `cropPlanning` | `frontend/src/features/cropPlanning/` | Smart crop planning repositories (`refCrops`, `plots`, `soilTests`, `plans`, `versions`, `events`, `progress`, `history`, `supervisedFarmers`), computed `land` allocation, `planUi` loader, `wizard`, `report`, and transient `ui` state. |
| `auth` | `frontend/src/features/auth/` | In-memory authenticated user (`account.user`, `account.token`) and developer simulated clock. No passwords, tokens, or OTPs are ever stored in `cropPlanning` or `farmerCrops`, nor in `localStorage`. |

---

## 2. Data Flow

Every read and write follows one unidirectional Redux flow:

```text
Component (useDispatch / useCropPlanningPage)
   │
   ▼ dispatch(asyncThunk)
Thunk (features/crops/slices.js or features/cropPlanning/slices.js)
   │
   ▼ calls API wrapper
API Layer (features/crops/api.js or features/cropPlanning/api.js -> services/apiClient.js)
   │
   ▼ HTTP request (JWT + role/user headers attached by apiClient)
Backend Controller & Service (CropsController / CropPlanningController / UsersController)
   │
   ▼ TypeORM Repository -> PostgreSQL
   │
   ▼ JSON response returns to thunk
Thunk dispatches CRUD reducer(s) (create / read / update / delete)
   │
   ▼ Store updates immutably via Immer
Selector (selectCrops / selectCropPlanning / selectAccount)
   │
   ▼ useSelector re-renders
Component (pure JSX, zero local copies of server data)
```

Real-time Socket.IO events (`crop-plans:change`, `crops:change`) trigger the same Redux read thunks so farmer and supervisor views stay synchronized without full page reloads.

---

## 3. Important Files

### Redux State & API Layer
- [`frontend/src/app/store.js`](frontend/src/app/store.js) — Combines `farmerCrops` and `cropPlanning` with `rootReducer` (which clears all slices on account change / logout) and `createSessionMiddleware` (which drops stale responses from prior sessions).
- [`frontend/src/features/crops/api.js`](frontend/src/features/crops/api.js) — Backend calls for `/crops` and `/crops/:id/timeline*`.
- [`frontend/src/features/crops/slices.js`](frontend/src/features/crops/slices.js) — `farmerCrops` slice (`create`, `read`, `update`, `delete` + detail/timeline helpers) and all crop/timeline async thunks.
- [`frontend/src/features/cropPlanning/api.js`](frontend/src/features/cropPlanning/api.js) — Backend calls for `/crop-planning/*` and `/users/supervisor/:id/farmers`.
- [`frontend/src/features/cropPlanning/slices.js`](frontend/src/features/cropPlanning/slices.js) — Repository slices via `createRepositorySlice`, `land`, `planUi`, `wizard`, `report`, `ui`, and workflow thunks.
- [`frontend/src/features/cropPlanning/reducer.js`](frontend/src/features/cropPlanning/reducer.js) — Combines all `cropPlanning` sub-reducers.
- [`frontend/src/features/cropPlanning/useCropPlanningPage.js`](frontend/src/features/cropPlanning/useCropPlanningPage.js) — Runs page load thunks on mount and dispatches `cropPlanning/dashboardCleared` on unmount.
- [`frontend/src/features/shared/repositorySlice.js`](frontend/src/features/shared/repositorySlice.js), [`crudReducers.js`](frontend/src/features/shared/crudReducers.js), [`thunkHelpers.js`](frontend/src/features/shared/thunkHelpers.js), [`lifecycle.js`](frontend/src/features/shared/lifecycle.js) — Shared repository factory ensuring every entity slice has all four CRUD reducers and request-ID race guards.

### Pages & Components
- [`frontend/src/pages/farmer/CropPlanning/CropPlanning.jsx`](frontend/src/pages/farmer/CropPlanning/CropPlanning.jsx) — Farmer crop records & linked plan status/actions, plus legacy crop add/edit/delete with land allocation checks.
- [`frontend/src/pages/farmer/CropTimeline/CropTimeline.jsx`](frontend/src/pages/farmer/CropTimeline/CropTimeline.jsx) — Farmer crop timeline view: displays plan-backed interactive progress table or legacy timeline with supervisor request button.
- [`frontend/src/pages/CropTimelines/CropTimelines.jsx`](frontend/src/pages/CropTimelines/CropTimelines.jsx) — Supervisor timeline builder/viewer grouped by assigned farmer, rendered in pure React + Redux (no `window.*` globals, no `dangerouslySetInnerHTML`, no `getSession()`).
- [`frontend/src/pages/farmer/CropPlans/FarmerCropPlans.jsx`](frontend/src/pages/farmer/CropPlans/FarmerCropPlans.jsx) — Farmer crop plans list, status counts, and crop history table.
- [`frontend/src/pages/farmer/CropPlans/CropPlanWizard.jsx`](frontend/src/pages/farmer/CropPlans/CropPlanWizard.jsx) — 3-step crop planning wizard (Crop & sowing → Farm checks → Timeline preview) with season detection, soil/rotation/budget checks, and recommendations.
- [`frontend/src/pages/farmer/CropPlans/FarmerPlanDetail.jsx`](frontend/src/pages/farmer/CropPlans/FarmerPlanDetail.jsx) — Farmer plan detail: submit, withdraw, accept, request revision/modification, request/confirm cancellation, complete cycle, version diff.
- [`frontend/src/pages/supervisor/CropPlans/SupervisorCropPlans.jsx`](frontend/src/pages/supervisor/CropPlans/SupervisorCropPlans.jsx) — Supervisor crop plans queue filtered by action needed.
- [`frontend/src/pages/supervisor/CropPlans/SupervisorPlanDetail.jsx`](frontend/src/pages/supervisor/CropPlans/SupervisorPlanDetail.jsx) — Supervisor plan verification, inline timeline editor, approve/send, request changes, modification/cancellation decisions.
- [`frontend/src/features/cropPlanning/PlotsSoilCard.jsx`](frontend/src/features/cropPlanning/PlotsSoilCard.jsx) — Farm plots and soil test CRUD inside farmer profile settings.
- [`frontend/src/features/cropPlanning/CropPlanningHistoryReport.jsx`](frontend/src/features/cropPlanning/CropPlanningHistoryReport.jsx) — Supervisor report of a farmer's crop plans, soil tests, and crop history.
- [`frontend/src/pages/FarmerDashboard/components/CropsList.jsx`](frontend/src/pages/FarmerDashboard/components/CropsList.jsx) — Presentational dashboard widget fed by `state.farmerCrops.items`.
- [`frontend/src/pages/CropPlanning/CropPlanning.jsx`](frontend/src/pages/CropPlanning/CropPlanning.jsx) & [`CropDetail.jsx`](frontend/src/pages/CropPlanning/CropDetail.jsx) — Legacy crop overview/detail views wired to `farmerCrops` Redux state instead of mock data.

---

## 4. Repository-Wise CRUD-to-Backend Mapping

Every repository slice implements all four CRUD reducers (`create`, `read`, `update`, `delete`). Where the backend exposes fewer than four operations (for example, immutable audit logs or reference catalogs), the unbacked operations exist as reducer-only actions to preserve uniform repository semantics.

| Store Path | Backend Entity / Repository | Create | Read | Update | Delete |
|---|---|---|---|---|---|
| `farmerCrops` | `Crop` (`CropsRepository`) | `POST /crops` (`createCrop`) | `GET /crops` (`fetchCrops`), `GET /crops/:id` (`fetchCropById`), `GET /crops/:id/timeline` (`fetchCropTimeline`) | `PUT /crops/:id` (`updateCrop`), `PUT /crops/:id/timeline` (`saveCropTimeline`), `POST /crops/:id/timeline/confirm` (`confirmCropTimeline`), `POST /crops/:id/timeline/request` (`requestCropTimeline`) | `DELETE /crops/:id` (`deleteCrop`) |
| `cropPlanning.refCrops` | `RefCrop` (`ReferenceService`) | *Reducer-only* (read-only catalog) | `GET /crop-planning/reference/crops` (`fetchRefCrops`) | *Reducer-only* (read-only catalog) | *Reducer-only* (read-only catalog) |
| `cropPlanning.plots` | `FarmPlot` (`PlotsService`) | `POST /crop-planning/plots` (`createPlot`) | `GET /crop-planning/plots` (`fetchPlots`) | `PUT /crop-planning/plots/:id` (`updatePlot`) | `DELETE /crop-planning/plots/:id` (`deletePlot`) |
| `cropPlanning.soilTests` | `SoilTest` (`PlotsService`) | `POST /crop-planning/plots/:plotId/soil-tests` (`createSoilTest`) | `GET /crop-planning/soil-tests` (`fetchSoilTests`) | `PUT /crop-planning/soil-tests/:id` (`updateSoilTest`) | `DELETE /crop-planning/soil-tests/:id` (`deleteSoilTest`) |
| `cropPlanning.plans` | `CropPlan` (`PlansService`) | `POST /crop-planning/plans` (`createPlan`) | `GET /crop-planning/plans` (`fetchPlans`), `GET /crop-planning/plans/:id` (`fetchPlanDetail`) | `PUT /crop-planning/plans/:id` (`updatePlan`) & workflow actions (`submit`, `withdraw`, `approve`, `request-changes`, `accept`, `request-revision`, `cancel`, `request-cancellation`, `approve-cancellation`, `decline-cancellation`, `decline-modification`, `complete`) | `DELETE /crop-planning/plans/:id` (`deletePlan`) |
| `cropPlanning.versions` | `CropPlanVersion` (`PlansService`) | *Populated via plan detail/writes* (`read`/`create` reducers; backend inserts append-only versions) | `GET /crop-planning/plans/:id` (`fetchPlanDetail` -> `versionsRepo.actions.read`) | *Reducer-only* (versions are immutable audit snapshots) | *Reducer-only* (versions are never deleted individually) |
| `cropPlanning.events` | `CropPlanEvent` (`PlansService`) | *Populated via plan detail/writes* (backend inserts append-only audit rows) | `GET /crop-planning/plans/:id` (`fetchPlanDetail` -> `eventsRepo.actions.read`) | *Reducer-only* (audit trail is immutable) | *Reducer-only* (audit trail is never deleted) |
| `cropPlanning.progress` | `CropPlanProgress` (`PlansService`) | `PATCH /crop-planning/plans/:id/progress/:activityId` (`saveProgress` -> `create` upsert keyed by `activityId`) | `GET /crop-planning/plans/:id` (`fetchPlanDetail` -> `progressRepo.actions.read`) | `PATCH /crop-planning/plans/:id/progress/:activityId` (`update` reducer / upsert) | *Reducer-only* (progress records are preserved) |
| `cropPlanning.history` | `CropHistory` (`PlotsService` / `PlansService`) | *Backend inserts on `completePlan`* | `GET /crop-planning/history` (`fetchHistory`) | *Reducer-only* (historical records are immutable) | *Reducer-only* (historical records are not deleted from UI) |
| `cropPlanning.supervisedFarmers` | `User` (`UsersService`) | *Reducer-only* (assigned farmers managed via onboarding) | `GET /users/supervisor/:supervisorId/farmers` (`fetchSupervisedFarmers`) | *Reducer-only* | *Reducer-only* |

### Non-Repository Sub-Slices in `cropPlanning`
- `land`: Computed land allocation summary (`GET /crop-planning/land`) from `LandService` (total registered land, allocated area, remaining free area).
- `planUi`: Single-plan detail loading/error state with `requestId` race guard.
- `wizard`: Multi-step form state (`form`, `overrides`), debounced `assessment` (`POST /crop-planning/assess`), `recommendations` (`POST /crop-planning/recommendations`), and `preview` (`POST /crop-planning/timeline-preview`).
- `report`: Selected `farmerId` and composite report (`GET /crop-planning/reports/farmers/:farmerId`).
- `ui`: Transient UI state (`step`, `search`, `pickerOpen`, `calendarMonth`, `busy`, `error`, `notice`, `dialog`, `selectedVersionId`, `selectedActivities`, `draftActivities`, `showForm`).

---

## 5. State Retention & Cleanup Rules

| Lifecycle Event | What Is Retained | What Is Cleared | Why |
|---|---|---|---|
| **Navigation between crop pages** (`/farmer/crops` ↔ `/farmer/crop-timeline` ↔ `/farmer/crop-plans`) | `farmerCrops.items` stays in memory (refreshed on mount/socket). | `cropPlanning` transient page state (`wizard`, `ui`, `planUi`, `plans.current`, `versions`, `events`, `progress`, `report`) clears on unmount via `cropPlanning/dashboardCleared`; `farmerCrops.current` and `farmerCrops.timelinePreview` clear on modal/page unmount. | Keeps shared crop list available across workspace screens without stale wizard inputs, open dialogs, or another plan's versions/progress leaking into the next screen. |
| **Tab / filter changes** (e.g., `SupervisorCropPlans` filter tabs or `PlotsSoilCard` plot switch) | Loaded `plans.items` / `plots.items` remain cached. | Switching plot in `PlotsSoilCard` updates `ui.plotId` and fetches that plot's `soilTests`; changing filter tabs updates `ui.showForm` without refetching or wiping records. | Prevents unnecessary network traffic and flicker while filtering already-loaded records. |
| **Modal / form closure** (`CropPlanning` crop modal, `CropTimelines` editor/view modal, `PlotsSoilCard` plot/test/delete dialogs, `PlanDetail` reason dialogs) | Underlying `items` lists remain in store. | Local/UI modal fields (`draftActivities`, `eventRows`, `ui.dialog`, `ui.error`, `farmerCrops.current`, `farmerCrops.timelinePreview`) reset immediately. | Ensures discarded edits or errors never reappear when reopening a modal for a different record. |
| **Logout / account switch** (`account/sessionEnded` or `isAccountChange`) | Only `auth.clock` (developer test date) is preserved in `rootReducer`. | Entire Redux store (`farmerCrops`, `cropPlanning`, `auth.account`, etc.) resets to initial state; `createSessionMiddleware` drops any late in-flight thunk responses from the previous session; socket disconnects. | Guarantees complete tenant/role isolation in memory with zero `localStorage` persistence. |
