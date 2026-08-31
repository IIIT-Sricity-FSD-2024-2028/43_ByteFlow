# Verifications module

## Purpose

Supervisor KYC submission, user approval/rejection.

## Files

- `backend/src/verifications/verifications.controller.ts`
- `backend/src/verifications/verifications.service.ts`
- `backend/src/verifications/verifications.module.ts`

## Endpoints

- `POST /api/verifications/submit`
- `GET /api/verifications/my-status`
- `GET /api/verifications/pending`
- `GET /api/verifications/supervisors/pending`
- `GET /api/verifications/supervisors`
- `PATCH /api/verifications/supervisors/:userId/approve`
- `PATCH /api/verifications/supervisors/:userId/reject`
- `GET /api/verifications/all`
- `PATCH /api/verifications/:id/approve`
- `PATCH /api/verifications/:id/reject`

## Behaviour

- Approval flips `user.status` to `active` and marks the verification record as approved.
- No role decorators on approval endpoints → gap. Should be `@Roles(UserRole.SUPERUSER)`.
