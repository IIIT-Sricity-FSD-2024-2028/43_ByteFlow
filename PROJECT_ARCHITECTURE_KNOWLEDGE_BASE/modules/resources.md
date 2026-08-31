# Resources module

## Purpose

Inventory management: seeds, fertilizers, pesticides, equipment.

## Files

- `backend/src/resources/resources.controller.ts`
- `backend/src/resources/resources.service.ts`
- `backend/src/resources/resources.repository.ts`
- `backend/src/resources/dto/`
- `backend/src/resources/entities/`

## Endpoints

- `GET /api/resources`
- `GET /api/resources/pesticides`
- `GET /api/resources/fertilizers`
- `GET /api/resources/low-stock/all`
- `GET /api/resources/type/:type`
- `GET /api/resources/:id`
- `POST /api/resources`
- `PUT /api/resources/:id`
- `DELETE /api/resources/:id`

## Behaviour

- `ResourcesService` broadcasts `resources:change` to the creator, role:Farmer, role:Supervisor, role:Worker.
- `RequestLoggingMiddleware` is NOT bound to `ResourcesController` — resource routes are not request-logged.
