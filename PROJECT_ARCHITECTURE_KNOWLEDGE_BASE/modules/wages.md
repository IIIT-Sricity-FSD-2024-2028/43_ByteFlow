# Wages module

## Purpose

Wage calculation and payment tracking.

## Files

- `backend/src/wages/wages.controller.ts`
- `backend/src/wages/wages.service.ts`
- `backend/src/wages/wages.repository.ts`
- `backend/src/wages/dto/`
- `backend/src/wages/entities/`

## Endpoints

- `GET /api/wages/:userId`
- `POST /api/wages/calculate`
- `PATCH /api/wages/:id/paid`

## Behaviour

- Wages are calculated and stored in `inMemoryStore.wages`.
- The service likely aggregates attendance hours × rate.
- No Socket.IO broadcasts in this module.
