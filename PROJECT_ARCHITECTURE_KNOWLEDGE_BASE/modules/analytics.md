# Analytics module

## Purpose

Aggregated report.

## Files

- `backend/src/analytics/analytics.controller.ts`
- `backend/src/analytics/analytics.service.ts`
- `backend/src/analytics/analytics.module.ts`

## Endpoints

- `GET /api/analytics/report`

## Behaviour

- Aggregates across multiple in-memory arrays.
- No role decorators → gap. Should be Superuser-only.
