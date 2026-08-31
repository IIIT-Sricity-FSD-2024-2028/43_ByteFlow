# 18 — Service Communication

This document maps every communication path in the system.

## Communication paths

| From | To | Transport | Mechanism |
| --- | --- | --- | --- |
| Browser | Backend | HTTP (fetch) | `api-client.js request()` |
| Browser | Backend (push) | WebSocket (Socket.IO) | `api-client.js` registers listeners |
| Backend → Browser (push) | Browser | WebSocket | `BroadcastGateway` |
| Controller → Service | In-process | JS method call | constructor injection |
| Service → Repository | In-process | JS method call | constructor injection |
| Repository → Store | In-process | JS mutation | `inMemoryStore.<arr>.push(...)` |
| Repository → JSON file | File system | `fs.writeFileSync` | `data-file.ts saveData()` |
| Service → Gateway | In-process | JS method call | `BroadcastGateway.broadcastXxxChange(...)` |
| `RolesGuard` → `UsersService` | In-process | `ModuleRef` lookup | `moduleRef.get(UsersService, { strict: false })` |

There is no message broker, no RPC, no event bus, no queue.

## Service-to-service dependency graph (textual)

```
AppModule
├── AuthModule ─► UsersModule
├── UsersModule ─► BroadcastGateway, CropsService, TasksService, IssuesService, InspectionsService
├── CropsModule ─► BroadcastGateway
├── TasksModule ─► BroadcastGateway
├── ResourcesModule ─► BroadcastGateway
├── IssuesModule ─► BroadcastGateway
├── AttendanceModule ─► BroadcastGateway
├── WagesModule (no gateway)
├── LeavesModule (no gateway)
├── MessagesModule (no gateway)
├── InspectionsModule ─► BroadcastGateway
├── SuggestionsModule (no gateway)
├── FinanceModule (no gateway)
├── VerificationsModule (no gateway)
├── PlansModule (no gateway)
├── SupervisionsModule (no gateway)
├── AgribazaarModule (no gateway, static data only)
├── AnalyticsModule (no gateway)
├── OnboardingModule ─► FarmerOnboardingGuard, UsersService
├── PaymentsModule (no gateway)
├── UploadModule (no gateway)
├── FarmersModule (no gateway)
├── PresenceModule (no gateway)
├── CommonModule / LoggingModule ─► FileLoggerService
└── AppModule.providers
    ├── APP_INTERCEPTOR ─► ResponseInterceptor
    ├── APP_FILTER ─► ValidationExceptionFilter
    ├── RequestLoggingMiddleware
    └── BroadcastGateway
```

`BroadcastGateway` is a peer of all feature modules in `AppModule.providers`. Services inject it directly (or via `forwardRef` when there is a cycle).

## WebSocket protocol

### Server-side events emitted

- `presence:online` — `{ role, userId }` — emitted when a client registers.
- `presence:offline` — `{ role, userId }` — emitted when a client disconnects.
- `users:change` — `{ action: 'created'|'updated'|'deleted', data: <user> }` — broadcast on user mutations.
- `tasks:change` — `{ action, data: <task> }` — broadcast on task mutations.
- `crops:change` — `{ action, data: <crop> }` — broadcast on crop mutations.
- `resources:change` — `{ action, data: <resource> }` — broadcast on resource mutations.
- `issues:change` — `{ action, data: <issue> }` — broadcast on issue mutations.
- `attendance:change` — `{ action: 'checkIn'|'checkOut'|'approve', data: <record> }` — broadcast on attendance mutations.
- `checkin:approved` — `{ data: <record> }` — sent to the specific worker's room.
- `checkout:approved` — `{ data: <record> }` — sent to the specific worker's room.

### Server-side events accepted

- `register` — `{ role: string, userId?: number }` — joins `role:<role>` and `user:<userId>` rooms.

### Rooms used

- `role:Superuser`, `role:Supervisor`, `role:Farmer`, `role:Worker` — role-based broadcast.
- `user:<id>` — per-user direct push.

## Frontend subscription pattern

```js
apiClient.enableAutoRefresh({
  users: () => { /* re-render user list */ },
  tasks: () => { /* re-render task list */ },
  crops: () => { /* re-render crop list */ },
  resources: () => { /* re-render resource list */ },
  issues: () => { /* re-render issue list */ },
});
```

Each callback receives the relevant Socket.IO event payload and re-fetches the data via the normal HTTP API. This is the entire real-time pattern in the codebase.
