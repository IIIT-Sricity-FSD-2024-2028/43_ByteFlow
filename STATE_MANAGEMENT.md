# State management

How ByteFlow keeps state. Read this before adding a slice.

Per-area detail lives in its own file: `LOGIN_REDUX.md`, `CROP_PLANNING_REDUX.md`,
`SUPER_ADMIN_REDUX.md`, `OPERATIONS_ADMIN_REDUX.md`, `TECHNICAL_ADMIN_REDUX.md`,
`VERIFICATION_ADMIN_REDUX.md`.

## 1. What is in the store

`frontend/src/app/rootReducer.js` is the single list of slices. It registers 31
top-level keys; `combineReducers` inside a feature (for example
`features/superAdmin/reducer.js`) nests more, which is why
`grep -c createSlice` reports 43.

| Domain | Keys | File |
|---|---|---|
| Session | `auth.account`, `auth.currentUser`, `auth.login`, `auth.adminLogin`, `auth.passwordReset`, `auth.clock` | `features/auth/` |
| Farmer | `farmerCrops`, `farmerSuggestions`, `farmerInspectionRequests`, `farmerVisitQuota`, `farmerSupervision`, `farmerOnboarding`, `farmerAttendanceLocation`, `farmerWarningsPage`, `currentUser` | `features/farmerDashboard/`, `features/crops/` |
| Worker / farm labour | `tasks`, `farmerWorkerRequests`, `farmerWorkerPayments`, `farmerAttendance`, `farmerLeaves`, `workerWages`, `messages`, `farmerWorkersUi` | `features/farmerWorkers/repositories.js` |
| Shared | `chat`, `notifications`, `agriCatalog`, `farmWeather`, `farmerUsers`, `farmerIssues`, `farmerResources` | `features/chat/`, `features/notifications/`, `features/resources/`, `features/farmWeather/` |
| Planning | `cropPlanning`, `taskBoard` | `features/cropPlanning/`, `features/taskBoard/` |
| Admin consoles | `verificationAdmin`, `technicalAdmin`, `operationsAdmin`, `superAdmin` | `features/<console>/reducer.js` |

The store is built by `app/createStore.js` (a factory taking `preloadedState`)
and instantiated once in `app/store.js`. Tests use the factory to get an
isolated store with exactly the app's reducers — see `app/__tests__/store.test.js`.

## 2. State ownership classes

Every piece of state belongs to exactly one of these. Moving a value between
classes is a deliberate decision, not a side effect.

### 1. Global application state — the store

State that outlives a page and is read from more than one place.

- The signed-in user, its role, and role-derived flags.
- Unread notification count and the notification list.
- The developer-only simulated work date (`auth.clock`).

### 2. Shared server state — the store, one copy

Data the backend owns and more than one screen renders. The store caches it; the
backend remains the source of truth.

Examples: farmer crops and tasks, supervision status, worker roster and wages,
attendance rows, admin console lists, notifications, chat messages.

Rules:
- One slice per repository. Never two slices holding the same rows.
- The slice is refreshed from the API; it is not an independent source.
- Account changes empty all of it (section 4).

### 3. Feature-level state — the store only when shared

UI state that belongs to a feature and is needed by more than one component
*inside* that feature.

Examples: `cropPlanning.wizard` (multi-step crop plan authoring),
`taskBoard.myClaims`, the admin consoles' `ui` slices (tab, filters, open form).

Counter-example: the `useState` in a single page's form. That stays local.

### 4. Component-local UI state — `useState` in the component

The default for everything else. This is the majority of the app: 643
`useState` call sites across 385 files.

Belongs here: form inputs, dropdown openness, which row is expanded, a modal's
own visibility, local validation errors, refs to DOM nodes.

Do not lift these into Redux. A value that no other component reads is not
shared state; a value that only a parent and its child exchange is prop passing,
not state management.

### 5. Persistent browser/session state — `services/storage.js` only

