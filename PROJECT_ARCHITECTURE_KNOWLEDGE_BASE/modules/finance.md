# Finance module

## Purpose

Finance records: income, expenses, summary.

## Files

- `backend/src/finance/finance.controller.ts`
- `backend/src/finance/finance.service.ts`
- `backend/src/finance/finance.repository.ts`
- `backend/src/finance/dto/`
- `backend/src/finance/entities/`

## Endpoints

- `GET /api/finance`
- `GET /api/finance/summary`
- `GET /api/finance/expenses`
- `POST /api/finance`
- `PUT /api/finance`
- `PUT /api/finance/expenses`

## Behaviour

- No role decorators on any method → any role with valid headers can call. Gap.
- The summary is a server-side aggregation over `inMemoryStore.finance`.
