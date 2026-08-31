# Payments module

## Purpose

Payment intent + confirmation (stub).

## Files

- `backend/src/payments/payments.controller.ts`
- `backend/src/payments/payments.service.ts`
- `backend/src/payments/payments.module.ts`

## Endpoints

- `GET /api/payments/status`
- `POST /api/payments/initiate`
- `POST /api/payments/:id/confirm`

## Behaviour

- `PaymentsService.initiate` records an intent in `inMemoryStore.payments` with `status: 'initiated'`. No real charge.
- `PaymentsService.confirm` flips the status to `confirmed`.
- No external gateway is called.