The session token, and for the not-yet-converted roles the user id/role/name.
Nothing else persists.

- No slice touches `localStorage`/`sessionStorage` directly. `services/storage.js`
  is the only module allowed to, with two documented exceptions below.
- The Redux store itself is never persisted. There is no `redux-persist`.

Exceptions, both real and both worth cleaning up: `pages/AdminLogin/AdminLogin.jsx`,
`pages/Admin3Login/Admin3Login.jsx`, `pages/auth/Admin3Login.jsx` and
`pages/AdminDashboard/AdminDashboard.jsx` still write/clear `localStorage`
themselves. `pages/auth/Admin3Login.jsx` and `pages/AdminDashboard/AdminDashboard.jsx`
are unreferenced, so only the two live login pages matter.

## 3. The signed-in user

There is one authoritative copy per concern:

| Value | Owner | Selector |
|---|---|---|
| Hydrated profile (name, role, farmer profile) | `state.currentUser.user` | `selectUser` |
| Session copy written on login | `state.auth.account.user` | `selectSessionUser` |
| Hydration status (`idle`/`loading`/`ready`/`error`) | `state.currentUser.status` | `selectIsProfileLoading` |
| Access token | **not in Redux** — `services/storage.js` (`memoryToken`) | `getSession()` |

`selectUser` resolves the hydrated profile with the session copy as fallback, so
a page never has to know which of the two to read. Use it rather than reaching
into either slice.

The token is deliberately outside Redux: state is visible in DevTools and in any
crash report that dumps it. `selectToken` was removed for this reason — do not
reintroduce it.

`GET /auth/me` hydration re-checks the account id before merging. A response for
a different user is dropped, because the tab may have switched accounts while
the request was in flight.

## 4. Logout and account changes

`app/rootReducer.js` wraps the combined reducer: any account-change action
(`readAccount`, `createAccount`, `deleteAccount`, `sessionEnded`) resets the
whole store to initial state, keeping only `auth.clock.testDate` (it belongs to
the browser, not the account).

That single rule is what guarantees no page shows the previous user's rows after
a switch. It is asserted for the whole store in
`app/__tests__/logoutIsolation.test.js`, which seeds every slice with a marker
and proves none survives a logout or account switch.

Because the root reducer already does this, the per-slice `addCase(sessionEnded, …)`
handlers in ten files are **redundant but harmless**. They are not a bug and not
urgent. If you remove them, `logoutIsolation.test.js` is the regression check —
it does not depend on them.

A thunk that started under the previous account has its result dropped by
`features/auth/sessionMiddleware.js`, so a late response cannot repopulate a
cleared slice.

## 5. Notifications

Owner: `features/notifications/notificationsSlice.js` (`state.notifications`).

| Field | Meaning |
|---|---|
| `items` | Rows, newest first |
| `unread` | Badge count, always a non-negative integer |
| `open` | Bell dropdown visibility |
| `status` / `error` | List load state |
| `countId` | Request id of the newest count fetch, so a stale answer is ignored |

Read transitions are optimistic-after-success: the reducer only changes after the
API call succeeds, so the badge cannot drift from the server if a request fails.

Delivery has two paths, and they must not duplicate:

1. **Poll** — the bell fetches the unread count on mount and every 30 s.
2. **Socket** — `NotificationsService.create` pushes `notifications:change` to
   `user:<id>` once per genuinely new row. The `@Optional()` gateway injection
   keeps existing unit tests constructing, and the push is wrapped in try/catch
   so a dead socket never fails the write.

On the receiving side `notificationReceived` is idempotent by notification id: a
re-delivered row neither adds a second entry nor inflates the badge. A push
without an id is rejected rather than stored.

Deduplication happens on the server too: `(user_id, dedupe_key)` has a partial
unique index, and a deduplicated retry returns the existing row *before* the push.

## 6. Session persistence matrix

