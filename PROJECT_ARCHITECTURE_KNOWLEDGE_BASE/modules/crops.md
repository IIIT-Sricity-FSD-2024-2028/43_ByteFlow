# Crops module

## Purpose

Crop records, crop timeline (proposed, confirmed, requested).

## Files

- `backend/src/crops/crops.controller.ts`
- `backend/src/crops/crops.service.ts`
- `backend/src/crops/crops.repository.ts`
- `backend/src/crops/dto/`
- `backend/src/crops/entities/`

## Endpoints

- `GET /api/crops`
- `GET /api/crops/:id`
- `GET /api/crops/field/:field`
- `GET /api/crops/season/:season`
- `GET /api/crops/status/:status`
- `POST /api/crops`
- `PUT /api/crops/:id`
- `DELETE /api/crops/:id`
- `GET /api/crops/:id/timeline`
- `PUT /api/crops/:id/timeline`
- `POST /api/crops/:id/timeline/confirm`
- `POST /api/crops/:id/timeline/request`

## Behaviour

- `CropsService` broadcasts `crops:change` events.
- `RequestLoggingMiddleware` is bound to `CropsController` — crop routes ARE logged.
- The timeline endpoints allow a farmer to draft a timeline, request supervisor confirmation, and confirm.
