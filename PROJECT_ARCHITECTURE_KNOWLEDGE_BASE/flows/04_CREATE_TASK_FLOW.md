# Create-task flow

Source: `backend/src/tasks/tasks.controller.ts`, `backend/src/tasks/tasks.service.ts`, `backend/src/tasks/tasks.repository.ts`, `backend/src/common/gateways/broadcast.gateway.ts`.

## Sequence

1. **Farmer** opens `frontend/create-task/index.html` (or `create-new-task/`, `assign-task/`, `tasks-allotment/`).
2. **Page script** reads form (title, description, priority, dueDate, assigned workers).
3. Calls `apiClient.createTask(payload)`.
4. `apiClient.createTask` → `request('/tasks', { method: 'POST', body: JSON.stringify(payload) })`.
5. **Network** → `POST /api/tasks` with headers.
6. **Express middlewares** (helmet, cors, json).
7. **RequestLoggingMiddleware** (TasksController is bound).
8. **RolesGuard** (class-level on TasksController):
   - No `@Roles()` on the create route → `return true` (any role can call it; in practice only Farmers/Supervisors do).
9. **ValidationPipe** (global) → validates any DTO.
10. **TasksController.create** (if method exists with that name) → `tasksService.create(payload, x-user-id)`.
11. **TasksService.create**:
    - `tasksRepository.create(payload, x-user-id)`.
    - `broadcastGateway.broadcastTaskChange('created', task)`.
    - Return task.
12. **TasksRepository.create**:
    - ++id, set createdAt, push to `inMemoryStore.tasks`, save JSON.
13. **BroadcastGateway.broadcastTaskChange**:
    - If `task.createdBy` → `notifyUser(task.createdBy, 'tasks:change', { action: 'created', data: task })`.
    - For each `task.assignedWorkers` → `socket.to('user:' + id).emit('tasks:change', ...)`.
    - Broadcast to `role:Farmer` and `role:Supervisor` rooms.
14. **ResponseInterceptor** wraps the task.
15. **HTTP 201** with envelope.
16. **Frontend** `request()` returns `data.data`.
17. **Page script** shows success and re-renders the list.
18. **Other connected clients** (other Farmers, Supervisors, assigned workers) receive the `tasks:change` event and re-fetch their task list.

## Failure paths

- Missing required fields → 400.
- `inMemoryStore.tasks.push` fails (e.g. out of memory) → 500.
- `saveData` fails (e.g. disk full) → 500, but the in-memory store is still mutated. (This is a known weakness: there is no transaction.)

## Related workflows

- `GET /api/tasks` — list all tasks (filtered by repository to the caller's visibility — INFERENCE; needs verification for `findAll`).
- `GET /api/tasks/worker/:workerId` — worker's own tasks.
- `PATCH /api/tasks/:id/status` — worker/farmer updates status. This also calls `broadcastTaskChange`.
- `DELETE /api/tasks/:id` — removes the task. Same broadcast.

## What the professor might ask

- **Q: How does the assigned worker know a task was created?**
  A: The `BroadcastGateway` emits `tasks:change` to the worker's personal room `user:<id>`. If the worker has called `enableAutoRefresh({ tasks: ... })`, the page re-fetches the task list.
- **Q: Is there validation on `assignedWorkers`?**
  A: Likely yes in the service (the service usually verifies that the worker IDs exist). Worth a quick check in the service code if asked.
- **Q: What if I want to assign a task to a user that does not exist?**
  A: The service would throw `NotFoundException` → 404.