| Event | Farmer / Worker / Supervisor / the 4 converted admin roles | Everything else |
|---|---|---|
| In-app navigation | survives (memory) | survives |
| Page refresh | **signs out** — a new login is required | survives (localStorage) |
| New tab | signs out | survives |
| Logout | clears the store and every slice | clears localStorage |
| Browser restart | signs out | signs out |

The refresh behaviour is deliberate (`LOGIN_REDUX.md:41`). These roles hold the
session only in the Redux store, so a reload loses it. Do not add
`sessionStorage` mirroring to "fix" this without a decision — it was removed on
purpose.

Roles still on localStorage: `Admin`, `Admin1`, `Admin2`, `Admin3`,
`CustomerCareAgent`, `MasterAdmin`. Moving them is the remaining session work
(see section 10).

## 7. API integration

Thunks, not RTK Query. `services/apiClient.js` already owns the JWT header, the
derived `x-role`/`x-user-id` headers, the test-date header, the 401 →
sign-in redirect, response unwrapping and the error envelope. RTK Query would
add a second fetch/cache layer over that client, which section 6 of the brief
rules out without cause.

Every slice follows the same shape:

```
component  -> dispatch(thunk)
thunk      -> services/endpoints.js -> services/apiClient.js -> POST/GET /api/...
thunk      <- response
thunk      -> dispatch(slice CRUD reducer) -> store -> useSelector -> component
```

Requirements for a new thunk:
- Call `services/endpoints.js`. Never inline a URL in a slice or a component.
- `createReadThunk` / `createWriteThunk` in `features/shared/thunkHelpers.js`
  already handle loading/success/error and the stale-response guard (`readId`).
  Use them instead of hand-writing thunk triplets.
- Put user-facing messages in `rejectWithValue`; the slice stores them and the
  component renders them. Do not surface a raw error object.

## 8. Adding a new slice

1. **Decide the owner.** If no second component needs the value, use
   `useState` and stop here.
2. **Pick the directory.** `features/<domain>/` — reuse an existing domain
   before creating one.
3. **Write the API module** in `features/<domain>/api.js`, calling
   `services/endpoints.js`. No URLs.
4. **Write the slice** using the shared helpers:

```js
// features/foo/fooSlice.js
import { createSlice } from '@reduxjs/toolkit';
import { fooApi } from './api';
import { addReadCases, createReadThunk, createWriteThunk, listState } from '../shared/thunkHelpers';

export const fetchFoos = createReadThunk(
  'foos/fetchAll',
  (state) => state.foos,          // the slice that tracks readId
  fooApi.list,
  (data) => [readFoos(data)],
);

const fooSlice = createSlice({
  name: 'foos',
  initialState: { ...listState, current: null },
  reducers: {
    readFoos(state, { payload }) { state.items = payload; },
  },
  extraReducers: (builder) => {
    addReadCases(builder, fetchFoos); // loading / error / stale guard
  },
});

export const { readFoos } = fooSlice.actions;
export default fooSlice.reducer;
```

5. **Register it** in `app/rootReducer.js` under a domain-prefixed key
   (`fooBars`, not `bars`) and add it to `EXPECTED_SLICES` in
   `app/__tests__/store.test.js`. That test exists so an accidental removal is
   caught.
6. **Add named selectors** in `features/<domain>/selectors.js`. Components
   import selectors, not `state.fooBars`.
7. **Write the tests** (section 9) before wiring the UI.
8. **Do not** add a `sessionEnded` case — the root reducer already handles it.

Slice checklist:
- No API call inside a reducer.
- No promise, class instance, `Date`, socket or DOM node in state.
- No derived data that can be computed in a selector (use `createSelector`).
- No new object returned from an inline `useSelector` on every render.

## 9. Tests

`frontend` uses Vitest (`npm test`), configured in `vite.config.js` with jsdom.
This is the project's first frontend test framework; the backend already used
jest, and switching the frontend to jest would have meant a second transform
pipeline for no benefit.

