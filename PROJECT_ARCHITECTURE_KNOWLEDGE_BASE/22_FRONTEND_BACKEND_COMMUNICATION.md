# 22 — Frontend ↔ Backend Communication

## Mapping rules

- Every backend controller method maps to one or more `api-client.js` methods.
- Every `api-client.js` method is a one-line `request(endpoint, options)`.
- All paths are relative to `API_BASE_URL = window.location.origin + '/api'`.

## Endpoint-to-component map (selected)

| Component folder | API methods used | HTTP endpoints hit |
| --- | --- | --- |
| `frontend/global/` | `getRole`, `getUserId`, possibly `me` | `GET /auth/me` if logged in |
| `frontend/unified-login/` | `login`, `register` | `POST /auth/login`, `POST /auth/register` |
| `frontend/superuser-login/` | `login` | `POST /auth/login` |
| `frontend/supervisor-login/` | `login` | `POST /auth/login` |
| `frontend/farmer-login/` | `login` | `POST /auth/login` |
| `frontend/worker-login/` | `login` | `POST /auth/login` |
| `frontend/superuser-dashboard/` | `getUsers`, `getPendingSupervisors`, `approveSupervisor`, `rejectSupervisor` | `/users`, `/verifications/supervisors/pending`, `/verifications/supervisors/:id/approve\|reject` |
| `frontend/supervisor-dashboard/` | `getInspections`, `getSuggestionsBySupervisor`, `getConversations` | `/inspections`, `/suggestions/supervisor/:id`, `/messages/supervisor/:id/conversations` |
| `frontend/farmer-dashboard/` | `getCrops`, `getTasks`, `getIssues`, `getResources` | `/crops`, `/tasks`, `/issues`, `/resources` |
| `frontend/worker-dashboard/` | `getWorkerTasks`, `getAttendance` | `/tasks/worker/:id`, `/attendance/user/:id` |
| `frontend/crop-planning/` | `getCrops`, `createCrop`, `updateCrop`, `deleteCrop` | `GET/POST/PUT/DELETE /crops` |
| `frontend/crop-timeline/`, `crop-timeline-view/`, `modify-crop-timeline/` | `getCropTimeline`, `saveCropTimeline`, `confirmCropTimeline`, `requestCropTimeline` | `/crops/:id/timeline/*` |
| `frontend/create-task/`, `create-new-task/`, `assign-task/`, `tasks-allotment/` | `getTasks`, `createTask`, `updateTask`, `getUsersByRole('Worker')` | `/tasks`, `/users/role/Worker` |
| `frontend/edit-task/`, `edit-task-1..4/`, `edit-task-farmer/` | `updateTask`, `updateTaskStatus` | `PUT /tasks/:id`, `PATCH /tasks/:id/status` |
| `frontend/task-details-farmer/` | `getTask`, `getUsersByRole` | `/tasks/:id`, `/users/role/...` |
| `frontend/add-new-resource/`, `add-fertilizer/`, `add-pesticide/` | `createResource` | `POST /resources` |
| `frontend/update-stock/` | `updateResource` | `PUT /resources/:id` |
| `frontend/resource-management/` | `getResources`, `deleteResource` | `/resources`, `DELETE /resources/:id` |
| `frontend/attendance-management/` (farmer/supervisor view) | `getAttendance`, `getAttendanceByDate`, `approveAttendance` | `/attendance/user/:id`, `/attendance/by-date/:date`, `PATCH /attendance/approve` |
| `frontend/worker-attendance/` | `checkIn`, `checkOut` | `POST /attendance/check-in`, `PATCH /attendance/check-out` |
| `frontend/worker-wages/` | `getWages` | `GET /wages/:userId` |
| `frontend/farmer-wages-management/` | `getWages`, `calculateWage`, `markWagePaid` | `/wages/:userId`, `POST /wages/calculate`, `PATCH /wages/:id/paid` |
| `frontend/apply-leave/` | `applyLeave` | `POST /leaves` |
| `frontend/chat-with-farmer/`, `chat-with-supervisor/` | `sendMessage`, `getConversation`, `markMessageAsRead`, `getSupervisorConversations`, `getFarmerChatInfo` | `/messages/*` |
| `frontend/report-new-issue-farmer/`, `report-new-issue-worker/`, `reported-issue-worker/` | `createIssue`, `updateIssue` | `POST /issues`, `PUT /issues/:id` |
| `frontend/farmer-issue-dashboard/` | `getIssues`, `updateIssue`, `assignIssue` | `/issues`, `PUT /issues/:id`, `PATCH /issues/:id/assign` |
| `frontend/find-supervisors/` | `discoverSupervisors` | `GET /supervisions/discover?...` |
| `frontend/inspect-supervisor/` | `getSupervisorProfile` | `GET /supervisions/supervisor/:id/profile` |
| `frontend/select-subscription/`, `plan-new-crop/` | `getSystemPlans`, `getSupervisorPlans`, `getSupervisorPlanCapacity` | `/plans/system`, `/plans/supervisor/:id`, `/plans/supervisor/:id/capacity` |
| `frontend/my-supervision-plans/`, `settings-supervisor/`, `supervisor-crop-timelines/` | `getMyFarmerSupervisions`, `getMySupervisionStatus`, `getMySupervisorSupervisions`, `respondSupervisionRequest`, `cancelSupervision` | `/supervisions/my-requests`, `/supervisions/my-status`, `/supervisions/incoming`, `PATCH /supervisions/:id/respond\|cancel` |
| `frontend/supervisor-verification/` | `submit` (verification) | `POST /verifications/submit` |
| `frontend/farmer-payment/` | `getPaymentStatus`, `initiatePayment`, `confirmPayment` | `/payments/status`, `POST /payments/initiate`, `POST /payments/:id/confirm` |
| `frontend/complete-farmer-profile/`, `profile-settings-farmer/` | `updateFarmerProfile`, `getOnboardingStatus` | `PUT /users/:id/farmer-profile`, `GET /onboarding/status` |
| `frontend/add-new-worker/`, `worker-details-farmer/`, `worker-management-farmer/` | `createUser`, `getUsersByRole('Worker')`, `linkWorkerToFarmer` | `POST /users`, `/users/role/Worker`, `POST /users/link-worker` |
| `frontend/audit-logs/`, `user-management/`, `roles-permissions/` | `getUsers`, `updateUser`, `deleteUser`, `approveUser`, `rejectUser` | `/users`, `PUT/DELETE /users/:id`, `PATCH /users/:id/approve\|reject` |
| `frontend/warnings-alerts/`, `reminders/` | `getCrops`, `getTasks` (locally computed) | `/crops`, `/tasks` |
| `frontend/monthly-farm-activity/`, `wheat-crop-activity/`, `crop-timeline-view/` | `getCrops`, `getCropTimeline` | `/crops`, `/crops/:id/timeline` |
| `frontend/report-analytics/`, `supervisor-analytics/` | `getAnalytics`, `getFinanceSummary` | `/analytics/report`, `/finance/summary` |
| `frontend/fertilizers/`, `pesticides/`, `fertilizer-*/`, `pesticide-*/`, `view-application-fertilizer/`, `view-safety-pesticides/`, `view-guide-weeds/`, `weeds-guide/`, `weed-*/` | `getAgriBazaarConfig`, `getAgriProducts`, `searchAgriProducts`, `getAgriProductsByCategory` | `/agribazaar/config`, `/agribazaar/products`, `/agribazaar/products/search`, `/agribazaar/products/category/:cat` |
| `frontend/disease-guide/`, `disease-*/`, `symptoms-guide/` | (likely static content or `getAgriProductsByCategory`) | static or agribazaar |

