# Crop Planning & Crop Timelines: Redux Architecture

This guide explains how Redux Toolkit manages all state, server calls, UI modals/forms, and workflows across **Crop Planning**, **Farmer Crop Timelines**, **Supervisor Crop Timelines**, **Plots & Soil Tests**, and **Crop History**—with **zero `useState`**, **zero `useReducer`**, **zero `useRef`**, **zero `localStorage`/`sessionStorage`**, and **zero direct DOM/window globals**.

---

## 1. Top-Level Store Keys

Configured in [`frontend/src/app/store.js`](frontend/src/app/store.js):

| Store Key | Feature Folder | Purpose |
|---|---|---|
| `farmerCrops` | `frontend/src/features/crops/` | Legacy and plan-linked crop records (`CropsRepository`), single-crop detail (`current`), and legacy crop timeline preview (`timelinePreview`). |
| `cropPlanning` | `frontend/src/features/cropPlanning/` | Smart crop planning repositories (`refCrops`, `plots`, `soilTests`, `plans`, `versions`, `events`, `progress`, `history`, `supervisedFarmers`), computed `land` allocation, `planUi` loader, `wizard`, `report`, and Redux `ui` slice (including `farmerCropPage`, `farmerTimelinePage`, `supervisorTimelinesPage`). |
| `auth` | `frontend/src/features/auth/` | In-memory authenticated user (`account.user`, `account.token`) and developer simulated clock. No passwords, tokens, or OTPs are ever stored in `cropPlanning` or `farmerCrops`, nor in `localStorage`. |

---

## 2. Data Flow

Every read, write, and UI interaction follows one unidirectional Redux flow:

