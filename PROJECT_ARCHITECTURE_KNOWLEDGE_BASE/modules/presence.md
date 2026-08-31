# Presence module

## Purpose

Online-user count.

## Files

- `backend/src/presence/presence.controller.ts`
- `backend/src/presence/presence.module.ts`

## Endpoints

- `GET /api/presence/online`

## Behaviour

- Calls `BroadcastGateway.getOnlineUsers()`.
- Excluded from `RequestLoggingMiddleware` (high-frequency endpoint).
- Used by the frontend to display an "online" indicator.
