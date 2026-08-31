# 20 — Data Flow

## The data flow template

For every entity, the data flow is the same:

```
User input
  → page script reads input values
  → page script builds a plain JS object
  → apiClient.<method>(object) → request(endpoint, options)
  → fetch() with body + headers
  → NestJS controller
  → DTO validation (global pipe)
  → Service method
  → Repository method
  → inMemoryStore.<array>.push(...) or mutation
  → saveData() → fs.writeFileSync
  → BroadcastSocket event (if applicable)
  → ResponseInterceptor wraps response
  → HTTP 200/201 with { success: true, data, message }
  → fetch() resolves
  → request() returns data.data
  → page script renders / re-renders
```

## Entity-by-entity transformations

### User

- **Input**: `{ firstName, lastName?, name?, email, phone, password, role, ... }`
- **DTO** (`CreateUserDto`): validated for types and required fields.
- **Service** (`UsersService.createUser`): runs `normalizeUserInput` to split `name` into `firstName`/`lastName`, normalise `phone`/`phoneNumber`, etc.
- **Repository** (`UsersRepository.create`): bcrypt-hashes `password`, assigns ID, sets `createdAt`.
- **Store**: `inMemoryStore.users`.
- **Response**: `sanitizeUser` strips `password` and `generatedPassword` (per `user-sanitize.utils.ts`).
- **Real-time**: `BroadcastGateway.broadcastUserChange('created', user)`.

### Crop

- **Input**: `{ name, variety, area, season, status, health, sowingDate, harvestDate, field, soilType, irrigationType, createdBy }`
- **DTO**: validated in service.
- **Service**: `CropsService.create` may also push a derived count into `UsersService`.
- **Repository**: assign id, set `createdAt`.
- **Store**: `inMemoryStore.crops`.
- **Real-time**: `BroadcastGateway.broadcastCropChange('created', crop)`.

### Task

- **Input**: `{ title, description, status, priority, dueDate, assignedWorkers[], createdBy, ... }`
- **Service**: `TasksService.create` validates `assignedWorkers` exist as users, then creates the task and broadcasts.
- **Store**: `inMemoryStore.tasks`.
- **Real-time**: `BroadcastGateway.broadcastTaskChange('created', task)` notifies creator + assigned workers + Farmer + Supervisor rooms.

### Resource

- **Input**: `{ name, type, quantity, unit, pricePerUnit, ... }`
- **Store**: `inMemoryStore.resources`.
- **Real-time**: `BroadcastGateway.broadcastResourceChange('created', resource)`.

### Issue

- **Input**: `{ title, description, category, priority, reporterId, ... }`
- **Service**: `IssuesService.create` sets `status = 'open'`, `createdAt`, `reporterId`.
- **Store**: `inMemoryStore.issues`.
- **Real-time**: `BroadcastGateway.broadcastIssueChange('created', issue)`.

### Attendance

- **Input** (check-in): `{ userId }` — body for `POST /attendance/check-in`.
- **Service**: builds an attendance record, sets `status = 'pending_approval'`.
- **Store**: `inMemoryStore.attendance`.
- **Real-time**: `BroadcastGateway.broadcastAttendanceChange('checkIn', record)`.

### Message

- **Input**: `{ senderId, receiverId, content, conversationId }`
- **Service**: builds message, broadcasts via Socket.IO to the receiver's room.
- **Store**: `inMemoryStore.messages`.

### Finance record

- **Input**: `{ type: 'income'|'expense', amount, category, date, description, createdBy }`
- **Store**: `inMemoryStore.finance`.

### Supervision

- **Input**: `{ farmerId, supervisorId, planCode }`
- **Service**: validates the plan is one of the system plans, increments supervisor capacity.
- **Store**: `inMemoryStore.supervisions`.

### Payment

- **Input**: `{ userId, planCode, amount }` for `POST /payments/initiate`.
- **Service**: stub — creates a record in `inMemoryStore.payments` with `status = 'initiated'`, returns the ID.
- **Confirmation**: `POST /payments/:id/confirm` flips status to `confirmed`.
- **No external payment gateway is called.**

## What crosses each boundary

| Boundary | What crosses |
| --- | --- |
| Browser → fetch | JSON object + headers (`Authorization`, `x-role`, `x-user-id`, `Content-Type`) |
| fetch → body parser | Raw HTTP body |
| Body parser → DTO | Parsed JSON object |
| DTO → controller | Validated DTO instance |
| Controller → service | Same plain object (or service-specific input type) |
| Service → repository | Same |
| Repository → inMemoryStore | Mutation of an in-memory array |
| Repository → file | `fs.writeFileSync` of the entire serialised store |
| inMemoryStore → BroadcastGateway | A direct method call to broadcast a change event |
| BroadcastGateway → Socket.IO | `server.to(<room>).emit(event, payload)` |
| Service → controller | Plain object (no DTO wrapping) |
| Controller → ResponseInterceptor | Plain object |
| ResponseInterceptor → fetch | JSON with `{ success, data, message }` envelope |
| fetch → api-client.js | Parsed JSON |
| api-client.js → page script | `data.data` only (envelope stripped) |
