# Supervisions module

## Purpose

Supervisor discovery, supervision requests, accept/reject/cancel.

## Files

- `backend/src/supervisions/supervisions.controller.ts`
- `backend/src/supervisions/supervisions.service.ts`
- `backend/src/supervisions/supervisions.service.spec.ts`
- `backend/src/supervisions/supervisions.module.ts`

## Endpoints

- `GET /api/supervisions/discover` — discover supervisors with filters.
- `GET /api/supervisions/supervisor/:id/profile` — supervisor profile.
- `POST /api/supervisions/request` — farmer requests supervision.
- `GET /api/supervisions/my-requests` — farmer's outgoing requests.
- `GET /api/supervisions/my-status` — farmer's current supervision status.
- `GET /api/supervisions/farmer/:id` — supervisor's view of a farmer.
- `GET /api/supervisions/incoming` — supervisor's incoming requests.
- `GET /api/supervisions/supervisor/:id` — supervisor's current supervisions.
- `PATCH /api/supervisions/:id/respond` — accept or reject.
- `PATCH /api/supervisions/:id/cancel` — cancel a supervision.

## Behaviour

- `SupervisionsService.request` validates the planCode is one of the system plans, then creates a record in `inMemoryStore.supervisions`.
- Accepting a supervision decrements the supervisor's plan capacity.
- The service is unit-tested in `supervisions.service.spec.ts`.
