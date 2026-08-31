# 43 — Debugging / Trace Guide

## Symptom: the frontend says "Internal server error"

1. Tail the error log:
   ```bash
   tail -f backend/logs/error-$(date +%F).log
   ```
2. Reproduce the failing request from the browser.
3. Match the stack trace to a service file.
4. Check the in-memory state by running a one-off node script:
   ```bash
   cd backend && node -e "const s = require('./dist/common/data-store').inMemoryStore; console.log(JSON.stringify(s, null, 2))"
   ```
5. Or read the JSON file directly:
   ```bash
   cat backend/data/byteflow-data.json | jq '.users | length'
   ```

## Symptom: 401 "Role header (x-role) is required"

- The frontend failed to include `x-role` and `x-user-id`. Check `localStorage` in DevTools.
- If the user just logged in, the post-login code should have stored both. Look at `setSessionUser` in `api-client.js`.

## Symptom: 403 "Role mismatch"

- The `x-role` header does not match the user's actual role in the store.
- Likely cause: the user has multiple roles and is sending the wrong one, OR the user manually edited `localStorage`.

## Symptom: 403 "Access denied. Required roles: ..."

- The user has a valid role pair, but the route has `@Roles(...)` and the role is not in the list.

## Symptom: a GET on a controller returns data even though I expected 401/403

- The controller method lacks `@Roles()`. The audit calls out `findAll` in `UsersController` as the canonical example.

## Symptom: file upload returns 201 but the file URL 404s

- F-002: `main.ts` does not mount `uploads/`. Fix is to add a `useStaticAssets` line.

## Symptom: WebSocket disconnects immediately

- The browser console will show the disconnect reason. Most common cause: CORS mismatch. `BroadcastGateway.cors.origin` is `*`, so this should not happen by default, but if you customise it, watch out.

## Symptom: a Socket.IO event is emitted but the page doesn't update

- The page never called `apiClient.enableAutoRefresh({...})`. Or the listener was registered after the event was already emitted (race).

## Debugging commands

```bash
# Check that the backend is up
curl http://localhost:8000/api/docs

# Try a login
curl -X POST http://localhost:8000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@farmops.com","password":"admin123"}'

# List users (will succeed — F-001)
curl http://localhost:8000/api/users \
  -H 'x-role: Superuser' -H 'x-user-id: 1'

# List online users
curl http://localhost:8000/api/presence/online \
  -H 'x-role: Superuser' -H 'x-user-id: 1'

# Read the data file
cat backend/data/byteflow-data.json | jq 'keys'

# Tail the logs
tail -f backend/logs/app-$(date +%F).log
tail -f backend/logs/error-$(date +%F).log

# Reset the data file (kills the in-memory state too — restart the server after)
rm backend/data/byteflow-data.json
```

## Tracing a 500 in detail

1. The error log line gives the URL and the error name.
2. Grep the codebase for the error name (e.g. `Cannot read properties of undefined`).
3. Look at the call stack lines to identify the file.
4. Reproduce with a `console.log` in the service (or use `console.error` if the logger feels too heavy).
5. Re-deploy with `npm run start:dev` for watch mode.

## Tracing a slow request

- `RequestLoggingMiddleware` writes `durationMs` for the 4 bound controllers. Tail the log and look for outliers.
- For other controllers, instrument temporarily: add `console.log(Date.now() - start)` at the top of the service method.

## Tracing a missing real-time event

- Open the browser DevTools → Network → WS tab to see the Socket.IO frames.
- In the backend, the `BroadcastGateway` has `console.log('Client connected...')` and `console.log('Client disconnected...')`. Use those to confirm the client is connected.
- If a mutation is happening but no event is emitted, the service forgot to call the broadcast method.
