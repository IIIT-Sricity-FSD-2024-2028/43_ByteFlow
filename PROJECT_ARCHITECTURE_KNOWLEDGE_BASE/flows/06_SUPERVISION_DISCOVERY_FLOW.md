# Supervision discovery flow

Source: `backend/src/supervisions/supervisions.controller.ts`, `backend/src/supervisions/supervisions.service.ts`, `backend/src/plans/system-plans.ts`, `backend/src/plans/plans.service.ts`.

## Sequence

1. **Farmer** opens `frontend/find-supervisors/index.html`.
2. Page script calls `apiClient.discoverSupervisors(filters, crop)`.
3. `discoverSupervisors` → `GET /api/supervisions/discover?crop=...&location=...&...`.
4. **SupervisionsController.discover** → `supervisionsService.discover(filters)`.
5. **SupervisionsService.discover**:
   - Reads supervisors from `inMemoryStore.users` (`role === 'Supervisor'`).
   - For each supervisor, looks up their supervision plans (`inMemoryStore.plans` historically, or recomputed from `system-plans.ts`).
   - Filters by crop, location, capacity.
   - Returns the list.
6. **ResponseInterceptor** wraps the list.
7. **HTTP 200** with envelope.
8. **Frontend** renders the list of supervisors with their plans and capacity.

## Requesting supervision

1. **Farmer** picks a supervisor + plan and clicks "Request".
2. `apiClient.requestSupervision({ supervisorId, planCode })` → `POST /api/supervisions/request`.
3. **SupervisionsController.request** → `supervisionsService.request(...)`.
4. **SupervisionsService.request**:
   - Validates the planCode is one of the system plans (in `system-plans.ts`).
   - Creates a `supervision` record `{ id, farmerId, supervisorId, planCode, status: 'pending' }`.
   - Pushes to `inMemoryStore.supervisions`.
   - Saves.
5. The supervisor can later respond via `PATCH /api/supervisions/:id/respond` with `{ accept: true|false, reason }`.

## Plan capacity

- `GET /api/plans/supervisor/:id/capacity` returns the supervisor's remaining capacity under each system plan.
- Capacity is decremented when a supervision is accepted.
- The system plans (`system-plans.ts`) are the canonical pricing/capacity reference.

## What the professor might ask

- **Q: How does the system know which plans a supervisor offers?**
  A: The plans are system-defined (in `system-plans.ts`). Supervisors don't author plans — they just have a capacity per plan.
- **Q: What happens if the supervisor already has 10 farmers and tries to accept an 11th?**
  A: The service should reject with `ForbiddenException` or `BadRequestException`. The exact behaviour is in the service code.
- **Q: Can a farmer request supervision from themselves?**
  A: No, because the user lookup would not match a supervisor role.
