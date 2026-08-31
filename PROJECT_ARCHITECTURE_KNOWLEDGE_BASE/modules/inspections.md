# Inspections module

## Purpose

Field inspections and ad-hoc inspection requests.

## Files

- `backend/src/inspections/inspections.controller.ts`
- `backend/src/inspections/inspections.service.ts`
- `backend/src/inspections/inspection-request.service.ts`
- `backend/src/inspections/inspections.repository.ts`
- `backend/src/inspections/inspection-request.repository.ts`
- `backend/src/inspections/dto/`
- `backend/src/inspections/entities/`

## Endpoints

- `GET /api/inspections`
- `GET /api/inspections/:id`
- `POST /api/inspections`
- `PUT /api/inspections/:id`
- `DELETE /api/inspections/:id`
- `GET /api/inspections/requests/all`
- `GET /api/inspections/requests/pending`
- `GET /api/inspections/requests/:id`
- `POST /api/inspections/requests`
- `PUT /api/inspections/requests/:id/respond`
- `DELETE /api/inspections/requests/:id`

## Behaviour

- Two services: one for scheduled inspections, one for ad-hoc requests.
- A supervisor can respond to a request (accept / reject).
