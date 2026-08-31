# 42 — Feature → File Mapping

Quick lookup table for "where do I go to change X?"

| Feature | Frontend folder(s) | Backend module | Endpoints | DB array |
| --- | --- | --- | --- | --- |
| Login | `unified-login/`, `superuser-login/`, `supervisor-login/`, `farmer-login/`, `worker-login/` | `auth` | `POST /auth/login`, `POST /auth/register` | `users` |
| Get current user | n/a (api-client internal) | `auth` | `GET /auth/me` | `users` |
| User management | `user-management/`, `audit-logs/`, `roles-permissions/` | `users` | `/users/*` | `users` |
| Farmer profile | `complete-farmer-profile/`, `profile-settings-farmer/` | `users`, `farmers` | `PUT /users/:id/farmer-profile`, `GET /onboarding/status`, `/farmers/*` | `users`, `farmers` |
| Crop planning | `crop-planning/` | `crops` | `/crops` | `crops` |
| Crop timeline | `crop-timeline/`, `crop-timeline-view/`, `modify-crop-timeline/` | `crops` | `/crops/:id/timeline*` | `crops` |
| Tasks | `create-task/`, `create-new-task/`, `assign-task/`, `tasks-allotment/`, `edit-task*/`, `task-details-farmer/`, `task-details-1..4/` | `tasks` | `/tasks/*` | `tasks` |
| Resources | `add-new-resource/`, `add-fertilizer/`, `add-pesticide/`, `update-stock/`, `resource-management/`, `fertilizers/`, `pesticides/`, `view-application-fertilizer/`, `view-safety-pesticides/` | `resources` | `/resources/*` | `resources` |
| Issues | `report-new-issue-farmer/`, `report-new-issue-worker/`, `reported-issue-worker/`, `farmer-issue-dashboard/` | `issues` | `/issues/*` | `issues` |
| Attendance | `attendance-management/`, `worker-attendance/` | `attendance` | `/attendance/*` | `attendance` |
| Wages | `worker-wages/`, `farmer-wages-management/` | `wages` | `/wages/*` | `wages` |
| Leaves | `apply-leave/` | `leaves` | `/leaves/*` | `leaves` |
| Messages / chat | `chat-with-farmer/`, `chat-with-supervisor/` | `messages` | `/messages/*` | `messages` |
| Inspections | (likely under supervisor pages) | `inspections` | `/inspections/*`, `/inspections/requests/*` | `inspections`, `inspectionRequests` |
| Suggestions | (likely under supervisor pages) | `suggestions` | `/suggestions/*` | `suggestions` |
| Finance | `finiancial_managment_index.html`, `report-analytics/`, `supervisor-analytics/` | `finance`, `analytics` | `/finance/*`, `/analytics/report` | `finance` |
| Verifications | `supervisor-verification/` | `verifications` | `/verifications/*` | `supervisorVerifications`, `users` |
| Plans | `select-subscription/`, `plan-new-crop/` | `plans` | `/plans/*` | (system) |
| Supervisions | `find-supervisors/`, `inspect-supervisor/`, `my-supervision-plans/`, `settings-supervisor/`, `supervisor-crop-timelines/` | `supervisions` | `/supervisions/*` | `supervisions` |
| Agribazaar | `fertilizers/`, `pesticides/`, `fertilizer-*/`, `pesticide-*/`, `view-application-fertilizer/`, `view-safety-pesticides/`, `view-guide-weeds/`, `weeds-guide/`, `weed-*/` | `agribazaar` | `/agribazaar/*` | (static) |
| Onboarding | (gates other pages) | `onboarding` | `GET /onboarding/status` | `users` |
| Payments | `farmer-payment/` | `payments` | `/payments/*` | `payments` |
| File upload | (used by resource/profile pages) | `upload` | `POST /upload` | filesystem |
| Presence | (used by all pages) | `presence` | `GET /presence/online` | in-memory |
| Disease guide | `disease-guide/`, `disease-*/`, `symptoms-guide/` | (static) | (static) | (static) |
| Add new worker | `add-new-worker/`, `worker-details-farmer/`, `worker-management-farmer/` | `users` | `POST /users/link-worker`, `POST /users` | `users` |