```text
Component (useDispatch / useCropPlanningPage)
   │
   ├─► UI interaction (form typing, modal open/close, selection)
   │      └─► dispatch(uiActions.*) -> cropPlanning.ui reducer -> store -> useSelector -> Component
   │
   └─► Backend read/write
          └─► dispatch(asyncThunk)
                 │
                 ▼
              API Layer (features/crops/api.js or features/cropPlanning/api.js -> services/apiClient.js)
                 │
                 ▼ HTTP (JWT + role/user headers from in-memory session)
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

## 3. Changed & Audited Files

### Redux State & API Layer
- [`frontend/src/app/store.js`](frontend/src/app/store.js) — Combines `farmerCrops` and `cropPlanning` with `rootReducer` (emptying all slices on account change / `sessionEnded`) and `createSessionMiddleware` (dropping stale responses from prior sessions).
- [`frontend/src/features/crops/api.js`](frontend/src/features/crops/api.js) — Endpoint wrappers for `/crops` and `/crops/:id/timeline*` (`list`, `getOne`, `create`, `update`, `remove`, `getTimeline`, `saveTimeline`, `confirmTimeline`, `requestTimeline`).
- [`frontend/src/features/crops/slices.js`](frontend/src/features/crops/slices.js) — `farmerCrops` slice (`create`, `read`, `update`, `delete` + `open`, `readTimeline`, `clearDetail`, `clearTimeline`, `reset`, `clearMutationState`) and async thunks (`fetchCrops`, `fetchCropById`, `createCrop`, `updateCrop`, `deleteCrop`, `fetchCropTimeline`, `requestCropTimeline`, `saveCropTimeline`, `confirmCropTimeline`).
- [`frontend/src/features/cropPlanning/api.js`](frontend/src/features/cropPlanning/api.js) — Endpoint wrappers for `/crop-planning/*` and `/users/supervisor/:id/farmers`.
- [`frontend/src/features/cropPlanning/slices.js`](frontend/src/features/cropPlanning/slices.js) — 9 repository slices via `createRepositorySlice`, `land`, `planUi`, `wizard`, `report`, `ui` (`farmerCropPage`, `farmerTimelinePage`, `supervisorTimelinesPage`), and all workflow thunks.
- [`frontend/src/features/cropPlanning/components.jsx`](frontend/src/features/cropPlanning/components.jsx) — Shared UI components including `ReasonDialog` supporting Redux-controlled message state.
- [`frontend/src/features/cropPlanning/PlotsSoilCard.jsx`](frontend/src/features/cropPlanning/PlotsSoilCard.jsx) — Farm plots & soil tests CRUD using Redux `ui.dialog` confirmation modal (replaced `window.confirm`) and retryable `<ErrorBox>`.
- [`frontend/src/features/cropPlanning/CropPlanningHistoryReport.jsx`](frontend/src/features/cropPlanning/CropPlanningHistoryReport.jsx) — Reads `supervisedFarmers` directly from the `supervisedFarmers` repository slice instead of duplicating farmer lists in `report`.

### Pages & Components
- [`frontend/src/pages/farmer/CropPlanning/CropPlanning.jsx`](frontend/src/pages/farmer/CropPlanning/CropPlanning.jsx) — Farmer crop records & linked plan status/actions, with all crop modal fields, details modal, plan dialogs, and confirmations stored in `cropPlanning.ui.farmerCropPage`.
- [`frontend/src/pages/farmer/CropTimeline/CropTimeline.jsx`](frontend/src/pages/farmer/CropTimeline/CropTimeline.jsx) — Farmer crop timeline view backed by `farmerCrops` + `cropPlanning`, with crop selection stored in `cropPlanning.ui.farmerTimelinePage` and toast notifications via `useToast()`.
- [`frontend/src/pages/CropTimelines/CropTimelines.jsx`](frontend/src/pages/CropTimelines/CropTimelines.jsx) — Supervisor timeline builder/viewer grouped by assigned farmer, rendered in pure React + Redux (`cropPlanning.ui.supervisorTimelinesPage`, `selectAccount`, `useToast()`), eliminating `window.*` globals, `dangerouslySetInnerHTML`, `document.body.style`, `getSession()`, `useState`, and `useRef`.
- [`frontend/src/pages/farmer/CropPlans/FarmerCropPlans.jsx`](frontend/src/pages/farmer/CropPlans/FarmerCropPlans.jsx) — Farmer crop plans list & crop history table with retryable history error display.
- [`frontend/src/pages/farmer/CropPlans/CropPlanWizard.jsx`](frontend/src/pages/farmer/CropPlans/CropPlanWizard.jsx) — 3-step crop planning wizard using `cropPlanning.wizard` and `cropPlanning.ui`.
- [`frontend/src/pages/farmer/CropPlans/FarmerPlanDetail.jsx`](frontend/src/pages/farmer/CropPlans/FarmerPlanDetail.jsx) — Farmer plan detail using `cropPlanning.{plans,versions,events,progress,ui}`.
- [`frontend/src/pages/supervisor/CropPlans/SupervisorCropPlans.jsx`](frontend/src/pages/supervisor/CropPlans/SupervisorCropPlans.jsx) & [`SupervisorPlanDetail.jsx`](frontend/src/pages/supervisor/CropPlans/SupervisorPlanDetail.jsx) — Supervisor verification queue and timeline editor using `cropPlanning`.
- [`frontend/src/pages/CropPlanning/CropPlanning.jsx`](frontend/src/pages/CropPlanning/CropPlanning.jsx) & [`CropDetail.jsx`](frontend/src/pages/CropPlanning/CropDetail.jsx) — Replaced static mock `cropCatalog`/`cropDetails`, `window.alert`, `window.history.back`, and `window.location.hash` with `farmerCrops` Redux state and React Router navigation.
- [`frontend/src/pages/FarmerDashboard/components/CropsList.jsx`](frontend/src/pages/FarmerDashboard/components/CropsList.jsx) — Presentational dashboard widget fed by `state.farmerCrops.items` via `selectDashboardData`.

---

## 4. Repository-Wise CRUD-to-Backend Mapping

Every repository slice implements all four CRUD reducers (`create`, `read`, `update`, `delete`). Where the backend exposes fewer than four operations (such as immutable audit logs, history, or read-only catalogs), the unbacked operations are reducer-only so every repository slice follows the exact same interface.

| Store Path | Backend Entity / Repository | Create | Read | Update | Delete |
|---|---|---|---|---|---|
| `farmerCrops` | `Crop` (`CropsRepository`) | `POST /crops` (`createCrop`) | `GET /crops` (`fetchCrops`), `GET /crops/:id` (`fetchCropById`), `GET /crops/:id/timeline` (`fetchCropTimeline`) | `PUT /crops/:id` (`updateCrop`), `PUT /crops/:id/timeline` (`saveCropTimeline`), `POST /crops/:id/timeline/confirm` (`confirmCropTimeline`), `POST /crops/:id/timeline/request` (`requestCropTimeline`) | `DELETE /crops/:id` (`deleteCrop`) |
| `cropPlanning.refCrops` | `RefCrop` (`ReferenceService`) | *Reducer-only* (read-only catalog) | `GET /crop-planning/reference/crops` (`fetchRefCrops`) | *Reducer-only* (read-only catalog) | *Reducer-only* (read-only catalog) |
| `cropPlanning.plots` | `FarmPlot` (`PlotsService`) | `POST /crop-planning/plots` (`createPlot`) | `GET /crop-planning/plots` (`fetchPlots`) | `PUT /crop-planning/plots/:id` (`updatePlot`) | `DELETE /crop-planning/plots/:id` (`deletePlot`) |
| `cropPlanning.soilTests` | `SoilTest` (`PlotsService`) | `POST /crop-planning/plots/:plotId/soil-tests` (`createSoilTest`) | `GET /crop-planning/soil-tests` (`fetchSoilTests`) | `PUT /crop-planning/soil-tests/:id` (`updateSoilTest`) | `DELETE /crop-planning/soil-tests/:id` (`deleteSoilTest`) |
| `cropPlanning.plans` | `CropPlan` (`PlansService`) | `POST /crop-planning/plans` (`createPlan`) | `GET /crop-planning/plans` (`fetchPlans`), `GET /crop-planning/plans/:id` (`fetchPlanDetail`) | `PUT /crop-planning/plans/:id` (`updatePlan`) & workflow thunks (`submitPlan`, `withdrawPlan`, `approvePlan`, `requestPlanChanges`, `acceptPlan`, `requestPlanRevision`, `cancelPlan`, `requestPlanCancellation`, `approvePlanCancellation`, `declinePlanCancellation`, `declinePlanModification`, `completePlan`) | `DELETE /crop-planning/plans/:id` (`deletePlan`) |
| `cropPlanning.versions` | `CropPlanVersion` (`PlansService`) | *Backend inserts on plan create/edit/approve* (synced via `planActions`) | `GET /crop-planning/plans/:id` (`fetchPlanDetail` -> `versionsRepo.actions.read`) | *Reducer-only* (immutable version snapshots) | *Reducer-only* (audit versions never deleted) |
| `cropPlanning.events` | `CropPlanEvent` (`PlansService`) | *Backend inserts on plan transitions* (synced via `planActions`) | `GET /crop-planning/plans/:id` (`fetchPlanDetail` -> `eventsRepo.actions.read`) | *Reducer-only* (immutable audit log) | *Reducer-only* (audit events never deleted) |
| `cropPlanning.progress` | `CropPlanProgress` (`PlansService`) | `PATCH /crop-planning/plans/:id/progress/:activityId` (`saveProgress` -> `create` upsert keyed by `activityId`) | `GET /crop-planning/plans/:id` (`fetchPlanDetail` -> `progressRepo.actions.read`) | `PATCH /crop-planning/plans/:id/progress/:activityId` (`update` reducer) | *Reducer-only* (completed activity records preserved) |
| `cropPlanning.history` | `CropHistory` (`PlotsService` / `PlansService`) | *Backend inserts on `completePlan`* | `GET /crop-planning/history` (`fetchHistory`) | *Reducer-only* (historical records are immutable) | *Reducer-only* (historical records not deleted from UI) |
| `cropPlanning.supervisedFarmers` | `User` (`UsersService`) | *Reducer-only* (assigned via supervision/onboarding) | `GET /users/supervisor/:supervisorId/farmers` (`fetchSupervisedFarmers`) | *Reducer-only* | *Reducer-only* |

---

## 5. Async Thunks & UI State Slices

- **Crop Planning UI (`cropPlanning.ui`)**:
  - Shared wizard/detail state: `step`, `search`, `pickerOpen`, `pickerIndex`, `calendarMonth`, `busy`, `error`, `notice`, `dialog`, `selectedVersionId`, `selectedActivities`, `draftActivities`, `showForm`, `plotId`.
  - `farmerCropPage`: `cropForm` (`open`, `editingCropId`, `fields`, `error`), `detailsCropId`, `planDialog`, `planActionError`, `planActionBusy`, `confirmation`, `confirmationError`, `confirmationBusy`.
  - `farmerTimelinePage`: `selectedCropId`, `selectionCleared`.
  - `supervisorTimelinesPage`: `editorOpen`, `editingCropId`, `eventRows`, `nextEventNum`, `viewModal`.
- **Non-Repository Computed Sub-Slices in `cropPlanning`**:
  - `land`: `fetchLand` (`GET /crop-planning/land`) — computed registered/allocated/remaining land figures.
  - `planUi`: `fetchPlanDetail` loading/error tracking with `requestId` race guard.
  - `wizard`: `runAssessment` (`POST /crop-planning/assess`), `runRecommendations` (`POST /crop-planning/recommendations`), `runPreview` (`POST /crop-planning/timeline-preview`), plus `form` & `overrides`.
  - `report`: `fetchFarmerReport` (`GET /crop-planning/reports/farmers/:farmerId`) & `farmerId`.

---

## 6. State Retention & Cleanup Rules

| Event | Retained | Cleared | Reasoning |
|---|---|---|---|
| **Navigation between crop pages** | `farmerCrops.items` remains cached in memory (refreshed on mount & socket events). | `cropPlanning` clears via `cropPlanning/dashboardCleared` on unmount (`wizard`, `ui`, `planUi`, `plans.current`, `versions`, `events`, `progress`, `report`, `supervisedFarmers`); `farmerCrops.current` & `farmerCrops.timelinePreview` clear on unmount. | Avoids redundant loss of the shared crop list while ensuring wizard inputs, open dialogs, and another plan's versions/progress never leak across routes. |
| **Tab / filter switches** | Loaded `plans.items` and `plots.items` stay in store. | `ui.showForm` (filter key) or `ui.plotId` switches; `soilTests` re-fetches for the newly chosen plot. | Instant client-side filtering without re-fetching plan lists; plot-specific soil tests always match the active plot. |
| **Modal / form closure** | Underlying entity lists (`items`) remain intact. | `farmerCropPage.cropForm`, `farmerCropPage.planDialog`, `farmerCropPage.confirmation`, `supervisorTimelinesPage` modal/draft rows, `farmerCrops.current`, `farmerCrops.timelinePreview`, `ui.dialog`, `ui.error`. | Discarded edits, selection state, and form validation errors never reappear on the next modal open. |
| **Logout / account switch** | Only `auth.clock` (dev simulated date) is kept by `rootReducer`. | Entire Redux store (`farmerCrops`, `cropPlanning`, `auth.account`, etc.) resets via `isAccountChange` (`sessionEnded`, `createAccount`, `readAccount`, `deleteAccount`); `createSessionMiddleware` drops any late in-flight thunk responses; Socket.IO disconnects. | Enforces strict multi-tenant & role isolation in memory with zero browser storage persistence. |

---

## 7. Genuine Bugs Fixed (Separate from Migration)

1. **Soil test ordering on creation (`cropPlanning/slices.js`)**: `createSoilTest` previously appended the new row to the end of `soilTests.items` (`Array.push` in `createRecord`), causing the `latest` badge on `soilTests.items[0]` in `PlotsSoilCard.jsx` to stay on an older test until reload. Now `createSoilTest` also refreshes `fetchSoilTests(test.plotId)` to preserve backend `testedOn DESC, id DESC` ordering.
2. **Duplicate `supervisedFarmers` state (`cropPlanning/slices.js` & `CropPlanningHistoryReport.jsx`)**: Consolidated `report.farmers` into a dedicated `supervisedFarmers` repository slice shared by `CropTimelines.jsx` and `CropPlanningHistoryReport.jsx`.
3. **Global `window.confirm` and missing error banners (`PlotsSoilCard.jsx`, `FarmerCropPlans.jsx`)**: Replaced `window.confirm` with an in-app confirmation modal in `PlotsSoilCard.jsx`, added retryable `<ErrorBox>` for `plots`, `soilTests`, and `history` errors.
4. **Live `crops:change` sync & `window.showToast` removal (`CropTimeline.jsx`, `CropTimelines.jsx`)**: Added `crops:change` socket handling in `CropTimeline.jsx` so supervisor timeline confirmations reflect live, and replaced `window.showToast` with React `useToast()`.
5. **`ReasonDialog` controlled/uncontrolled compatibility (`components.jsx`)**: Conditionally binds `value`/`onChange` only when `messageValue !== undefined`, preventing React uncontrolled-to-controlled input warnings across `FarmerPlanDetail`/`SupervisorPlanDetail` vs `CropPlanning`.
6. **Legacy mock crop pages (`pages/CropPlanning/CropPlanning.jsx`, `CropDetail.jsx`)**: Replaced hardcoded `cropCatalog`/`cropDetails`, `window.alert`, `window.history.back`, and `window.location.hash` with `farmerCrops` Redux state and React Router navigation.

---

## 8. Verification Results

- **Static compliance audit**: `grep` across all scoped directories confirmed **0** `useState`, **0** `useReducer`, **0** `useRef`, **0** `localStorage`/`sessionStorage`, **0** `getSession()`, **0** `window.*`/`document.*`/`dangerouslySetInnerHTML`, and **0** direct API calls outside `features/crops/api.js` and `features/cropPlanning/api.js`.
- **Frontend production build (`cd frontend && npm run build`)**: Passed cleanly (`vite build`, 547 modules transformed).
- **Redux store & reducer verification**: Executed Node/esbuild verification against `store.js`, `features/crops/slices.js`, and `features/cropPlanning/slices.js`, passing assertions for all 4 CRUD reducers across `farmerCrops` and all 9 `cropPlanning` repository slices, `farmerCropPage`, `farmerTimelinePage`, `supervisorTimelinesPage`, `dashboardCleared`, and `sessionEnded`.
- **Backend Jest suite (`cd backend && npm test -- --testPathPattern="crop|plan"`)**:
  - `src/crop-planning/plans.service.spec.ts` (34 DB tests covering season detection, sowing validation, soil/rotation/budget assessment, timeline generation, supervisor approval/modification, farmer acceptance, progress tracking, cancellation, completion, land allocation, crop history, and supervisor report): **PASSED**.
  - `src/crops/crops.service.spec.ts`, `src/crop-planning/logic/logic.spec.ts`, `src/crop-planning/logic/nutrients.spec.ts`, `src/crop-planning/reference/csv-import.spec.ts`, `src/plans/plan-pricing.spec.ts`: **PASSED**.
  - `src/tasks/tasks.crop-plan-linkage.spec.ts`: 3 pre-existing failures (`Plan Worker is not checked in today`) unrelated to frontend Redux migration.
- **Live backend HTTP check (`http://localhost:8000/api`)**:
  - Supervisor account (`supervisor@farmops.com`) returned HTTP `200` on `/crops`, `/crop-planning/plans`, and `/users/supervisor/7/farmers` (0 seeded crops/plans in the dev DB).
  - Farmer account (`farmer@farmops.com`) has `farmerProfileCompleted: false`, so `FarmerOnboardingGuard` returned HTTP `403` as expected.
  - **Not verified interactively**: Live browser UI rendering with an onboarded farmer/supervisor dataset was not executed because no onboarded farmer/supervisor fixture with crops was seeded in the running dev database (covered instead via `plans.service.spec.ts` + Redux store assertions + `vite build`).
