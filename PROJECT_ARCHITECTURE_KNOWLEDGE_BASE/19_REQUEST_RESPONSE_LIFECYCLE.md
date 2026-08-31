# 19 — Request/Response Lifecycle

A trace of three representative requests. All filenames are real.

---

## Trace 1: `POST /api/auth/login`

Goal: a Farmer logs in. Source line: `frontend/api-client.js` `login(identifier, password)`.

```
┌─ Browser ─────────────────────────────────────────────────────────────────┐
│ User opens /global/index.html (static)                                    │
│ Enters email + password → clicks Login                                    │
│ api-client.js login() called                                              │
│   → request('/auth/login', { method: 'POST', body: JSON.stringify(...) }) │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │ HTTP POST /api/auth/login
                                           ▼
┌─ NestJS bootstrap (main.ts) ──────────────────────────────────────────────┐
│ helmet, cors, json body parser, then app.setGlobalPrefix('api') applies   │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ AuthController (auth/auth.controller.ts) ────────────────────────────────┐
│ NOT decorated with @UseGuards → no RolesGuard / JwtAuthGuard runs         │
│ ValidationPipe validates LoginDto (email?, phone?, password)              │
│ controller.login(dto) → authService.login(identifier, dto.password)       │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ AuthService.login (auth/auth.service.ts) ───────────────────────────────┐
│ validateUser(identifier, password):                                       │
│   usersService.getAllUsers() (no role filter)                             │
│   find by email or phone                                                  │
│   bcrypt.compare(password, user.password)                                │
│   status check (active / pending / blocked)                              │
│ jwt.sign({ sub, email, role }, jwtSecret(), { expiresIn: '24h' })         │
│ return { accessToken, user: { id, name, email, role, status, ... } }      │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ ResponseInterceptor (global) ───────────────────────────────────────────┐
│ Wraps as { success: true, data: { accessToken, user },                   │
│            message: 'Operation successful' }                              │
│ (Login response already had { user, accessToken, message } at controller, │
│  but the interceptor still wraps it because it has no `success` key.)    │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ HTTP 200 ────────────────────────────────────────────────────────────────┐
│ { success: true, data: { accessToken, user }, message: ... }              │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ Browser (api-client.js) ────────────────────────────────────────────────┐
│ request() reads data.success === true → returns data.data                 │
│ setSessionUser(user, { token }) → localStorage                            │
│ redirect to /farmer-dashboard/index.html                                  │
└─────────────────────────────────────────────────────────────────────────┘
```

Error path: if `bcrypt.compare` fails, `AuthService.validateUser` throws `UnauthorizedException('Invalid credentials')`. The `ValidationExceptionFilter` catches it, returns 401 with `{ success: false, message: 'Invalid credentials' }`. `api-client.js` reads `success === false` and throws an `Error('Invalid credentials')` for the page script to display.

---

## Trace 2: `POST /api/crops` (Farmer creates a crop)

