# 41 — API → Database Mapping

Every endpoint writes to or reads from one of the arrays in `inMemoryStore` (or returns a derived value).

| Endpoint | In-memory array | Operation |
| --- | --- | --- |
| `POST /api/auth/login` | `users` | READ (filter by email/phone) |
| `POST /api/auth/register` | `users` | INSERT |
| `GET /api/auth/me` | `users` | READ (by id from JWT) |
| `GET /api/users` | `users` | READ (all) |
| `GET /api/users/:id` | `users` | READ (by id) |
| `GET /api/users/role/:role` | `users` | READ (filter) |
| `GET /api/users/search/query` | `users` | READ (substring search) |
| `GET /api/users/farmers/overview` | `users` + derived | READ |
| `GET /api/users/supervisor/:id/farmers` | `users` | READ (filter by `assignedSupervisorId`) |
| `POST /api/users` | `users` | INSERT |
| `PUT /api/users/:id` | `users` | UPDATE |
| `DELETE /api/users/:id` | `users` | DELETE |
| `GET /api/users/pending-approvals` | `users` | READ (filter `status === 'PENDING_VERIFICATION'`) |
| `PATCH /api/users/:id/approve` | `users` | UPDATE (`status = active`) |
| `PATCH /api/users/:id/reject` | `users` | UPDATE (`status = REJECTED`) |
| `POST /api/users/link-worker` | `users` | UPDATE (`assignedFarmerId`) |
| `PUT /api/users/:id/farmer-profile` | `users` | UPDATE (`farmerProfile`, `farmerProfileCompleted`) |
| `GET /api/farmers/:id` | `farmers` | READ |
| `POST /api/farmers` | `farmers` | INSERT |
| `PATCH /api/farmers/:id` | `farmers` | UPDATE |
| `GET /api/tasks` | `tasks` | READ |
| `GET /api/tasks/:id` | `tasks` | READ |
| `GET /api/tasks/status/:status` | `tasks` | READ (filter) |
| `GET /api/tasks/priority/:priority` | `tasks` | READ (filter) |
| `GET /api/tasks/worker/:workerId` | `tasks` | READ (filter `assignedWorkers`) |
| `POST /api/tasks` | `tasks` | INSERT |
| `PUT /api/tasks/:id` | `tasks` | UPDATE |
| `PATCH /api/tasks/:id/status` | `tasks` | UPDATE |
| `DELETE /api/tasks/:id` | `tasks` | DELETE |
| `GET /api/crops` | `crops` | READ |
| `GET /api/crops/:id` | `crops` | READ |
| `GET /api/crops/field/:field` | `crops` | READ (filter) |
| `GET /api/crops/season/:season` | `crops` | READ (filter) |
| `GET /api/crops/status/:status` | `crops` | READ (filter) |
| `POST /api/crops` | `crops` | INSERT |
| `PUT /api/crops/:id` | `crops` | UPDATE |
| `DELETE /api/crops/:id` | `crops` | DELETE |
| `GET /api/crops/:id/timeline` | `crops` | READ |
| `PUT /api/crops/:id/timeline` | `crops` | UPDATE |
| `POST /api/crops/:id/timeline/confirm` | `crops` | UPDATE |
| `POST /api/crops/:id/timeline/request` | `crops` | UPDATE |
| `GET /api/resources` | `resources` | READ |
| `GET /api/resources/pesticides` | `resources` | READ (filter `type === 'pesticide'`) |
| `GET /api/resources/fertilizers` | `resources` | READ (filter) |
| `GET /api/resources/low-stock/all` | `resources` | READ (filter `quantity < threshold`) |
| `GET /api/resources/type/:type` | `resources` | READ (filter) |
| `GET /api/resources/:id` | `resources` | READ |
| `POST /api/resources` | `resources` | INSERT |
| `PUT /api/resources/:id` | `resources` | UPDATE |
| `DELETE /api/resources/:id` | `resources` | DELETE |
| `GET /api/issues` | `issues` | READ |
| `GET /api/issues/stats/overview` | `issues` | READ (aggregate) |
| `GET /api/issues/:id` | `issues` | READ |
| `GET /api/issues/status/:status` | `issues` | READ (filter) |
| `GET /api/issues/category/:category` | `issues` | READ (filter) |
| `POST /api/issues` | `issues` | INSERT |
| `PUT /api/issues/:id` | `issues` | UPDATE |
| `PATCH /api/issues/:id/status` | `issues` | UPDATE |
| `PATCH /api/issues/:id/assign` | `issues` | UPDATE |
| `DELETE /api/issues/:id` | `issues` | DELETE |
| `GET /api/attendance/by-date/:date` | `attendance` | READ (filter) |
| `GET /api/attendance/user/:userId` | `attendance` | READ (filter) |
| `POST /api/attendance/check-in` | `attendance` | INSERT |
| `PATCH /api/attendance/check-out` | `attendance` | UPDATE |
| `PATCH /api/attendance/approve` | `attendance` | UPDATE |
| `PUT /api/attendance/:id` | `attendance` | UPDATE |
| `GET /api/wages/:userId` | `wages` | READ |
| `POST /api/wages/calculate` | `wages` | INSERT |
| `PATCH /api/wages/:id/paid` | `wages` | UPDATE |
| `GET /api/leaves/:userId` | `leaves` | READ |
| `GET /api/leaves/pending/all` | `leaves` | READ (filter) |
| `POST /api/leaves` | `leaves` | INSERT |
| `PATCH /api/leaves/:id/approve` | `leaves` | UPDATE |
| `PATCH /api/leaves/:id/reject` | `leaves` | UPDATE |
| `GET /api/messages` | `messages` | READ |
| `GET /api/messages/:id` | `messages` | READ |
| `GET /api/messages/user/:userId` | `messages` | READ (filter) |
| `GET /api/messages/conversation` | `messages` | READ (filter) |
| `GET /api/messages/supervisor/:id/conversations` | `messages` | READ (group) |
| `GET /api/messages/farmer/:id/supervisor-chat` | `messages` | READ (filter) |
| `POST /api/messages` | `messages` | INSERT |
| `PUT /api/messages/:id` | `messages` | UPDATE |
| `PUT /api/messages/:id/read` | `messages` | UPDATE |
| `PUT /api/messages/conversation/read` | `messages` | UPDATE |
| `DELETE /api/messages/:id` | `messages` | DELETE |
| `GET /api/inspections` | `inspections` | READ |
| `GET /api/inspections/:id` | `inspections` | READ |
| `POST /api/inspections` | `inspections` | INSERT |
| `PUT /api/inspections/:id` | `inspections` | UPDATE |
| `DELETE /api/inspections/:id` | `inspections` | DELETE |
| `GET /api/inspections/requests/all` | `inspectionRequests` | READ |
| `GET /api/inspections/requests/pending` | `inspectionRequests` | READ (filter) |
| `GET /api/inspections/requests/:id` | `inspectionRequests` | READ |
| `POST /api/inspections/requests` | `inspectionRequests` | INSERT |
| `PUT /api/inspections/requests/:id/respond` | `inspectionRequests` | UPDATE |
| `DELETE /api/inspections/requests/:id` | `inspectionRequests` | DELETE |
| `GET /api/suggestions` | `suggestions` | READ |
| `GET /api/suggestions/:id` | `suggestions` | READ |
| `GET /api/suggestions/farmer/:id` | `suggestions` | READ (filter) |
| `GET /api/suggestions/supervisor/:id` | `suggestions` | READ (filter) |
| `POST /api/suggestions` | `suggestions` | INSERT |
| `PUT /api/suggestions/:id` | `suggestions` | UPDATE |
| `DELETE /api/suggestions/:id` | `suggestions` | DELETE |
| `GET /api/finance` | `finance` | READ |
| `GET /api/finance/summary` | `finance` | READ (aggregate) |
| `GET /api/finance/expenses` | `finance` | READ (filter) |
| `POST /api/finance` | `finance` | INSERT |
| `PUT /api/finance` | `finance` | UPDATE |
| `PUT /api/finance/expenses` | `finance` | UPDATE |
| `POST /api/verifications/submit` | `supervisorVerifications` | INSERT |
| `GET /api/verifications/my-status` | `supervisorVerifications` + `users` | READ (joined) |
| `GET /api/verifications/pending` | `supervisorVerifications` | READ (filter) |
| `GET /api/verifications/supervisors/pending` | `users` | READ (filter) |
| `GET /api/verifications/supervisors` | `users` | READ (filter `role === Supervisor`) |
| `PATCH /api/verifications/supervisors/:userId/approve` | `users`, `supervisorVerifications` | UPDATE |
| `PATCH /api/verifications/supervisors/:userId/reject` | `users`, `supervisorVerifications` | UPDATE |
| `GET /api/verifications/all` | `supervisorVerifications` | READ |
| `PATCH /api/verifications/:id/approve` | `supervisorVerifications`, `users` | UPDATE |
| `PATCH /api/verifications/:id/reject` | `supervisorVerifications`, `users` | UPDATE |
| `GET /api/plans/system` | (hard-coded in `system-plans.ts`) | READ (static) |
| `GET /api/plans/supervisor/:id` | `supervisions` (aggregate) | READ |
| `GET /api/plans/supervisor/:id/capacity` | `supervisions` (aggregate) | READ |
| `GET /api/plans/resolve` | `system-plans.ts` | READ (static) |
| `GET /api/plans/:id` | `system-plans.ts` | READ (static) |
| `GET /api/supervisions/discover` | `users` (filter `Supervisor`) | READ |
| `GET /api/supervisions/supervisor/:id/profile` | `users` | READ |
| `POST /api/supervisions/request` | `supervisions` | INSERT |
| `GET /api/supervisions/my-requests` | `supervisions` | READ (filter `farmerId === me`) |
| `GET /api/supervisions/my-status` | `supervisions` | READ (filter) |
| `GET /api/supervisions/farmer/:id` | `supervisions` | READ (filter) |
| `GET /api/supervisions/incoming` | `supervisions` | READ (filter `supervisorId === me`) |
| `GET /api/supervisions/supervisor/:id` | `supervisions` | READ (filter) |
| `PATCH /api/supervisions/:id/respond` | `supervisions` | UPDATE |
| `PATCH /api/supervisions/:id/cancel` | `supervisions` | UPDATE |
| `GET /api/agribazaar/config` | (hard-coded in `agribazaar/data/`) | READ (static) |
| `GET /api/agribazaar/products` | (hard-coded) | READ (static) |
| `GET /api/agribazaar/products/search` | (hard-coded) | READ (static) |
| `GET /api/agribazaar/products/category/:category` | (hard-coded) | READ (static) |
| `GET /api/agribazaar/products/:id` | (hard-coded) | READ (static) |
| `GET /api/analytics/report` | multiple arrays | READ (aggregate) |
| `GET /api/onboarding/status` | `users` | READ (derived) |
| `GET /api/payments/status` | `payments` | READ |
| `POST /api/payments/initiate` | `payments` | INSERT |
| `POST /api/payments/:id/confirm` | `payments` | UPDATE |
| `POST /api/upload` | filesystem (`backend/uploads/`) | INSERT |
| `GET /api/presence/online` | (in-memory `Map` in `BroadcastGateway`) | READ |

## Summary

- Every endpoint is a direct read or write of one of the 17 in-memory arrays, or a derived aggregation across them.
- There are no joins in the relational sense; "joins" are implemented as in-memory lookups inside the service.
- "Indexes" do not exist; every read is a linear scan.
