# 40 — Call Graph

Selected important call chains.

## Login

```
apiClient.login (frontend/api-client.js)
  → fetch POST /api/auth/login
  → AuthController.login (backend/src/auth/auth.controller.ts)
    → AuthService.login
      → UsersService.getAllUsers
        → UsersRepository.findAll (no filter)
      → AuthService.validateUser
        → bcrypt.compare
        → status checks
      → jwt.sign
```

## Authenticated read (e.g. GET /api/crops)

```
apiClient.getCrops (frontend/api-client.js)
  → fetch GET /api/crops (with headers)
  → helmet → cors → json → RequestLoggingMiddleware (bound)
  → RolesGuard (class-level) — no @Roles() → return true
  → ValidationPipe
  → CropsController.findAll
    → CropsService.findAll
      → CropsRepository.findAll
        → returns inMemoryStore.crops
  → ResponseInterceptor wraps
  → HTTP 200
  → apiClient.request returns data.data
```

## Create task

```
apiClient.createTask (frontend/api-client.js)
  → fetch POST /api/tasks
  → RequestLoggingMiddleware
  → RolesGuard
  → ValidationPipe
  → TasksController.create
    → TasksService.create
      → TasksRepository.create
        → ++id, push, saveData
      → BroadcastGateway.broadcastTaskChange
        → notifyUser(task.createdBy, 'tasks:change', ...)
        → socket.to('user:<id>').emit('tasks:change', ...)
        → socket.to('role:Farmer').emit('tasks:change', ...)
        → socket.to('role:Supervisor').emit('tasks:change', ...)
  → ResponseInterceptor
  → HTTP 201
  → other connected clients receive 'tasks:change' and refetch
```

## Get online users

```
apiClient.getOnlineUsers (frontend/api-client.js)
  → fetch GET /api/presence/online
  → helmet → cors → json (RequestLoggingMiddleware excluded)
  → RolesGuard
  → PresenceController.getOnline
    → BroadcastGateway.getOnlineUsers
      → iterate in-memory Map, dedupe
  → ResponseInterceptor
  → HTTP 200
```

## Authenticated register

```
apiClient.register (frontend/api-client.js)
  → fetch POST /api/auth/register
  → ValidationPipe (RegisterDto)
  → AuthController.register
    → AuthService.register
      → UsersService.getAllUsers (duplicate check)
      → UsersService.createUser
        → UsersRepository.create (bcrypt-hash, id, push, save)
        → BroadcastGateway.broadcastUserChange('created', user)
      → jwt.sign
  → ResponseInterceptor
  → HTTP 201
```

## Upload

```
page script (multipart FormData) → fetch POST /api/upload
  → helmet → cors (RequestLoggingMiddleware excluded)
  → RolesGuard
  → Multer fileFilter (MIME + ext)
  → Multer limits.fileSize
  → UploadController.upload(@UploadedFile file)
    → UploadService.handle
      → magic-number check
      → fs.writeFile into backend/uploads/
  → ResponseInterceptor wraps { url: '/uploads/...' }
  → HTTP 201
  → ⚠️ GET /uploads/<filename> returns 404 (F-002)
```

## File → behaviour reference

| File | What it does |
| --- | --- |
| `frontend/api-client.js` | All frontend ↔ backend calls |
| `backend/src/main.ts` | Bootstrap |
| `backend/src/app.module.ts` | Module wiring + middleware binding |
| `backend/src/common/data-store.ts` | In-memory store + init |
| `backend/src/common/data-file.ts` | JSON file IO |
| `backend/src/common/guards/roles.guard.ts` | Authz |
| `backend/src/common/filters/validation-exception.filter.ts` | Error shaping |
| `backend/src/common/interceptors/response.interceptor.ts` | Success shaping |
| `backend/src/common/middleware/request-logger.middleware.ts` | Request log |
| `backend/src/common/gateways/broadcast.gateway.ts` | WebSocket fan-out |
| `backend/src/common/logging/file-logger.service.ts` | File logger |
| `backend/src/auth/auth.controller.ts` | Login / register / me |
| `backend/src/auth/auth.service.ts` | Auth logic |
| `backend/src/auth/strategies/jwt.strategy.ts` | Passport JWT strategy |
| `backend/src/auth/guards/jwt-auth.guard.ts` | Passport guard |
| `backend/src/auth/jwt.config.ts` | JWT secret loader |
| `backend/src/users/users.controller.ts` | User endpoints |
| `backend/src/users/users.service.ts` | User business logic |
| `backend/src/users/users.repository.ts` | User store IO |
| `backend/src/users/user-sanitize.utils.ts` | Strip password |
| `backend/src/users/entities/user.entity.ts` | TypeORM entity (dead code) |
| `backend/src/tasks/tasks.controller.ts` | Task endpoints |
| `backend/src/tasks/tasks.service.ts` | Task business logic |
| `backend/src/tasks/tasks.repository.ts` | Task store IO |
| (and similar for every other module) | |
