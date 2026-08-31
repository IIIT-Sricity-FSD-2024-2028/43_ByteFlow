# 01 — Endpoint Detail

A condensed detail table for the most-asked-about endpoints. The full list is in `00_API_INDEX.md`.

## Auth

| Endpoint | Frontend caller | Controller | Service | DB | Auth | Risks |
| --- | --- | --- | --- | --- | --- | --- |
| POST /api/auth/login | `frontend/<role>-login/`, `unified-login/` | `AuthController.login` | `AuthService.login` | `users` (read) | none | bcrypt compares |
| POST /api/auth/register | `frontend/register/` | `AuthController.register` | `AuthService.register` → `UsersService.createUser` | `users` (insert) | none | Superuser self-reg rejected |
| GET /api/auth/me | api-client internal | `AuthController.me` | `JwtStrategy.validate` | `users` (read) | JwtAuthGuard | token expiry |

## Users

| Endpoint | Frontend caller | Controller | Service | DB | Auth | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| GET /api/users | many admin pages | `UsersController.findAll` | `UsersService.getAllUsers` | `users` | RolesGuard (no @Roles) | **F-001**: no role check |
| GET /api/users/:id | various | `UsersController.findOne` | `UsersService.getUserById` | `users` | RolesGuard | 404 if not found |
| GET /api/users/role/:role | role-filter dropdowns | `UsersController.findByRole` | `UsersService.getUsersByRole` | `users` | RolesGuard | filter |
| GET /api/users/search/query | search boxes | `UsersController.search` | `UsersService.searchUsers` | `users` | RolesGuard | substring |
| GET /api/users/farmers/overview | supervisor pages | `UsersController.getFarmersOverview` | `UsersService.getFarmersOverviewForSupervisor` | `users` | RolesGuard + `@Roles(SUPERVISOR)` | enforced |
| GET /api/users/supervisor/:id/farmers | supervisor pages | `UsersController` (similar) | `UsersService` | `users` | RolesGuard | filter by `assignedSupervisorId` |
| POST /api/users | `add-new-worker/`, etc. | `UsersController.create` | `UsersService.createUser` | `users` (insert) | RolesGuard | bcrypt hash |
| PUT /api/users/:id | profile pages | `UsersController.update` | `UsersService.updateUser` | `users` (update) | RolesGuard | normalize |
| DELETE /api/users/:id | admin pages | `UsersController.delete` | `UsersService.deleteUser` | `users` (delete) | RolesGuard | broadcast |
| GET /api/users/pending-approvals | admin pages | `UsersController` | `UsersService` | `users` | RolesGuard | filter |
| PATCH /api/users/:id/approve | admin pages | `UsersController.approve` | `UsersService.approveUser` | `users` (update) | RolesGuard | flip status |
| PATCH /api/users/:id/reject | admin pages | `UsersController.reject` | `UsersService.rejectUser` | `users` (update) | RolesGuard | flip status |
| POST /api/users/link-worker | `worker-management-farmer/` | `UsersController.linkWorker` | `UsersService.linkWorkerToFarmer` | `users` (update) | RolesGuard | sets `assignedFarmerId` |
| PUT /api/users/:id/farmer-profile | `complete-farmer-profile/`, `profile-settings-farmer/` | `UsersController.updateFarmerProfile` | `UsersService.updateFarmerProfile` | `users` (update) | RolesGuard | sets `farmerProfile` and `farmerProfileCompleted` |

## Tasks

| Endpoint | Frontend caller | Controller | Service | DB | Auth |
| --- | --- | --- | --- | --- | --- |
| GET /api/tasks | dashboards | `TasksController.findAll` | `TasksService.findAll` | `tasks` | RolesGuard |
| GET /api/tasks/worker/:id | worker dashboard | `TasksController.findByWorker` | `TasksService.findByWorker` | `tasks` | RolesGuard |
| POST /api/tasks | `create-task/`, `assign-task/`, `tasks-allotment/` | `TasksController.create` | `TasksService.create` | `tasks` (insert) | RolesGuard |
| PATCH /api/tasks/:id/status | worker / farmer | `TasksController.updateStatus` | `TasksService.updateStatus` | `tasks` (update) | RolesGuard |

