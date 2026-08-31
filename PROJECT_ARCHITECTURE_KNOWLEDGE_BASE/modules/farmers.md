# Farmers module

## Purpose

Farmer-specific create / read / update.

## Files

- `backend/src/farmers/farmers.controller.ts`
- `backend/src/farmers/farmers.service.ts`
- `backend/src/farmers/farmers.repository.ts`
- `backend/src/farmers/dto/`
- `backend/src/farmers/entities/`

## Endpoints

- `POST /api/farmers`
- `GET /api/farmers/:id`
- `PATCH /api/farmers/:id`

## Behaviour

- Thin module that delegates to `inMemoryStore.farmers`.
- The bulk of farmer data lives on the `User` record under `farmerProfile` and `farmerProfileCompleted`.
- Likely used for additional farmer-specific metadata (e.g. farm size, location, soil type).