```
cd frontend && npm test          # 64 tests
cd backend && npx jest src/notifications
```

What is covered today:

| File | Covers |
|---|---|
| `app/__tests__/store.test.js` | slice composition, initial state, store isolation, serialisability, token absent from state, account-change clearing, test-date retention |
| `app/__tests__/logoutIsolation.test.js` | every one of the 31 slices returns to initial state on logout and on account switch; test date retained; unrelated actions do not clear |
| `app/__tests__/provider.test.jsx` | `Provider` wiring, re-render on relevant change, no re-render on unrelated change, logout rendering |
| `features/auth/__tests__/auth.test.js` | login, role switch, profile merge, logout and delete cleanup, account-change detection, stale-thunk drop |
| `features/auth/__tests__/currentUser.test.js` | single-user ownership, hydration merge, wrong-account drop, concurrent-fetch guard, memoised role selector |
| `features/notifications/__tests__/notifications.test.js` | unread count clamp, read/mark-all, socket idempotency, missing-id rejection, stale count |
| `features/notifications/__tests__/async.test.js` | loading → success/failure, error retention, stale list responses, duplicate payloads |
| `backend/src/notifications/notifications.push.spec.ts` | push fired once per new row, not on dedupe, survives a throwing socket, works with no gateway |

When mocking `services/endpoints`, spread the real module
(`async (importOriginal) => ({ ...await importOriginal(), ... })`) rather than
enumerating exports — a hand-written list breaks every time an endpoint is added.

## 10. Known limitations and deferred work

Deliberately not migrated, with reasons:

- **Six roles still on localStorage** (`Admin`…`MasterAdmin`). Their login pages
  write storage directly. This is the meaningful remaining session work; until
  it is done `services/storage.js` must consult two session back-ends.
- **`components/layout/NotificationBell.jsx` has two implementations.**
  `ReduxBell` (store) and `GeneralBell` (`useState` + raw endpoints), selected by
  `isMemoryOnlyRole`. It is the last duplicate representation of shared server
  state and disappears when the six roles move.
- **`features/farmerDashboard/farmerDashboardSlices.js`** defines several
  slices in one file. Splitting it per domain is mechanical but touches every
  farmer import; do it as an isolated change.
- **Support console pages** (`pages/support/**`) are entirely local state.
  They are single-page CRUD screens with no cross-page sharing, so Redux would
  add indirection without removing any.
- **No RTK Query.** See section 7.
- **No store persistence beyond the session.** Intentional; the backend is the
  source of truth for business data.

## 11. Intentionally left on local React state

41 files carry five or more `useState` hooks and no `useSelector`. The largest,
all correctly local:

- `pages/SupervisorVerification/SupervisorVerification.jsx` (1946 L, 15 `useState`)
- `pages/support/agent/AgentTicketDetails.jsx` (1218 L, 16)
- `pages/admin/UserManagement.jsx` (860 L, 18)
- `pages/InspectSupervisor/InspectSupervisor.jsx` (687 L, 23)
- `pages/farmer/Issues/Issues.jsx` (576 L, 23)
- `pages/SupervisorAnalytics`, `pages/FindSupervisors`, `pages/MySupervisionPlans`,
  `pages/farmer/CompleteFarmerProfile`

They are form-heavy single-route screens whose data no other page reads. Moving
them would be conversion for its own sake.

## 12. Where things run

- Provider is mounted once in `main.jsx`, above `AppProviders` and
  `RouterProvider`. Do not add a second `Provider`.
- Route guards (`routes/ProtectedRoute.jsx`, `routes/RoleRoute.jsx`) read the
  session through `useAuth()`, which is `features/auth/useAuth.js` reading
  `AuthContext`. `hooks/useAuth.js` was an unreferenced duplicate that imported
  functions `storage.js` does not export; it has been deleted.