## Crops

| Endpoint | Frontend caller | Controller | Service | DB | Auth |
| --- | --- | --- | --- | --- | --- |
| POST /api/crops | `crop-planning/` | `CropsController.create` | `CropsService.create` | `crops` | RolesGuard |
| PUT /api/crops/:id | `crop-planning/` | `CropsController.update` | `CropsService.update` | `crops` | RolesGuard |
| PUT /api/crops/:id/timeline | `crop-timeline/`, `modify-crop-timeline/` | `CropsController.saveTimeline` | `CropsService.saveTimeline` | `crops` | RolesGuard |
| POST /api/crops/:id/timeline/confirm | timeline pages | `CropsController.confirmTimeline` | `CropsService.confirmTimeline` | `crops` | RolesGuard |
| POST /api/crops/:id/timeline/request | timeline pages | `CropsController.requestTimeline` | `CropsService.requestTimeline` | `crops` | RolesGuard |

## Attendance

| Endpoint | Frontend caller | Controller | Service | DB | Auth |
| --- | --- | --- | --- | --- | --- |
| POST /api/attendance/check-in | `worker-attendance/` | `AttendanceController.checkIn` | `AttendanceService.checkIn` | `attendance` | RolesGuard |
| PATCH /api/attendance/check-out | `worker-attendance/` | `AttendanceController.checkOut` | `AttendanceService.checkOut` | `attendance` | RolesGuard |
| PATCH /api/attendance/approve | `attendance-management/` | `AttendanceController.approve` | `AttendanceService.approve` | `attendance` | RolesGuard |

## Supervisions

| Endpoint | Frontend caller | Controller | Service | DB | Auth |
| --- | --- | --- | --- | --- | --- |
| GET /api/supervisions/discover | `find-supervisors/` | `SupervisionsController.discover` | `SupervisionsService.discover` | `users` (filter) | RolesGuard |
| POST /api/supervisions/request | `select-subscription/` | `SupervisionsController.request` | `SupervisionsService.request` | `supervisions` | RolesGuard |
| PATCH /api/supervisions/:id/respond | supervisor pages | `SupervisionsController.respond` | `SupervisionsService.respond` | `supervisions` | RolesGuard |
| PATCH /api/supervisions/:id/cancel | farmer pages | `SupervisionsController.cancel` | `SupervisionsService.cancel` | `supervisions` | RolesGuard |

## File upload

| Endpoint | Frontend caller | Controller | Service | Storage | Auth |
| --- | --- | --- | --- | --- | --- |
| POST /api/upload | (varies — supervisor KYC, resource images) | `UploadController.upload` | `UploadService.handle` | `backend/uploads/` | RolesGuard |

## Payments (stub)

| Endpoint | Frontend caller | Controller | Service | DB | Auth |
| --- | --- | --- | --- | --- | --- |
| GET /api/payments/status | `farmer-payment/` | `PaymentsController.getStatus` | `PaymentsService.getStatus` | `payments` | RolesGuard |
| POST /api/payments/initiate | `farmer-payment/` | `PaymentsController.initiate` | `PaymentsService.initiate` | `payments` | RolesGuard |
| POST /api/payments/:id/confirm | `farmer-payment/` | `PaymentsController.confirm` | `PaymentsService.confirm` | `payments` | RolesGuard |

## WebSocket

| Event | Source | Consumers |
| --- | --- | --- |
| `users:change` | `UsersService` | role:Superuser, role:Supervisor rooms + creator's room |
| `tasks:change` | `TasksService` | role:Farmer, role:Supervisor, creator, each assigned worker |
| `crops:change` | `CropsService` | role:Farmer, role:Supervisor, creator |
| `resources:change` | `ResourcesService` | role:Farmer, role:Supervisor, role:Worker, creator |
| `issues:change` | `IssuesService` | role:Farmer, role:Supervisor, reporter, assignee |
| `attendance:change` | `AttendanceService` | role:Farmer, role:Supervisor, the worker |
| `presence:online` / `presence:offline` | `BroadcastGateway` | all clients |
| `checkin:approved` / `checkout:approved` | `AttendanceService` | the worker's room |
