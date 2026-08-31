# Agribazaar module

## Purpose

Static catalogue of agricultural products (fertilizers, pesticides, etc.).

## Files

- `backend/src/agribazaar/agribazaar.controller.ts`
- `backend/src/agribazaar/agribazaar.service.ts`
- `backend/src/agribazaar/data/` — static seed data.
- `backend/src/agribazaar/agribazaar.module.ts`

## Endpoints

- `GET /api/agribazaar/config`
- `GET /api/agribazaar/products`
- `GET /api/agribazaar/products/search`
- `GET /api/agribazaar/products/category/:category`
- `GET /api/agribazaar/products/:id`

## Behaviour

- All data is static; reads only.
- No mutations, no Socket.IO events.
- The frontend uses this to render the catalogue pages (`fertilizers/`, `pesticides/`, `weeds-guide/`, etc.).
