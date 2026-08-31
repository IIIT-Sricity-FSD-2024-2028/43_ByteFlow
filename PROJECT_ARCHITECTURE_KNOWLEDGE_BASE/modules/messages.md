# Messages module

## Purpose

Chat between supervisor and farmer.

## Files

- `backend/src/messages/messages.controller.ts`
- `backend/src/messages/messages.service.ts`
- `backend/src/messages/messages.repository.ts`
- `backend/src/messages/dto/`
- `backend/src/messages/entities/`

## Endpoints

- `GET /api/messages`
- `GET /api/messages/:id`
- `GET /api/messages/user/:userId`
- `GET /api/messages/conversation?user1Id=&user2Id=`
- `GET /api/messages/supervisor/:id/conversations`
- `GET /api/messages/farmer/:id/supervisor-chat`
- `POST /api/messages`
- `PUT /api/messages/:id`
- `PUT /api/messages/:id/read`
- `PUT /api/messages/conversation/read`
- `DELETE /api/messages/:id`

## Behaviour

- The service persists messages in `inMemoryStore.messages`.
- Real-time push is via Socket.IO — the service likely emits an event to the receiver's room.
- "Read" state is updated via the `/read` endpoints.
