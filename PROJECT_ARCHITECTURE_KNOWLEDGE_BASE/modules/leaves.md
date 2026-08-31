# Leaves module

## Purpose

Leave application and approval.

## Files

- `backend/src/leaves/leaves.controller.ts`
- `backend/src/leaves/leaves.service.ts`
- `backend/src/leaves/leaves.repository.ts`
- `backend/src/leaves/dto/`
- `backend/src/leaves/entities/`

## Endpoints

- `GET /api/leaves/:userId`
- `GET /api/leaves/pending/all`
- `POST /api/leaves`
- `PATCH /api/leaves/:id/approve`
- `PATCH /api/leaves/:id/reject`

## Behaviour

- Worker applies, farmer/supervisor approves or rejects.
- No Socket.IO broadcasts in this module.