```
┌─ Browser ─────────────────────────────────────────────────────────────────┐
│ Farmer on crop-planning page fills form → click "Save"                    │
│ page script calls apiClient.createCrop(data)                              │
│   → request('/crops', { method: 'POST', body: JSON.stringify(data) })    │
│ request() prepends headers: Authorization, x-role, x-user-id              │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │ HTTP POST /api/crops
                                           ▼
┌─ Express middlewares (main.ts) ───────────────────────────────────────────┐
│ helmet → cors → json body parser                                          │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ RequestLoggingMiddleware (CropsController is bound) ────────────────────┐
│ Records start time. Continues immediately.                                │
│ res.once('finish', () => logRequest(...))                                 │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ RolesGuard (CropsController has @UseGuards(RolesGuard)) ────────────────┐
│ requiredRoles = undefined (no @Roles() on this method) → return true      │
│ (Note: RolesGuard still runs because class-level @UseGuards is set,        │
│  but with no required roles the inner check is bypassed.)                 │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ ValidationPipe (global) ────────────────────────────────────────────────┐
│ Validates the request body against the DTO for POST /crops (if any)       │
│ Otherwise just transforms.                                                │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ CropsController.create (crops/crops.controller.ts) ─────────────────────┐
│ Calls cropsService.create(data, x-user-id)                                │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ CropsService.create (crops/crops.service.ts) ───────────────────────────┐
│ repository.create(data)                                                   │
│ broadcastGateway.broadcastCropChange('created', crop)                    │
│ return crop                                                               │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ CropsRepository.create (crops/crops.repository.ts) ─────────────────────┐
│ ++inMemoryStore.idCounters.crops                                           │
│ crop = { id, ...data, createdAt }                                          │
│ inMemoryStore.crops.push(crop)                                             │
│ await saveData(inMemoryStore) → fs.writeFileSync(byteflow-data.json)      │
│ return crop                                                                │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ BroadcastGateway.broadcastCropChange ───────────────────────────────────┐
│ Notifies the creator's room: notifyUser(crop.createdBy, 'crops:change') │
│ Broadcasts to role:Farmer and role:Supervisor rooms: 'crops:change'      │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ ResponseInterceptor (global) ───────────────────────────────────────────┐
│ Wraps the returned crop as { success: true, data: <crop>, message: ... }  │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ HTTP 201 ────────────────────────────────────────────────────────────────┐
│ { success: true, data: { id, ...data, createdAt }, message: ... }         │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ Browser (api-client.js) ────────────────────────────────────────────────┐
│ request() returns data.data                                                │
│ page script shows success toast and refreshes the list                    │
│ Meanwhile, all other connected Farmers + Supervisors receive the         │
│ 'crops:change' event via Socket.IO and refresh their views too.           │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Trace 3: `GET /api/users` (the audit's F-001)

```
┌─ Browser / curl ──────────────────────────────────────────────────────────┐
│ request('/users', { method: 'GET' })                                      │
│ request() adds x-role: 'Superuser', x-user-id: 1                          │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │ HTTP GET /api/users
                                           ▼
┌─ Express middlewares ─────────────────────────────────────────────────────┐
│ helmet, cors, json, urlencoded                                            │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ RequestLoggingMiddleware (UsersController is bound) ─────────────────────┐
│ Records start time. Continues.                                            │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ RolesGuard ──────────────────────────────────────────────────────────────┐
│ requiredRoles = undefined (no @Roles() on findAll) → return true          │
│ ⚠️  This is the gap: because there is no @Roles() on the method,         │
│     the guard returns true without checking anything.                     │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ UsersController.findAll (users/users.controller.ts) ────────────────────┐
│ usersService.getAllUsers(userId, role)                                    │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ UsersService.getAllUsers (users/users.service.ts) ──────────────────────┐
│ If !userId && !role → usersRepository.findAllUnfiltered()                  │
│ Else → usersRepository.findAll(userId, role)                              │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ UsersRepository.findAllUnfiltered (users/users.repository.ts) ──────────┐
│ return inMemoryStore.users  (entire list, including passwords)            │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ ResponseInterceptor ─────────────────────────────────────────────────────┐
│ Wraps as { success: true, data: [...users], message: ... }                │
└──────────────────────────────────────────┬────────────────────────────────┘
                                           │
                                           ▼
┌─ HTTP 200 ────────────────────────────────────────────────────────────────┐
│ { success: true, data: [...users], message: 'Operation successful' }     │
│ ⚠️  In practice, `user-sanitize.utils.ts` strips passwords on most read   │
│     paths, but `findAllUnfiltered` is the unguarded path the audit        │
│     flagged. The fix is to add @Roles(UserRole.SUPERUSER) to findAll().   │
└─────────────────────────────────────────────────────────────────────────┘
```

## Why this trace matters

Trace 3 is the most important one for the viva. The professor may ask: "What happens if I call `/api/users` without logging in?" The truthful answer is:

- The `x-role` and `x-user-id` headers ARE required by `RolesGuard`, so a totally anonymous request gets 401.
- But the **role check itself is bypassed** because there's no `@Roles()` on `findAll`. So any caller with valid headers gets the full list.
- Adding `@Roles(UserRole.SUPERUSER)` to `findAll` is the documented fix (audit F-001).
