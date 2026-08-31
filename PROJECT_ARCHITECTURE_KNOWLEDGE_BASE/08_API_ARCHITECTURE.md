# 08 — API Architecture

## Global behaviour

- All routes are prefixed with `/api` (set in `main.ts`).
- All responses are wrapped by `ResponseInterceptor` into:
  ```json
  { "success": true, "data": <T>, "message": "Operation successful" }
  ```
  Controllers that return `{ success, data }` already are passed through unchanged.
- Errors are wrapped by `ValidationExceptionFilter` into:
  ```json
  { "success": false, "data": null, "message": "..." , "errors": [{ "field": "...", "message": "..." }] }
  ```
- Auth header scheme:
  - `Authorization: Bearer <jwt>` — only enforced on `GET /api/auth/me`.
  - `x-role: <role>` — required by `RolesGuard`.
  - `x-user-id: <id>` — required by `RolesGuard`, and the user must exist with the matching role.

## Endpoint index (condensed)

| Method | Path | Controller | Roles | Source |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/login` | `AuthController` | none | `auth/auth.controller.ts` |
| POST | `/api/auth/register` | `AuthController` | none | `auth/auth.controller.ts` |
| GET | `/api/auth/me` | `AuthController` | `JwtAuthGuard` | `auth/auth.controller.ts` |
| GET | `/api/users` | `UsersController` | (none — see F-001) | `users/users.controller.ts` |
| GET | `/api/users/:id` | `UsersController` | (none) | same |
| GET | `/api/users/role/:role` | `UsersController` | (none) | same |
| GET | `/api/users/search/query` | `UsersController` | (none) | same |
| GET | `/api/users/farmers/overview` | `UsersController` | `SUPERVISOR` | same |
| GET | `/api/users/supervisor/:id/farmers` | `UsersController` | (none) | same |
| POST | `/api/users` | `UsersController` | (none) | same |
| PUT | `/api/users/:id` | `UsersController` | (none) | same |
| DELETE | `/api/users/:id` | `UsersController` | (none) | same |
| GET | `/api/users/pending-approvals` | `UsersController` | (none) | same |
| PATCH | `/api/users/:id/approve` | `UsersController` | (none) | same |
| PATCH | `/api/users/:id/reject` | `UsersController` | (none) | same |
| POST | `/api/users/link-worker` | `UsersController` | (none) | same |
| PUT | `/api/users/:id/farmer-profile` | `UsersController` | (none) | same |
| GET | `/api/farmers/:id` | `FarmersController` | (none — but `RolesGuard` is on the class) | `farmers/farmers.controller.ts` |
| POST | `/api/farmers` | `FarmersController` | (none) | same |
| PATCH | `/api/farmers/:id` | `FarmersController` | (none) | same |
| GET | `/api/tasks` | `TasksController` | `RolesGuard` | `tasks/tasks.controller.ts` |
| GET | `/api/tasks/:id` | `TasksController` | `RolesGuard` | same |
| GET | `/api/tasks/status/:status` | `TasksController` | `RolesGuard` | same |
| GET | `/api/tasks/priority/:priority` | `TasksController` | `RolesGuard` | same |
| GET | `/api/tasks/worker/:workerId` | `TasksController` | `RolesGuard` | same |
| POST | `/api/tasks` | `TasksController` | `RolesGuard` | same |
| PUT | `/api/tasks/:id` | `TasksController` | `RolesGuard` | same |
| PATCH | `/api/tasks/:id/status` | `TasksController` | `RolesGuard` | same |
| DELETE | `/api/tasks/:id` | `TasksController` | `RolesGuard` | same |
| GET | `/api/crops` | `CropsController` | `RolesGuard` | `crops/crops.controller.ts` |
| GET | `/api/crops/:id` | `CropsController` | `RolesGuard` | same |
| GET | `/api/crops/field/:field` | `CropsController` | `RolesGuard` | same |
| GET | `/api/crops/season/:season` | `CropsController` | `RolesGuard` | same |
| GET | `/api/crops/status/:status` | `CropsController` | `RolesGuard` | same |
| POST | `/api/crops` | `CropsController` | `RolesGuard` | same |
| PUT | `/api/crops/:id` | `CropsController` | `RolesGuard` | same |
| DELETE | `/api/crops/:id` | `CropsController` | `RolesGuard` | same |
| GET | `/api/crops/:id/timeline` | `CropsController` | `RolesGuard` | same |
| PUT | `/api/crops/:id/timeline` | `CropsController` | `RolesGuard` | same |
| POST | `/api/crops/:id/timeline/confirm` | `CropsController` | `RolesGuard` | same |
| POST | `/api/crops/:id/timeline/request` | `CropsController` | `RolesGuard` | same |
| GET | `/api/resources` | `ResourcesController` | `RolesGuard` | `resources/resources.controller.ts` |
| GET | `/api/resources/pesticides` | `ResourcesController` | `RolesGuard` | same |
| GET | `/api/resources/fertilizers` | `ResourcesController` | `RolesGuard` | same |
| GET | `/api/resources/low-stock/all` | `ResourcesController` | `RolesGuard` | same |
| GET | `/api/resources/type/:type` | `ResourcesController` | `RolesGuard` | same |
| GET | `/api/resources/:id` | `ResourcesController` | `RolesGuard` | same |
| POST | `/api/resources` | `ResourcesController` | `RolesGuard` | same |
| PUT | `/api/resources/:id` | `ResourcesController` | `RolesGuard` | same |
| DELETE | `/api/resources/:id` | `ResourcesController` | `RolesGuard` | same |
| GET | `/api/issues` | `IssuesController` | `RolesGuard` | `issues/issues.controller.ts` |
| GET | `/api/issues/stats/overview` | `IssuesController` | `RolesGuard` | same |
| GET | `/api/issues/:id` | `IssuesController` | `RolesGuard` | same |
| GET | `/api/issues/status/:status` | `IssuesController` | `RolesGuard` | same |
| GET | `/api/issues/category/:category` | `IssuesController` | `RolesGuard` | same |
| POST | `/api/issues` | `IssuesController` | `RolesGuard` | same |
| PUT | `/api/issues/:id` | `IssuesController` | `RolesGuard` | same |
| PATCH | `/api/issues/:id/status` | `IssuesController` | `RolesGuard` | same |
| PATCH | `/api/issues/:id/assign` | `IssuesController` | `RolesGuard` | same |
| DELETE | `/api/issues/:id` | `IssuesController` | `RolesGuard` | same |
| GET | `/api/attendance/by-date/:date` | `AttendanceController` | `RolesGuard` | `attendance/attendance.controller.ts` |
| GET | `/api/attendance/user/:userId` | `AttendanceController` | `RolesGuard` | same |
| POST | `/api/attendance/check-in` | `AttendanceController` | `RolesGuard` | same |
| PATCH | `/api/attendance/check-out` | `AttendanceController` | `RolesGuard` | same |
| PATCH | `/api/attendance/approve` | `AttendanceController` | `RolesGuard` | same |
| PUT | `/api/attendance/:id` | `AttendanceController` | `RolesGuard` | same |
| GET | `/api/wages/:userId` | `WagesController` | `RolesGuard` | `wages/wages.controller.ts` |
| POST | `/api/wages/calculate` | `WagesController` | `RolesGuard` | same |
| PATCH | `/api/wages/:id/paid` | `WagesController` | `RolesGuard` | same |
| GET | `/api/leaves/:userId` | `LeavesController` | `RolesGuard` | `leaves/leaves.controller.ts` |
| GET | `/api/leaves/pending/all` | `LeavesController` | `RolesGuard` | same |
| POST | `/api/leaves` | `LeavesController` | `RolesGuard` | same |
| PATCH | `/api/leaves/:id/approve` | `LeavesController` | `RolesGuard` | same |
| PATCH | `/api/leaves/:id/reject` | `LeavesController` | `RolesGuard` | same |
| GET | `/api/messages` | `MessagesController` | `RolesGuard` | `messages/messages.controller.ts` |
| GET | `/api/messages/:id` | `MessagesController` | `RolesGuard` | same |
| GET | `/api/messages/user/:userId` | `MessagesController` | `RolesGuard` | same |
| GET | `/api/messages/conversation` | `MessagesController` | `RolesGuard` | same |
| GET | `/api/messages/supervisor/:id/conversations` | `MessagesController` | `RolesGuard` | same |
| GET | `/api/messages/farmer/:id/supervisor-chat` | `MessagesController` | `RolesGuard` | same |
| POST | `/api/messages` | `MessagesController` | `RolesGuard` | same |
| PUT | `/api/messages/:id` | `MessagesController` | `RolesGuard` | same |
| PUT | `/api/messages/:id/read` | `MessagesController` | `RolesGuard` | same |
| PUT | `/api/messages/conversation/read` | `MessagesController` | `RolesGuard` | same |
| DELETE | `/api/messages/:id` | `MessagesController` | `RolesGuard` | same |
| GET | `/api/inspections` | `InspectionsController` | `RolesGuard` | `inspections/inspections.controller.ts` |
| GET | `/api/inspections/:id` | `InspectionsController` | `RolesGuard` | same |
| POST | `/api/inspections` | `InspectionsController` | `RolesGuard` | same |
| PUT | `/api/inspections/:id` | `InspectionsController` | `RolesGuard` | same |
| DELETE | `/api/inspections/:id` | `InspectionsController` | `RolesGuard` | same |
| GET | `/api/inspections/requests/all` | `InspectionsController` | `RolesGuard` | same |
| GET | `/api/inspections/requests/pending` | `InspectionsController` | `RolesGuard` | same |
| GET | `/api/inspections/requests/:id` | `InspectionsController` | `RolesGuard` | same |
| POST | `/api/inspections/requests` | `InspectionsController` | `RolesGuard` | same |
| PUT | `/api/inspections/requests/:id/respond` | `InspectionsController` | `RolesGuard` | same |
| DELETE | `/api/inspections/requests/:id` | `InspectionsController` | `RolesGuard` | same |
| GET | `/api/suggestions` | `SuggestionsController` | `RolesGuard` | `suggestions/suggestions.controller.ts` |
| GET | `/api/suggestions/:id` | `SuggestionsController` | `RolesGuard` | same |
| GET | `/api/suggestions/farmer/:id` | `SuggestionsController` | `RolesGuard` | same |
| GET | `/api/suggestions/supervisor/:id` | `SuggestionsController` | `RolesGuard` | same |
| POST | `/api/suggestions` | `SuggestionsController` | `RolesGuard` | same |
| PUT | `/api/suggestions/:id` | `SuggestionsController` | `RolesGuard` | same |
| DELETE | `/api/suggestions/:id` | `SuggestionsController` | `RolesGuard` | same |
| GET | `/api/finance` | `FinanceController` | `RolesGuard` | `finance/finance.controller.ts` |
| GET | `/api/finance/summary` | `FinanceController` | `RolesGuard` | same |
| GET | `/api/finance/expenses` | `FinanceController` | `RolesGuard` | same |
| POST | `/api/finance` | `FinanceController` | `RolesGuard` | same |
| PUT | `/api/finance` | `FinanceController` | `RolesGuard` | same |
| PUT | `/api/finance/expenses` | `FinanceController` | `RolesGuard` | same |
| POST | `/api/verifications/submit` | `VerificationsController` | `RolesGuard` | `verifications/verifications.controller.ts` |
| GET | `/api/verifications/my-status` | `VerificationsController` | `RolesGuard` | same |
| GET | `/api/verifications/pending` | `VerificationsController` | `RolesGuard` | same |
| GET | `/api/verifications/supervisors/pending` | `VerificationsController` | `RolesGuard` | same |
| GET | `/api/verifications/supervisors` | `VerificationsController` | `RolesGuard` | same |
| PATCH | `/api/verifications/supervisors/:userId/approve` | `VerificationsController` | `RolesGuard` | same |
| PATCH | `/api/verifications/supervisors/:userId/reject` | `VerificationsController` | `RolesGuard` | same |
| GET | `/api/verifications/all` | `VerificationsController` | `RolesGuard` | same |
| PATCH | `/api/verifications/:id/approve` | `VerificationsController` | `RolesGuard` | same |
| PATCH | `/api/verifications/:id/reject` | `VerificationsController` | `RolesGuard` | same |
| GET | `/api/plans/system` | `PlansController` | `RolesGuard` | `plans/plans.controller.ts` |
| GET | `/api/plans/supervisor/:id` | `PlansController` | `RolesGuard` | same |
| GET | `/api/plans/supervisor/:id/capacity` | `PlansController` | `RolesGuard` | same |
| GET | `/api/plans/resolve` | `PlansController` | `RolesGuard` | same |
| GET | `/api/plans/:id` | `PlansController` | `RolesGuard` | same |
| GET | `/api/supervisions/discover` | `SupervisionsController` | `RolesGuard` | `supervisions/supervisions.controller.ts` |
| GET | `/api/supervisions/supervisor/:id/profile` | `SupervisionsController` | `RolesGuard` | same |
| POST | `/api/supervisions/request` | `SupervisionsController` | `RolesGuard` | same |
| GET | `/api/supervisions/my-requests` | `SupervisionsController` | `RolesGuard` | same |
| GET | `/api/supervisions/my-status` | `SupervisionsController` | `RolesGuard` | same |
| GET | `/api/supervisions/farmer/:id` | `SupervisionsController` | `RolesGuard` | same |
| GET | `/api/supervisions/incoming` | `SupervisionsController` | `RolesGuard` | same |
| GET | `/api/supervisions/supervisor/:id` | `SupervisionsController` | `RolesGuard` | same |
| PATCH | `/api/supervisions/:id/respond` | `SupervisionsController` | `RolesGuard` | same |
| PATCH | `/api/supervisions/:id/cancel` | `SupervisionsController` | `RolesGuard` | same |
| GET | `/api/agribazaar/config` | `AgribazaarController` | `RolesGuard` | `agribazaar/agribazaar.controller.ts` |
| GET | `/api/agribazaar/products` | `AgribazaarController` | `RolesGuard` | same |
| GET | `/api/agribazaar/products/search` | `AgribazaarController` | `RolesGuard` | same |
| GET | `/api/agribazaar/products/category/:category` | `AgribazaarController` | `RolesGuard` | same |
| GET | `/api/agribazaar/products/:id` | `AgribazaarController` | `RolesGuard` | same |
| GET | `/api/analytics/report` | `AnalyticsController` | `RolesGuard` | `analytics/analytics.controller.ts` |
| GET | `/api/onboarding/status` | `OnboardingController` | (none, but `FarmerOnboardingGuard` may apply) | `onboarding/onboarding.controller.ts` |
| GET | `/api/payments/status` | `PaymentsController` | `RolesGuard` | `payments/payments.controller.ts` |
| POST | `/api/payments/initiate` | `PaymentsController` | `RolesGuard` | same |
| POST | `/api/payments/:id/confirm` | `PaymentsController` | `RolesGuard` | same |
| POST | `/api/upload` | `UploadController` | `RolesGuard` | `upload/upload.controller.ts` |
| GET | `/api/presence/online` | `PresenceController` | `RolesGuard` (class-level) | `presence/presence.controller.ts` |

> **Why the `(none)` columns?** The controllers are decorated with `@UseGuards(RolesGuard)` at the class level, but the actual role check inside `RolesGuard` is bypassed when no `@Roles(...)` is present. This means any request that supplies `x-role` + `x-user-id` with a valid user is allowed through (F-001 and similar gaps).

## Response shape contract

```jsonc
// Success
{
  "success": true,
  "data": <T>,
  "message": "Operation successful"
}

// Error
{
  "success": false,
  "data": null,
  "message": "Validation failed" | "Internal server error" | <HttpException message>,
  "errors": [ { "field": "email", "message": "email must be an email" } ]
}
```

Frontend `api-client.js` reads `data.success` first; if `false`, it throws an `Error` with the message.