## How headers are added

`api-client.js` `request()` (lines 201–290) builds the request as:

```js
const headers = {
  'Content-Type': 'application/json',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
  ...(role ? { 'x-role': role } : {}),
  ...(userId ? { 'x-user-id': String(userId) } : {}),
};
```

The token, role, and userId are read from `localStorage` (set by `setSessionUser` after login).

## How errors are surfaced to the UI

- If the response is `success: true`, `request()` returns `data.data` (the inner data).
- If `success: false`, it constructs an `Error` whose message is `data.message` (and whose `errors` array carries field-level validation messages for forms).
- If the network itself fails, it retries up to 3 times with 1s, 2s, 4s backoff.
- If a 401 is received, it raises `SessionExpiredError` and triggers `handleSessionExpired` (which redirects to login).

## How the frontend decides which page to show

After login, `api-client.js` runs a route guard helper that:

1. Reads the user role, status, and `farmerProfileCompleted` flag.
2. If `Farmer` and `!farmerProfileCompleted` → redirect to `complete-farmer-profile/index.html`.
3. If `Supervisor` and `status !== 'VERIFIED' && status !== 'active'` → redirect to `supervisor-verification/index.html`.
4. Otherwise redirect to the role-specific dashboard.

This logic is mirrored on the page side, which re-checks on every page load.
