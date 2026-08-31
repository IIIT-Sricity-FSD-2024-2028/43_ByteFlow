# Issues module

## Purpose

Issue reporting and tracking. Used by farmers, workers, supervisors.

## Files

- `backend/src/issues/issues.controller.ts`
- `backend/src/issues/issues.service.ts`
- `backend/src/issues/issues.repository.ts`
- `backend/src/issues/dto/`
- `backend/src/issues/entities/`

## Endpoints

- `GET /api/issues`
- `GET /api/issues/stats/overview`
- `GET /api/issues/:id`
- `GET /api/issues/status/:status`
- `GET /api/issues/category/:category`
- `POST /api/issues`
- `PUT /api/issues/:id`
- `PATCH /api/issues/:id/status`
- `PATCH /api/issues/:id/assign`
- `DELETE /api/issues/:id`

## Behaviour

- `IssuesService` broadcasts `issues:change` to reporter, assignee, role:Farmer, role:Supervisor.
