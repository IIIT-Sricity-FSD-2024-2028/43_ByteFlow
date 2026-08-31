# Tasks module

## Purpose

Task creation, assignment, status updates.

## Files

- `backend/src/tasks/tasks.controller.ts`
- `backend/src/tasks/tasks.service.ts`
- `backend/src/tasks/tasks.repository.ts`
- `backend/src/tasks/dto/` (if any)
- `backend/src/tasks/entities/` (TypeORM, unused)

## Endpoints

- `GET /api/tasks`
- `GET /api/tasks/:id`
- `GET /api/tasks/status/:status`
- `GET /api/tasks/priority/:priority`
- `GET /api/tasks/worker/:workerId`
- `POST /api/tasks`
- `PUT /api/tasks/:id`
- `PATCH /api/tasks/:id/status`
- `DELETE /api/tasks/:id`

## Behaviour

- `TasksService.create` calls `TasksRepository.create` and then `BroadcastGateway.broadcastTaskChange('created', task)`.
- The broadcast notifies the creator's personal room, each assigned worker's personal room, and the role:Farmer / role:Supervisor rooms.
- `RequestLoggingMiddleware` is bound to `TasksController` — task routes ARE logged.
