# Users module

## Purpose

CRUD over all users, role-based filtering, approval flow, farmer profile updates, worker linking.

## Files

- `backend/src/users/users.module.ts`
- `backend/src/users/users.controller.ts`
- `backend/src/users/users.service.ts`
- `backend/src/users/users.repository.ts`
- `backend/src/users/entities/user.entity.ts` (TypeORM, unused)
- `backend/src/users/dto/create-user.dto.ts`
- `backend/src/users/dto/update-user.dto.ts`
- `backend/src/users/name.utils.ts`
- `backend/src/users/user-sanitize.utils.ts`
- `backend/src/users/users.service.spec.ts`
- `backend/src/users/users.repository.sanitize.spec.ts`

## Endpoints

See `api/00_API_INDEX.md` for the full list. Highlights:

- `GET /api/users` — F-001 risk.
- `GET /api/users/:id`
- `GET /api/users/role/:role`
- `GET /api/users/search/query`
- `GET /api/users/farmers/overview` — `@Roles(SUPERVISOR)`.
- `GET /api/users/supervisor/:id/farmers`
- `POST /api/users` — used to add workers, supervisors.
- `PUT /api/users/:id`
- `DELETE /api/users/:id`
- `GET /api/users/pending-approvals`
- `PATCH /api/users/:id/approve`
- `PATCH /api/users/:id/reject`
- `POST /api/users/link-worker`
- `PUT /api/users/:id/farmer-profile`

## Collaborators

- `BroadcastGateway` — broadcasts `users:change`.
- `CropsService`, `TasksService`, `IssuesService`, `InspectionsService` — used to compute aggregates (e.g. number of tasks per user).

## Things to know

- `normalizeUserInput` in `users.service.ts` cleans up `name` vs `firstName`/`lastName`, `phone` vs `phoneNumber`, `field` vs `assignedLocation`.
- `user-sanitize.utils.ts` strips `password` and `generatedPassword` on read.
- `createUser` bcrypt-hashes the password before saving.
- `UsersService` uses `forwardRef` to break circular DI.
